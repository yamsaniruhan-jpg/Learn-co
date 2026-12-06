import { GoogleGenAI } from '@google/genai';
import type { AiCachedResponseContextMeta, AiFeatureName, AiModelTier } from '../../src/types/aiCost';
import { getAiCostConfig, getFeatureTokenBudget } from './aiCostConfig';
import { AiCostControlService } from './aiCostControlService';
import { AiResponseCache } from './aiResponseCache';
import {
  compactConversationHistory,
  estimateTokens,
  optimizeSystemPrompt,
  selectRelevantContextChunks,
  truncateToTokenBudget,
  type ChatTurn,
} from './aiTokenOptimizer';
import { ModelRouter } from './modelRouter';

export class AiGatewayError extends Error {
  statusCode: number;
  code: string;
  details?: Record<string, any>;

  constructor(
    code: string,
    statusCode: number,
    message: string,
    details?: Record<string, any>
  ) {
    super(message);
    this.name = 'AiGatewayError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export interface AiGatewayExecuteParams {
  userId: string;
  feature: AiFeatureName;
  prompt: string;
  systemInstruction?: string;
  history?: ChatTurn[];
  contextChunks?: string[];
  complexity?: 'lite' | 'standard' | 'advanced' | 'vision' | 'transcribe';
  requestedModel?: string;
  temperature?: number;
  maxOutputTokens?: number;
  imagePart?: { mimeType: string; data: string };
  audioPart?: { mimeType: string; data: string };
  inlineParts?: Array<Record<string, any>>;
  tools?: any[];
  thinkingLevel?: any;
  responseMimeType?: string;
  responseSchema?: any;
  cacheContextMeta?: Partial<AiCachedResponseContextMeta>;
  cachePrompt?: string;
  userScope?: string; // 'public' for general curriculum explanations, or userId for private/user-specific prompts
  allowCache?: boolean;
  allowSemanticCache?: boolean;
  skipCredits?: boolean;
  idempotencyKey?: string;
  timeoutMs?: number;
  fallbackModels?: string[];
}

export interface AiGatewayExecuteResult {
  text: string;
  modelUsed: string;
  tier: AiModelTier;
  cached: boolean;
  cacheMatchType: 'exact' | 'semantic' | 'faq' | 'none';
  inputTokens: number;
  outputTokens: number;
  creditsCharged: number;
  creditsRemaining: number;
  latencyMs: number;
  rawResponse?: any;
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function getServerGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    cachedClient = null;
    cachedApiKey = undefined;
    return null;
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export class AiGateway {
  static readonly DEFAULT_TIMEOUT_MS = 22_000;

  static async execute(params: AiGatewayExecuteParams): Promise<AiGatewayExecuteResult> {
    const startedAt = Date.now();
    const budget = getFeatureTokenBudget(params.feature);
    const cacheAllowed = params.allowCache !== false && !params.imagePart && !params.audioPart && !params.inlineParts?.length;
    const contextMeta: AiCachedResponseContextMeta = {
      feature: params.feature,
      ...(params.cacheContextMeta || {}),
    };
    const userScope = params.userScope || params.userId;
    const effectiveCachePrompt = (params.cachePrompt ?? params.prompt).trim();

    // Priority 1: Multi-layer exact / semantic / FAQ response cache (0 tokens, 0 credits)
    if (cacheAllowed && effectiveCachePrompt) {
      const hit = await AiResponseCache.lookup({
        feature: params.feature,
        prompt: effectiveCachePrompt,
        contextMeta,
        userScope,
        allowSemantic: params.allowSemanticCache !== false,
      });

      if (hit) {
        const acct = await AiCostControlService.getOrInitializeCreditAccount(params.userId);
        const tier = params.complexity || 'standard';
        AiCostControlService.recordUsage({
          userId: params.userId,
          feature: params.feature,
          model: hit.entry.modelUsed,
          tier,
          inputTokens: 0,
          outputTokens: 0,
          cached: true,
          cacheMatchType: hit.matchType,
          creditsCharged: 0,
          latencyMs: Date.now() - startedAt,
        });

        return {
          text: hit.entry.responseText,
          modelUsed: hit.entry.modelUsed,
          tier,
          cached: true,
          cacheMatchType: hit.matchType,
          inputTokens: 0,
          outputTokens: 0,
          creditsCharged: 0,
          creditsRemaining: acct.balance,
          latencyMs: Date.now() - startedAt,
        };
      }
    }

    // Check API key availability BEFORE deducting user credits
    const ai = getServerGeminiClient();
    if (!ai) {
      throw new AiGatewayError(
        'API_KEY_MISSING',
        503,
        'GEMINI_API_KEY is not configured on the server. Add a Gemini API key to enable live AI generation.'
      );
    }

    // Priority 2: Server-authoritative usage caps (429) & credit balance reservation (402)
    const reservation = await AiCostControlService.authorizeAndReserveCredits({
      userId: params.userId,
      feature: params.feature,
      skipCredits: params.skipCredits,
      idempotencyKey: params.idempotencyKey,
    });

    if (!reservation.allowed) {
      throw new AiGatewayError(
        reservation.code || 'AI_LIMIT_OR_CREDIT_ERROR',
        reservation.statusCode || 429,
        reservation.error || 'AI usage limit or insufficient credits.',
        {
          creditCost: reservation.creditCost,
          creditsRemaining: reservation.creditsRemaining,
          dailyRequestsUsed: reservation.dailyRequestsUsed,
          dailyRequestsLimit: reservation.dailyRequestsLimit,
          monthlyRequestsUsed: reservation.monthlyRequestsUsed,
          monthlyRequestsLimit: reservation.monthlyRequestsLimit,
        }
      );
    }

    try {
      // Priority 3: Token optimization (history compaction + relevant context chunking + prompt budget)
      const optimizedSystem = optimizeSystemPrompt(
        params.systemInstruction,
        Math.max(120, Math.floor(budget.maxInputTokens * 0.35))
      );

      let promptParts: string[] = [];

      if (params.history && params.history.length > 0) {
        const compacted = compactConversationHistory(
          params.history,
          budget.maxHistoryTurns,
          budget.summaryTriggerTurns,
          Math.floor(budget.maxInputTokens * 0.3)
        );
        if (compacted.summaryBlock) {
          promptParts.push(compacted.summaryBlock);
        }
        if (compacted.recentTurns.length > 0) {
          promptParts.push(
            '[RECENT TURNS]\n' +
              compacted.recentTurns
                .map((t) => `${t.role.toUpperCase()}: ${t.content}`)
                .join('\n')
          );
        }
      }

      if (params.contextChunks && params.contextChunks.length > 0) {
        const selectedChunks = selectRelevantContextChunks(
          params.prompt,
          params.contextChunks,
          3,
          Math.floor(budget.maxInputTokens * 0.35)
        );
        if (selectedChunks.length > 0) {
          promptParts.push('[RELEVANT CONTEXT]\n' + selectedChunks.join('\n---\n'));
        }
      }

      promptParts.push(params.prompt);
      const mergedPrompt = promptParts.join('\n\n');
      const systemTokenEstimate = estimateTokens(optimizedSystem || '');
      const remainingInputBudget = Math.max(250, budget.maxInputTokens - systemTokenEstimate);
      const boundedPrompt = truncateToTokenBudget(mergedPrompt, remainingInputBudget);

      // Priority 4: Model routing + ordered fallback cascade
      const inferredTier =
        params.complexity ||
        (params.imagePart
          ? 'vision'
          : params.audioPart
          ? 'transcribe'
          : 'standard');

      const routeDecision = ModelRouter.routeFeatureTask(
        params.feature,
        inferredTier,
        params.requestedModel
      );

      const candidateModels = Array.from(
        new Set([
          ...(params.fallbackModels && params.fallbackModels.length > 0
            ? params.fallbackModels
            : routeDecision.fallbackModels),
        ])
      ).filter(Boolean);

      let requestContents: any = boundedPrompt;
      if (params.inlineParts && params.inlineParts.length > 0) {
        requestContents = [...params.inlineParts, { text: boundedPrompt }];
      } else if (params.imagePart) {
        requestContents = [
          { inlineData: { mimeType: params.imagePart.mimeType, data: params.imagePart.data } },
          { text: boundedPrompt },
        ];
      } else if (params.audioPart) {
        requestContents = [
          { inlineData: { mimeType: params.audioPart.mimeType, data: params.audioPart.data } },
          { text: boundedPrompt },
        ];
      }

      const maxOutputTokens = Math.min(
        budget.maxOutputTokens,
        params.maxOutputTokens || budget.maxOutputTokens
      );

      const configPayload: Record<string, any> = {
        temperature: params.temperature ?? routeDecision.temperature,
        maxOutputTokens,
      };
      if (optimizedSystem) configPayload.systemInstruction = optimizedSystem;
      if (params.responseMimeType) configPayload.responseMimeType = params.responseMimeType;
      if (params.responseSchema) configPayload.responseSchema = params.responseSchema;
      if (params.tools) configPayload.tools = params.tools;
      if (params.thinkingLevel) {
        configPayload.thinkingConfig = { thinkingLevel: params.thinkingLevel };
      }

      let lastErr: any = null;
      const timeoutMs = params.timeoutMs || AiGateway.DEFAULT_TIMEOUT_MS;

      for (const model of candidateModels) {
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model,
              contents: requestContents,
              config: configPayload,
            }),
            timeoutMs,
            `AI request to ${model} timed out after ${Math.round(timeoutMs / 1000)}s`
          );

          const rawText = String(response?.text || '').trim();
          const hasToolCalls = Array.isArray((response as any)?.functionCalls) && (response as any).functionCalls.length > 0;
          if (!rawText && !hasToolCalls) {
            throw new Error(`Model ${model} returned an empty response.`);
          }

          const usageMeta = (response as any)?.usageMetadata;
          const inputTokens =
            Number(usageMeta?.promptTokenCount) ||
            estimateTokens(`${optimizedSystem || ''}\n${boundedPrompt}`);
          const outputTokens =
            Number(usageMeta?.candidatesTokenCount) || estimateTokens(rawText);

          // Store response in persistent exact/semantic/FAQ cache
          if (cacheAllowed && effectiveCachePrompt && rawText && !hasToolCalls) {
            await AiResponseCache.store({
              feature: params.feature,
              prompt: effectiveCachePrompt,
              contextMeta,
              userScope,
              responseText: rawText,
              modelUsed: model,
              inputTokens,
              outputTokens,
            });
          }

          const resolvedTier = inferredTier as AiModelTier;
          AiCostControlService.recordUsage({
            userId: params.userId,
            feature: params.feature,
            model,
            tier: resolvedTier,
            inputTokens,
            outputTokens,
            cached: false,
            cacheMatchType: 'none',
            creditsCharged: reservation.creditCost,
            latencyMs: Date.now() - startedAt,
          });

          return {
            text: rawText,
            modelUsed: model,
            tier: resolvedTier,
            cached: false,
            cacheMatchType: 'none',
            inputTokens,
            outputTokens,
            creditsCharged: reservation.creditCost,
            creditsRemaining: reservation.creditsRemaining,
            latencyMs: Date.now() - startedAt,
            rawResponse: response,
          };
        } catch (err: any) {
          lastErr = err;
          console.warn(`[AiGateway] ${params.feature} fallback from ${model}:`, err?.message || err);
        }
      }

      throw lastErr || new Error('All AI fallback models failed to generate a response.');
    } catch (err: any) {
      // Automatically refund reserved credits if upstream AI call failed after reservation
      if (reservation.creditCost > 0) {
        await AiCostControlService.refundCredits(
          params.userId,
          reservation.creditCost,
          `Refund: ${params.feature} failed before response`,
          params.feature,
          params.idempotencyKey
        ).catch(() => {});
      }

      if (err instanceof AiGatewayError) {
        throw err;
      }
      throw new AiGatewayError(
        'AI_UPSTREAM_FAILED',
        503,
        err?.message || 'AI model service is temporarily unavailable.'
      );
    }
  }
}
