import { createHash } from 'node:crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { RagEngine } from './ragEngine';
import { ModelRouter } from './modelRouter';
import { CopilotCacheEngine } from './copilotCacheEngine';
import { MASTER_QUESTION_BANK } from '../data/questionBankData';
import { Database } from '../db';
import { AiCostControlService, CreditReservation } from './aiCostControlService';
import { AiResponseCache } from './aiResponseCache';
import {
  estimateTokens,
  optimizeConversationHistory,
  truncateToTokenBudget,
} from './aiTokenOptimizer';
import { getAiCostConfig } from './aiCostConfig';
import {
  CopilotMode,
  LearnerLevel,
  CopilotContextPayload,
  CopilotCitation,
  CopilotToolCall,
  CopilotArtifact,
  CopilotImageAttachment,
  CopilotFallbackQuestion,
  CopilotUnavailableReason,
} from '../../src/types/copilot';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    cachedClient = null;
    cachedApiKey = undefined;
    return null;
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    try {
      cachedClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      cachedApiKey = apiKey;
    } catch (e) {
      console.warn('Failed to initialize GoogleGenAI client:', e);
      cachedClient = null;
      cachedApiKey = undefined;
    }
  }
  return cachedClient;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMessage = 'Operation timed out'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(errorMessage)), timeoutMs);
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

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BASE64_LENGTH = 5_500_000;

export function sanitizeImageAttachment(input?: CopilotImageAttachment | null): CopilotImageAttachment | undefined {
  if (!input || typeof input !== 'object') return undefined;
  if (!ALLOWED_IMAGE_MIMES.has(input.mimeType)) {
    throw new Error('Unsupported image format. Please upload PNG, JPEG, or WebP.');
  }
  if (typeof input.data !== 'string' || !input.data.trim()) {
    throw new Error('Attached image is empty.');
  }
  const stripped = input.data.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
  if (!stripped || stripped.length > MAX_IMAGE_BASE64_LENGTH) {
    throw new Error('Attached image exceeds the 4 MB limit.');
  }
  return {
    mimeType: input.mimeType,
    data: stripped,
    name: typeof input.name === 'string' ? input.name.slice(0, 80) : undefined,
  };
}

const SUBJECT_KEYWORDS: Array<{ subjectId: string; keywords: RegExp }> = [
  { subjectId: 'math', keywords: /\b(calc|calculus|derivative|integral|limit|differentiab|matrix|eigen|trig|polynomial|extrema|theorem|algebra|probability|math)\b/i },
  { subjectId: 'physics', keywords: /\b(force|newton|momentum|energy|torque|electric|magnetic|circuit|wave|optics|quantum|kinematic|gravity|physics|velocity|thermodynamic)\b/i },
  { subjectId: 'chemistry', keywords: /\b(chem|chemistry|mole|molar|orbital|reaction|sn1|sn2|acid|base|ph|equilibrium|enthalpy|gibbs|organic|inorganic|bond|hybridization)\b/i },
  { subjectId: 'biology', keywords: /\b(bio|biology|cell|dna|rna|mitochondria|enzyme|genetics|photosynthesis|respiration|nervous|evolution|atp|protein)\b/i },
  { subjectId: 'cs', keywords: /\b(python|code|function|algorithm|complexity|tree|graph|dp|recursion|array|sort|sql|class|loop|binary)\b/i },
  { subjectId: 'ai_ml', keywords: /\b(gradient|neural|backprop|loss|softmax|transformer|attention|overfitting|regression|classification|machine learning)\b/i },
];

