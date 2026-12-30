import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { AiCachedResponseContextMeta, AiFeatureKey, AiModelTier } from '../../src/types/aiCost';
import { getAiCostConfig, getFeatureTokenBudget } from './aiCostConfig';
import { AiCostControlService, AiCreditError, AiLimitError, type CreditReservation } from './aiCostControlService';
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
import {
  AiStudyPolicyError,
  assertStudyModelTextAllowed,
  assertStudyQueryAllowed,
  injectStudyPolicySystemPrompt,
} from './studyGuardrail';

export class AiUnavailableError extends Error {
  statusCode: number;
  code: string;
  details?: Record<string, any>;

  constructor(
    message: string,
    code = 'AI_UNAVAILABLE',
    statusCode = 503,
    details?: Record<string, any>
  ) {
    super(message);
    this.name = 'AiUnavailableError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class AiGatewayError extends AiUnavailableError {
  constructor(code: string, statusCode: number, message: string, details?: Record<string, any>) {
    super(message, code, statusCode, details);
    this.name = 'AiGatewayError';
  }
}

export interface AiGatewayGenerateParams {
  userId: string;
  feature: AiFeatureKey;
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
  extraParts?: Array<Record<string, any>>;
  inlineParts?: Array<Record<string, any>>;
  tools?: any[];
  thinkingLevel?: any;
  responseMimeType?: string;
  responseSchema?: any;
  cacheScope?: Partial<AiCachedResponseContextMeta>;
  cacheContextMeta?: Partial<AiCachedResponseContextMeta>;
  cachePrompt?: string;
  semanticQueryText?: string;
  userScope?: string;
  allowCache?: boolean;
  bypassCache?: boolean;
  allowSemanticCache?: boolean;
  isFaq?: boolean;
  skipCredits?: boolean;
  bypassCredits?: boolean;
  idempotencyKey?: string;
  timeoutMs?: number;
  fallbackModels?: string[];
}

export interface AiGatewayGenerateResult {
  text: string;
  modelUsed: string;
  tier: AiModelTier;
  citations: Array<{ title: string; url: string }>;
  cacheHit: boolean;
  cached: boolean;
  cacheLayer: 'exact' | 'semantic' | 'faq' | 'none';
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
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function classifyGeminiError(err: any): {
  code: string;
  userMessage: string;
  isAuthOrPermission: boolean;
} {
  const rawMessage = String(err?.message || err || '');
  const upper = rawMessage.toUpperCase();
  const status = Number(err?.status || err?.statusCode || 0);

  if (status === 403 || upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_SERVICE_BLOCKED') || upper.includes('ARE BLOCKED')) {
    return {
      code: 'GEMINI_PERMISSION_DENIED',
      userMessage:
        'Gemini API access was denied (403 PERMISSION_DENIED). Please check your API key and permissions in the Settings > Secrets panel.',
      isAuthOrPermission: true,
    };
  }
  if (status === 400 && (upper.includes('API_KEY_INVALID') || upper.includes('API KEY NOT VALID'))) {
    return {
      code: 'API_KEY_INVALID',
      userMessage:
        'The configured Gemini API key is invalid. Please select or update a valid key in the Settings > Secrets panel.',
      isAuthOrPermission: true,
    };
  }
  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return {
      code: 'GEMINI_QUOTA_EXHAUSTED',
      userMessage:
        'Gemini API quota or rate limit exceeded (429 RESOURCE_EXHAUSTED). Please retry shortly or check your tier in Settings > Secrets.',
      isAuthOrPermission: false,
    };
  }
  if (status === 404 || upper.includes('NOT_FOUND')) {
    return {
      code: 'GEMINI_MODEL_NOT_FOUND',
      userMessage: rawMessage || 'Requested Gemini model was not found.',
      isAuthOrPermission: false,
    };
  }
  if (
    status === 503 ||
    upper.includes('"STATUS":"UNAVAILABLE"') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('UNAVAILABLE')
  ) {
    return {
      code: 'AI_UNAVAILABLE',
      userMessage:
        'The AI model is temporarily experiencing high demand (503). Please wait a few seconds and try again.',
      isAuthOrPermission: false,
    };
  }
  if (upper.includes('TIMED OUT') || upper.includes('TIMEOUT')) {
    return {
      code: 'AI_TIMEOUT',
      userMessage: 'The AI request timed out. Please try again.',
      isAuthOrPermission: false,
    };
  }
  return {
    code: err?.code || 'AI_UPSTREAM_FAILED',
    userMessage: rawMessage || 'AI model service is temporarily unavailable.',
    isAuthOrPermission: false,
  };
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

function extractGroundingCitations(response: any): Array<{ title: string; url: string }> {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const out: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();
  for (const ch of chunks) {
    const uri = ch?.web?.uri;
    if (typeof uri === 'string' && uri.startsWith('http') && !seen.has(uri)) {
      seen.add(uri);
      out.push({ title: String(ch.web.title || uri), url: uri });
    }
  }
  return out;
}

function inferFeatureTier(feature: AiFeatureKey, explicit?: AiGatewayGenerateParams['complexity']): 'lite' | 'standard' | 'advanced' | 'vision' | 'transcribe' {
  if (explicit) return explicit;
  const cfg = getAiCostConfig();
  const tier = cfg.features[feature]?.tier;
  if (tier === 'lite' || tier === 'standard' || tier === 'advanced' || tier === 'vision' || tier === 'transcribe') {
    return tier;
  }
  return 'standard';
}

export class AiGateway {
  static readonly DEFAULT_TIMEOUT_MS = 22_000;
  private static inFlightRequests = new Map<string, Promise<AiGatewayGenerateResult>>();