export function selectFallbackPracticeQuestions(
  prompt: string,
  context?: CopilotContextPayload,
  limit = 3
): CopilotFallbackQuestion[] {
  const lowerPrompt = prompt.toLowerCase();
  const explicitSubject = context?.subjectId || context?.activeQuestion?.subjectId;
  const inferredSubject =
    explicitSubject ||
    SUBJECT_KEYWORDS.find((entry) => entry.keywords.test(lowerPrompt))?.subjectId;

  const tokens = Array.from(
    new Set(
      lowerPrompt
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4)
    )
  );

  const scored = MASTER_QUESTION_BANK.filter(
    (q) => Array.isArray(q.options) && q.options.length >= 2
  ).map((q) => {
    let score = 0;
    if (inferredSubject && q.subjectId === inferredSubject) score += 10;
    if (context?.topicId && q.topicId === context.topicId) score += 8;
    const haystack = `${q.topicId} ${q.questionText} ${(q.tags || []).join(' ')}`.toLowerCase();
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 3;
    }
    return { q, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const seenTopics = new Set<string>();
  const picked: CopilotFallbackQuestion[] = [];
  for (const item of scored) {
    if (picked.length >= limit) break;
    if (seenTopics.has(item.q.id)) continue;
    seenTopics.add(item.q.id);
    picked.push({
      id: item.q.id,
      subjectId: item.q.subjectId,
      topicId: item.q.topicId,
      difficulty: item.q.difficulty,
      questionText: item.q.questionText,
      options: item.q.options || [],
      correctAnswer: item.q.correctAnswer as any,
      explanation: item.q.explanation,
    });
  }
  return picked;
}

export interface CopilotGenerationResult {
  reply: string;
  modelUsed: string;
  citations: CopilotCitation[];
  toolCalls: CopilotToolCall[];
  artifact?: CopilotArtifact;
  fromCache?: boolean;
  hintOnly?: boolean;
  unavailableReason?: CopilotUnavailableReason;
  fallbackPracticeQuestions?: CopilotFallbackQuestion[];
  creditsCharged?: number;
  creditsRemaining?: number;
}

export class CopilotGateway {
  static readonly REQUEST_TIMEOUT_MS = 20000;

  /**
   * Main entrypoint for Copilot generation with full RAG context, semantic/exact cache,
   * token budget compaction, server credit reservation, and fallback resilience
   */
  static async generate(params: {
    userId: string;
    conversationId?: string;
    prompt: string;
    mode?: CopilotMode;
    learnerLevel?: LearnerLevel;
    context?: CopilotContextPayload;
    selectedModel?: string;
    hintFirst?: boolean;
    revealFullSolution?: boolean;
    imageAttachment?: CopilotImageAttachment;
    timeoutMs?: number;
    idempotencyKey?: string;
  }): Promise<CopilotGenerationResult> {
    const started = Date.now();
    const {
      userId,
      conversationId,
      prompt,
      mode = 'socratic_hint',
      learnerLevel = 'intermediate',
      context,
      selectedModel,
      hintFirst = false,
      revealFullSolution = false,
      imageAttachment,
      timeoutMs = CopilotGateway.REQUEST_TIMEOUT_MS,
      idempotencyKey,
    } = params;

    const effectiveHintFirst = Boolean(hintFirst && !revealFullSolution);
    const validImage = sanitizeImageAttachment(imageAttachment);
    const effectivePrompt = prompt.trim() || (validImage ? 'Solve and explain the question shown in this image.' : '');

    const { chunks, citations } = RagEngine.retrieveContext(userId, effectivePrompt, context, 4);
    const ragContextFormatted = RagEngine.formatChunksForPrompt(chunks);

    const routeDecision = ModelRouter.selectModel(
      effectivePrompt,
      mode,
      ragContextFormatted.length,
      selectedModel,
      Boolean(validImage)
    );

    const systemInstruction = ModelRouter.buildSystemPrompt(
      mode,
      learnerLevel,
      context?.socraticGuidanceLevel || 'high',
      effectiveHintFirst
    );

    const cfg = getAiCostConfig();
    const maxInputTokens = cfg.features.copilot_chat?.maxInputTokens || 2200;

    let fullPrompt = '';
    if (context?.activeQuestion) {
      fullPrompt += `[ACTIVE PRACTICE QUESTION CONTEXT]:
Question: "${context.activeQuestion.questionText}"
User Answer Given: "${context.activeQuestion.userAnswer || 'Not yet submitted'}"
Authoritative Answer: "${context.activeQuestion.correctAnswer || 'Unknown'}"
Explanation: "${context.activeQuestion.explanation || ''}"\n\n`;
    }

    if (context?.studyContextNote) {
      fullPrompt += `[STUDENT NOTE/FOCUS]: ${truncateToTokenBudget(context.studyContextNote, 300, 'head').text}\n\n`;
    }

    if (ragContextFormatted) {
      fullPrompt += `${truncateToTokenBudget(ragContextFormatted, 900, 'head').text}\n\n`;
    }

    if (revealFullSolution) {
      fullPrompt += `[INSTRUCTION]: The student requested the full step-by-step solution now. Provide Answer, Step-by-step, and Check yourself.\n\n`;
    }

    // Compact prior conversation history if conversationId exists
    let historySection = '';
    let tokensSavedByCompaction = 0;
    if (conversationId) {
      const convData = Database.getCopilotConversation(userId, conversationId);
      const priorMsgs = (convData?.messages || []).slice(0, -1); // exclude current user message just appended
      if (priorMsgs.length > 0) {
        const histOpt = optimizeConversationHistory(
          priorMsgs.map((m) => ({ role: m.role, content: m.content })),
          3,
          450
        );
        tokensSavedByCompaction = histOpt.tokensSaved;
        if (histOpt.summaryBlock) historySection += `${histOpt.summaryBlock}\n`;
        if (histOpt.recentTurns.length > 0) {
          historySection +=
            histOpt.recentTurns.map((t) => `${t.role === 'user' ? 'Student' : 'Tutor'}: ${t.content}`).join('\n') +
            '\n\n';
        }
      }
    }

    fullPrompt += `${historySection}[USER QUERY]:\n${truncateToTokenBudget(effectivePrompt, Math.max(300, maxInputTokens - estimateTokens(fullPrompt)), 'head').text}`;

    const imageDigest = validImage
      ? createHash('sha256').update(`${validImage.mimeType}:${validImage.data}`).digest('hex')
      : undefined;

    const cacheKey = CopilotCacheEngine.generateKey({
      userId,
      prompt: fullPrompt,
      systemInstruction,
      mode,
      learnerLevel,
      modelPreference: selectedModel,
      citations,
      hintFirst: effectiveHintFirst,
      revealFullSolution,
      imageDigest,
    });
    const cached = CopilotCacheEngine.get(cacheKey);
    if (cached) {
      const savedIn = estimateTokens(fullPrompt + systemInstruction);
      const savedOut = estimateTokens(cached.reply);
      const recorded = await AiCostControlService.recordUsageOutcome({
        userId,
        feature: 'copilot_chat',
        model: cached.modelUsed,
        tier: routeDecision.tier,
        inputTokens: savedIn,
        outputTokens: savedOut,
        tokensSaved: savedIn + savedOut,
        cacheHit: true,
        cacheLayer: 'exact',
        latencyMs: Date.now() - started,
        success: true,
      });
      return {
        reply: cached.reply,
        modelUsed: `${cached.modelUsed} (⚡ Zero-Cost Cache)`,
        citations: cached.citations || [],
        toolCalls: [],
        fromCache: true,
        hintOnly: effectiveHintFirst,
        creditsCharged: 0,
        creditsRemaining: recorded.creditsRemaining,
      };
    }

    // Semantic/FAQ lookup ONLY when query has NO private RAG docs, NO image, NO active question, and is substantive
    const isEligibleForSharedSemantic =
      citations.length === 0 &&
      !context?.studyContextNote &&
      !context?.activeQuestion &&
      !validImage &&
      !effectiveHintFirst &&
      !revealFullSolution &&
      !historySection &&
      effectivePrompt.length >= 18;

    const sharedScope = {
      feature: 'copilot_chat' as const,
      subject: context?.subjectId || 'general',
      difficulty: learnerLevel,
      mode,
      outputFormat: 'markdown',
      isPrivate: !isEligibleForSharedSemantic,
      userId,
    };

    if (isEligibleForSharedSemantic) {
      const semanticHit = await AiResponseCache.lookup({
        prompt: effectivePrompt,
        scope: sharedScope,
        semanticQueryText: effectivePrompt,
      });
      if (semanticHit.hit && semanticHit.entry) {
        const savedIn = semanticHit.entry.inputTokens || estimateTokens(fullPrompt);
        const savedOut = semanticHit.entry.outputTokens || estimateTokens(semanticHit.entry.responseText);
        const recorded = await AiCostControlService.recordUsageOutcome({
          userId,
          feature: 'copilot_chat',
          model: semanticHit.entry.modelUsed,
          tier: routeDecision.tier,
          inputTokens: savedIn,
          outputTokens: savedOut,
          tokensSaved: savedIn + savedOut,
          cacheHit: true,
          cacheLayer: semanticHit.layer,
          latencyMs: Date.now() - started,
          success: true,
        });
        return {
          reply: semanticHit.entry.responseText,
          modelUsed: `${semanticHit.entry.modelUsed} (⚡ Semantic Cache)`,
          citations: [],
          toolCalls: [],
          fromCache: true,
          hintOnly: effectiveHintFirst,
          creditsCharged: 0,
          creditsRemaining: recorded.creditsRemaining,
        };
      }
    }

    const ai = getGeminiClient();
    let sawTimeout = false;
    let reservation: CreditReservation | undefined;

    if (ai) {
      // Reserve credits & check server-side limits right before external API calls
      reservation = await AiCostControlService.reserveForRequest({
        userId,
        feature: 'copilot_chat',
        idempotencyKey,
      });

      const candidateModels = routeDecision.fallbackModels;

      const requestContents: any = validImage
        ? [
            {
              inlineData: {
                mimeType: validImage.mimeType,
                data: validImage.data,
              },
            },
            { text: fullPrompt },
          ]
        : fullPrompt;

      for (const model of candidateModels) {
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            const isGemini4 = model.startsWith('gemini-4');
            const config: any = {
              systemInstruction,
              maxOutputTokens: Math.max(routeDecision.maxOutputTokens || 2200, 1800),
            };
            if (isGemini4) {
              config.thinkingConfig = {
                thinkingLevel:
                  routeDecision.tier === 'advanced'
                    ? (ThinkingLevel?.MEDIUM ?? 'MEDIUM')
                    : (ThinkingLevel?.LOW ?? 'LOW'),
              };
            } else {
              config.temperature = routeDecision.temperature;
            }

            const response = await withTimeout(
              ai.models.generateContent({
                model,
                contents: requestContents,
                config,
              }),
              timeoutMs,
              `Gemini request to ${model} timed out after ${Math.round(timeoutMs / 1000)}s`
            );

            if (response.text && response.text.trim()) {
              const rawReply = response.text.trim();

              const wantsArtifact =
                /flashcard|create cards|save deck|practice question|quiz me/i.test(effectivePrompt) ||
                mode === 'practice_generator';
              const reply = wantsArtifact
                ? `${rawReply}\n\nAutomatic artifact creation from this response is not available. Review the answer before using it; no deck or practice question was saved.`
                : rawReply;

              const usageMeta: any = response.usageMetadata || {};
              const inputTokens =
                Number(usageMeta.promptTokenCount) || estimateTokens(fullPrompt + systemInstruction);
              const outputTokens =
                Number(usageMeta.candidatesTokenCount) || estimateTokens(reply);

              const recorded = await AiCostControlService.recordUsageOutcome({
                reservation,
                userId,
                feature: 'copilot_chat',
                model,
                tier: routeDecision.tier,
                inputTokens,
                outputTokens,
                tokensSaved: tokensSavedByCompaction,
                cacheHit: false,
                cacheLayer: 'none',
                latencyMs: Date.now() - started,
                success: true,
              });

              CopilotCacheEngine.set(cacheKey, {
                reply,
                modelUsed: model,
                mode,
                citations,
                toolCalls: [],
              });

              if (isEligibleForSharedSemantic && !wantsArtifact) {
                await AiResponseCache.store({
                  prompt: effectivePrompt,
                  scope: sharedScope,
                  semanticQueryText: effectivePrompt,
                  modelUsed: model,
                  responseText: reply,
                  inputTokens,
                  outputTokens,
                  isFaq: true,
                });
              }

              return {
                reply,
                modelUsed: model,
                citations,
                toolCalls: [],
                fromCache: false,
                hintOnly: effectiveHintFirst,
                creditsCharged: recorded.record.creditsCharged,
                creditsRemaining: recorded.creditsRemaining,
              };
            }
          } catch (err: any) {
            const msg = String(err?.message || err || '');
            if (/timed out/i.test(msg)) {
              sawTimeout = true;
            }
            const isTransient =
              err?.status === 503 ||
              err?.status === 429 ||
              msg.includes('503') ||
              msg.includes('429') ||
              msg.includes('high demand') ||
              msg.includes('quota');

            console.warn(
              `Copilot Gemini generation with ${model} (attempt ${attempt}) encountered ${isTransient ? 'transient error' : 'error'}:`,
              msg
            );

            if (isTransient && attempt === 1) {
              await new Promise((r) => setTimeout(r, 600));
              continue;
            }
            break;
          }
        }
      }
    }

    const unavailableReason: CopilotUnavailableReason = !ai
      ? 'API_KEY_MISSING'
      : sawTimeout
      ? 'TIMEOUT'
      : 'MODEL_UNAVAILABLE';

    if (reservation) {
      await AiCostControlService.recordUsageOutcome({
        reservation,
        userId,
        feature: 'copilot_chat',
        model: 'unavailable',
        tier: routeDecision.tier,
        inputTokens: 0,
        outputTokens: 0,
        cacheHit: false,
        cacheLayer: 'none',
        latencyMs: Date.now() - started,
        success: false,
        errorCode: unavailableReason,
      });
    }

    const fallbackPracticeQuestions = selectFallbackPracticeQuestions(effectivePrompt, context, 3);
    const friendlyReply =
      unavailableReason === 'API_KEY_MISSING'
        ? 'AI tutor is currently offline because the server AI key is not configured. Retry later, or practice these verified questions on the same topic below.'
        : unavailableReason === 'TIMEOUT'
        ? 'The AI tutor timed out after 20s while waiting for a model response. Tap Retry below, or solve these practice questions on the same topic.'
        : 'AI models are temporarily busy or unreachable right now. Tap Retry below, or work through these practice questions on the same topic.';

    return {
      reply: friendlyReply,
      modelUsed: 'unavailable',
      citations: [],
      toolCalls: [],
      fromCache: false,
      hintOnly: false,
      unavailableReason,
      fallbackPracticeQuestions,
      creditsCharged: 0,
      creditsRemaining: Database.getAiCreditAccount(userId)?.balance ?? undefined,
    };
  }
}