  static async generateText(params: AiGatewayGenerateParams): Promise<AiGatewayGenerateResult> {
    const startedAt = Date.now();
    const recentUserHistory = (params.history || [])
      .filter((h) => h.role === 'user')
      .slice(-3)
      .map((h) => h.content);
    assertStudyQueryAllowed(
      [params.prompt, params.semanticQueryText, params.cacheScope?.topic, ...recentUserHistory],
      { allowLongAcademicDoc: params.feature === 'creator_generate' }
    );

    const budget = getFeatureTokenBudget(params.feature);
    const mergedParts = params.extraParts || params.inlineParts;
    const cacheAllowed =
      params.allowCache !== false &&
      params.bypassCache !== true &&
      !params.imagePart &&
      !params.audioPart &&
      !(mergedParts && mergedParts.length > 0);

    const rawScope = params.cacheScope || params.cacheContextMeta || {};
    const contextMeta: AiCachedResponseContextMeta = {
      feature: params.feature,
      ...rawScope,
      ...(rawScope.isPrivate ? { userId: rawScope.userId || params.userId } : {}),
    };
    const userScope = params.userScope || (contextMeta.isPrivate ? params.userId : 'public');
    const effectiveCachePrompt = (params.cachePrompt ?? params.prompt).trim();

    // Priority 1: Persistent multi-layer exact / semantic / FAQ response cache (0 tokens, 0 credits)
    if (cacheAllowed && effectiveCachePrompt) {
      const lookup = await AiResponseCache.lookup({
        prompt: effectiveCachePrompt,
        scope: contextMeta,
        userScope,
        semanticQueryText: params.semanticQueryText || effectiveCachePrompt,
        allowSemantic: params.allowSemanticCache !== false,
      });

      if (lookup.hit && lookup.entry) {
        const tier = inferFeatureTier(params.feature, params.complexity);
        const savedIn = lookup.entry.inputTokens || estimateTokens(effectiveCachePrompt);
        const savedOut = lookup.entry.outputTokens || estimateTokens(lookup.entry.responseText);
        const outcome = await AiCostControlService.recordUsageOutcome({
          userId: params.userId,
          feature: params.feature,
          model: lookup.entry.modelUsed,
          tier,
          inputTokens: savedIn,
          outputTokens: savedOut,
          tokensSaved: savedIn + savedOut,
          cacheHit: true,
          cacheLayer: lookup.layer,
          latencyMs: Date.now() - startedAt,
          success: true,
        });

        return {
          text: lookup.entry.responseText,
          modelUsed: lookup.entry.modelUsed,
          tier,
          citations: [],
          cacheHit: true,
          cached: true,
          cacheLayer: lookup.layer,
          cacheMatchType: lookup.matchType,
          inputTokens: 0,
          outputTokens: 0,
          creditsCharged: 0,
          creditsRemaining: outcome.creditsRemaining,
          latencyMs: Date.now() - startedAt,
        };
      }
    }

    const canCoalesce =
      cacheAllowed &&
      Boolean(effectiveCachePrompt) &&
      !params.tools?.length;
    const dedupKey = canCoalesce
      ? [
          userScope,
          params.feature,
          contextMeta.subject || '',
          contextMeta.chapter || '',
          contextMeta.topic || '',
          contextMeta.difficulty || '',
          contextMeta.mode || '',
          params.requestedModel || '',
          params.responseMimeType || '',
          effectiveCachePrompt,
        ].join('::')
      : '';

    if (dedupKey) {
      const existingInFlight = AiGateway.inFlightRequests.get(dedupKey);
      if (existingInFlight) {
        const shared = await existingInFlight;
        return {
          ...shared,
          cacheHit: true,
          cached: true,
          cacheLayer: 'exact',
          cacheMatchType: 'exact',
          creditsCharged: 0,
          latencyMs: Date.now() - startedAt,
        };
      }
    }

    const executeUpstream = async (): Promise<AiGatewayGenerateResult> => {
      // Check API key availability BEFORE deducting user credits
      const ai = getServerGeminiClient();
      if (!ai) {
        throw new AiUnavailableError(
          'GEMINI_API_KEY is not configured on the server. Add a Gemini API key to enable live AI generation.',
          'API_KEY_MISSING',
          503
        );
      }

      // Priority 2: Server-authoritative usage caps (429) & credit balance reservation (402)
      // Placed inside executeUpstream so concurrent identical requests coalesce before reserving.
      let reservation: CreditReservation | undefined;
      try {
        reservation = await AiCostControlService.reserveForRequest({
          userId: params.userId,
          feature: params.feature,
          bypassCredits: Boolean(params.bypassCredits || params.skipCredits),
          idempotencyKey: params.idempotencyKey,
        });
      // Priority 3: Token optimization (history compaction + relevant context chunking + prompt budget)
      const optimizedBaseSystem = optimizeSystemPrompt(
        params.systemInstruction,
        Math.max(120, Math.floor(budget.maxInputTokens * 0.35))
      );
      const optimizedSystem = injectStudyPolicySystemPrompt(optimizedBaseSystem, {
        jsonMode: params.responseMimeType === 'application/json' || Boolean(params.responseSchema),
      });

      const promptParts: string[] = [];
      let tokensSavedByCompaction = 0;

      if (params.history && params.history.length > 0) {
        const compacted = compactConversationHistory(
          params.history,
          budget.maxHistoryTurns,
          budget.summaryTriggerTurns,
          Math.floor(budget.maxInputTokens * 0.3)
        );
        tokensSavedByCompaction += compacted.tokensSaved;
        if (compacted.summaryBlock) {
          promptParts.push(compacted.summaryBlock);
        }
        if (compacted.recentTurns.length > 0) {
          promptParts.push(
            '[RECENT TURNS]\n' +
              compacted.recentTurns.map((t) => `${t.role.toUpperCase()}: ${t.content}`).join('\n')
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
      const boundedPrompt = truncateToTokenBudget(mergedPrompt, remainingInputBudget).text;

      // Priority 4: Model routing + ordered fallback cascade
      const inferredTier = params.imagePart
        ? 'vision'
        : params.audioPart
        ? 'transcribe'
        : inferFeatureTier(params.feature, params.complexity);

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
      if (mergedParts && mergedParts.length > 0) {
        requestContents = [...mergedParts, { text: boundedPrompt }];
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

      const timeoutMs = params.timeoutMs || AiGateway.DEFAULT_TIMEOUT_MS;
      const deadlineAt = Date.now() + timeoutMs;
      let primaryErr: any = null;
      let lastErr: any = null;

      for (const model of candidateModels) {
        const remainingMs = deadlineAt - Date.now();
        if (remainingMs <= 0) {
          if (!primaryErr) {
            primaryErr = new Error(`AI request timed out after ${Math.round(timeoutMs / 1000)}s`);
          }
          break;
        }
        try {
          const isGemini4 = model.startsWith('gemini-4');
          const isGemini3 = model.startsWith('gemini-3');
          const isTranscribe = model.includes('transcribe');
          const configPayload: Record<string, any> = {
            maxOutputTokens,
          };
          if (!isGemini4) {
            configPayload.temperature = params.temperature ?? routeDecision.temperature;
          }
          if (optimizedSystem) configPayload.systemInstruction = optimizedSystem;
          if (params.responseMimeType) configPayload.responseMimeType = params.responseMimeType;
          if (params.responseSchema) configPayload.responseSchema = params.responseSchema;
          if (params.tools) configPayload.tools = params.tools;

          if (!isTranscribe && (isGemini4 || isGemini3)) {
            let level = params.thinkingLevel;
            if (!level && isGemini4) {
              if (params.responseMimeType === 'application/json' || inferredTier === 'lite') {
                level = ThinkingLevel?.LOW ?? 'LOW';
              } else if (inferredTier === 'advanced') {
                level = ThinkingLevel?.HIGH ?? 'HIGH';
              } else {
                level = ThinkingLevel?.MEDIUM ?? 'MEDIUM';
              }
            }
            if (level) {
              // MINIMAL is unsupported on Gemini 4 models; clamp to LOW
              const safeLevel =
                isGemini4 && level === (ThinkingLevel?.MINIMAL ?? 'MINIMAL')
                  ? (ThinkingLevel?.LOW ?? 'LOW')
                  : level;
              configPayload.thinkingConfig = { thinkingLevel: safeLevel };
              if (isGemini4) {
                const headroom =
                  safeLevel === (ThinkingLevel?.HIGH ?? 'HIGH')
                    ? 1024
                    : safeLevel === (ThinkingLevel?.MEDIUM ?? 'MEDIUM')
                    ? 512
                    : 256;
                configPayload.maxOutputTokens = Math.min(16384, maxOutputTokens + headroom);
              }
            }
          }

          const response = await withTimeout(
            ai.models.generateContent({
              model,
              contents: requestContents,
              config: configPayload,
            }),
            remainingMs,
            `AI request to ${model} timed out after ${Math.round(timeoutMs / 1000)}s`
          );

          const rawText = String(response?.text || '').trim();
          const hasToolCalls =
            Array.isArray((response as any)?.functionCalls) &&
            (response as any).functionCalls.length > 0;
          if (!rawText && !hasToolCalls) {
            throw new Error(`Model ${model} returned an empty response.`);
          }
          assertStudyModelTextAllowed(rawText);

          const citations = extractGroundingCitations(response);
          const usageMeta = (response as any)?.usageMetadata;
          const inputTokens =
            Number(usageMeta?.promptTokenCount) ||
            estimateTokens(`${optimizedSystem || ''}\n${boundedPrompt}`);
          const outputTokens =
            Number(usageMeta?.candidatesTokenCount) || estimateTokens(rawText);

          if (cacheAllowed && effectiveCachePrompt && rawText && !hasToolCalls) {
            await AiResponseCache.store({
              feature: params.feature,
              prompt: effectiveCachePrompt,
              scope: contextMeta,
              userScope,
              semanticQueryText: params.semanticQueryText || effectiveCachePrompt,
              responseText: rawText,
              modelUsed: model,
              inputTokens,
              outputTokens,
              isFaq: Boolean(params.isFaq),
            });
          }

          const resolvedTier = inferredTier as AiModelTier;
          const outcome = await AiCostControlService.recordUsageOutcome({
            reservation,
            userId: params.userId,
            feature: params.feature,
            model,
            tier: resolvedTier,
            inputTokens,
            outputTokens,
            tokensSaved: tokensSavedByCompaction,
            cacheHit: false,
            cacheLayer: 'none',
            latencyMs: Date.now() - startedAt,
            success: true,
          });

          return {
            text: rawText,
            modelUsed: model,
            tier: resolvedTier,
            citations,
            cacheHit: false,
            cached: false,
            cacheLayer: 'none',
            cacheMatchType: 'none',
            inputTokens,
            outputTokens,
            creditsCharged: outcome.record.creditsCharged,
            creditsRemaining: outcome.creditsRemaining,
            latencyMs: Date.now() - startedAt,
            rawResponse: response,
          };
        } catch (err: any) {
          if (err instanceof AiStudyPolicyError) {
            primaryErr = err;
            lastErr = err;
            break;
          }
          if (!primaryErr) primaryErr = err;
          lastErr = err;
          const classified = classifyGeminiError(err);
          console.warn(`[AiGateway] ${params.feature} model ${model} failed (${classified.code}):`, err?.message || err);
          if (classified.isAuthOrPermission) {
            break;
          }
        }
      }

      throw primaryErr || lastErr || new Error('All AI fallback models failed to generate a response.');
    } catch (err: any) {
      if (err instanceof AiStudyPolicyError) {
        if (reservation) {
          await AiCostControlService.recordUsageOutcome({
            reservation,
            userId: params.userId,
            feature: params.feature,
            model: 'policy-blocked',
            tier: inferFeatureTier(params.feature, params.complexity),
            inputTokens: 0,
            outputTokens: 0,
            cacheHit: false,
            cacheLayer: 'none',
            latencyMs: Date.now() - startedAt,
            success: false,
            errorCode: err.code,
          }).catch(() => {});
        }
        throw err;
      }
      if (err instanceof AiLimitError || err instanceof AiCreditError) {
        throw err;
      }

      const classified = classifyGeminiError(err);
      if (reservation) {
        await AiCostControlService.recordUsageOutcome({
          reservation,
          userId: params.userId,
          feature: params.feature,
          model: 'unavailable',
          tier: inferFeatureTier(params.feature, params.complexity),
          inputTokens: 0,
          outputTokens: 0,
          cacheHit: false,
          cacheLayer: 'none',
          latencyMs: Date.now() - startedAt,
          success: false,
          errorCode: classified.code,
        }).catch(() => {});
      }

      if (err instanceof AiUnavailableError) {
        throw err;
      }
      throw new AiUnavailableError(
        classified.userMessage,
        classified.code,
        503
      );
    }
    };

    const upstreamPromise = executeUpstream();
    if (dedupKey) {
      AiGateway.inFlightRequests.set(dedupKey, upstreamPromise);
    }
    try {
      return await upstreamPromise;
    } finally {
      if (dedupKey) {
        AiGateway.inFlightRequests.delete(dedupKey);
      }
    }
  }

  static execute(params: AiGatewayGenerateParams) {
    return this.generateText(params);
  }
}
