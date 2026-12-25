import { Router, Request, Response } from 'express';
import { ThinkingLevel } from '@google/genai';
import { Database } from '../db';
import { getAiCostConfig } from '../services/aiCostConfig';
import { AiCostControlService, AiCreditError, AiLimitError } from '../services/aiCostControlService';
import { AiGateway, AiUnavailableError } from '../services/aiGateway';
import { ReusableQuestionBank } from '../services/reusableQuestionBank';
import { compactDifficultyDirective } from '../services/aiTokenOptimizer';
import { chatValidation, handleValidation, sanitizeInput } from '../middleware/validate';
import type { AiFeatureKey, ReusableQuestionType } from '../../src/types/aiCost';
import {
  AiStudyPolicyError,
  assertStudyPayloadAllowed,
  assertStudyQueryAllowed,
} from '../services/studyGuardrail';

const router = Router();

// Kept exported for existing callers/tests; real persistence lives in AiCostControlService
const userAiUsageMap = new Map<string, { count: number; windowStart: number }>();
const MAX_USAGE_ENTRIES = 2000;
const USAGE_WINDOW_MS = 60 * 60 * 1000;

export function recordAiUsage(userId: string): number {
  const now = Date.now();
  if (userAiUsageMap.size >= MAX_USAGE_ENTRIES && !userAiUsageMap.has(userId)) {
    for (const [key, val] of userAiUsageMap.entries()) {
      if (now - val.windowStart > USAGE_WINDOW_MS) userAiUsageMap.delete(key);
    }
    if (userAiUsageMap.size >= MAX_USAGE_ENTRIES) {
      const oldestKey = userAiUsageMap.keys().next().value;
      if (oldestKey !== undefined) userAiUsageMap.delete(oldestKey);
    }
  }
  const entry = userAiUsageMap.get(userId);
  if (!entry || now - entry.windowStart > USAGE_WINDOW_MS) {
    userAiUsageMap.set(userId, { count: 1, windowStart: now });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

export function getAiHourlyUsage(userId: string): number {
  const now = Date.now();
  const entry = userAiUsageMap.get(userId);
  if (!entry || now - entry.windowStart > 60 * 60 * 1000) {
    return 0;
  }
  return entry.count;
}

function getAuthenticatedUserId(req: Request): string {
  return (req as any).userId || (req as any).user?.id || 'guest_user';
}

function getIdempotencyKey(req: Request): string | undefined {
  const raw = req.body?.idempotencyKey || req.get('x-idempotency-key');
  return typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 120) : undefined;
}

// GET /api/ai/usage
router.get('/usage', (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const summary = AiCostControlService.getUserCreditsSummary(userId);
    const used = Math.max(getAiHourlyUsage(userId), summary.dailyRequestsUsed);
    const limit = summary.dailyRequestsLimit;

    res.json({
      used,
      limit,
      tier: summary.tier,
      remaining: Math.max(0, limit - used),
      windowMs: 24 * 60 * 60 * 1000,
      dailyUsed: summary.dailyRequestsUsed,
      dailyLimit: summary.dailyRequestsLimit,
      monthlyUsed: summary.monthlyRequestsUsed,
      monthlyLimit: summary.monthlyRequestsLimit,
      creditsBalance: summary.balance,
      dailySpendUsd: summary.dailySpendUsd,
      monthlySpendUsd: summary.monthlySpendUsd,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch AI usage.' });
  }
});

// GET /api/ai/credits — Server-authoritative AI credit balance & transaction history
router.get('/credits', (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const summary = AiCostControlService.getUserCreditsSummary(userId);
    const cfg = getAiCostConfig();
    res.json({
      success: true,
      credits: summary,
      operations: cfg.featureCreditCosts,
      ...summary,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load AI credits.' });
  }
});

type DifficultyTier = 'beginner' | 'intermediate' | 'advanced';

function normalizeDifficulty(raw: unknown): DifficultyTier {
  const val = String(raw || '').toLowerCase().trim();
  if (val === 'beginner' || val === 'advanced') return val;
  return 'intermediate';
}

function normalizeQuestionType(raw: unknown): ReusableQuestionType | 'mixed' {
  const val = String(raw || '').toLowerCase().trim();
  if (val === 'true_false' || val === 'fill_in_blank' || val === 'match' || val === 'mixed') {
    return val;
  }
  return 'multiple_choice';
}

function handlePolicyError(err: any, res: Response): boolean {
  if (err instanceof AiStudyPolicyError || err instanceof AiLimitError || err instanceof AiCreditError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return true;
  }
  return false;
}

// POST /api/ai/chat
router.post('/chat', chatValidation, handleValidation, async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const prompt = req.body.prompt || req.body.message;
    const { mode = 'socratic_hint', context, difficulty, subject = 'general', history } = req.body;

    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    assertStudyQueryAllowed([
      String(prompt),
      context ? String(context) : '',
      ...(Array.isArray(history) ? history.filter((h: any) => h?.role === 'user').slice(-3).map((h: any) => String(h?.content || '')) : []),
    ]);

    const diffTier = normalizeDifficulty(difficulty);
    const roleRule =
      mode === 'socratic_hint'
        ? 'Socratic Tutor: guide with first-principles questions/hints; NEVER reveal final answer.'
        : mode === 'conceptual_explainer'
        ? 'First-Principles Explainer: clear physical analogies and core equations.'
        : 'Analytical Engine: clear step-by-step derivations and boundary checks.';
    const systemInstruction = `${roleRule} ${compactDifficultyDirective(diffTier)}`;

    try {
      const result = await AiGateway.generateText({
        userId,
        feature: 'ai_chat',
        prompt: `${context ? `[Context]: ${String(context).slice(0, 600)}\n` : ''}${prompt}`,
        systemInstruction,
        history: Array.isArray(history) ? history : undefined,
        maxOutputTokens: 1600,
        idempotencyKey: getIdempotencyKey(req),
        isFaq: !context && !Array.isArray(history),
        semanticQueryText: String(prompt),
        cacheScope: {
          subject: String(subject),
          difficulty: diffTier,
          mode: String(mode),
          isPrivate: Boolean(context),
        },
      });
      recordAiUsage(userId);
      res.json({
        reply: result.text,
        difficulty: diffTier,
        modelUsed: result.modelUsed,
        cacheHit: result.cacheHit,
        cacheLayer: result.cacheLayer,
        creditsCharged: result.creditsCharged,
        creditsRemaining: result.creditsRemaining,
      });
      return;
    } catch (err: any) {
      if (handlePolicyError(err, res)) return;
      if (!(err instanceof AiUnavailableError)) {
        console.warn('Gemini chat fallback:', err?.message || err);
      }
    }

    let fallbackReply = '';
    if (mode === 'socratic_hint') {
      fallbackReply = `### Socratic Diagnostic Guidance\n\nLet's analyze your investigation into: **"${prompt.slice(0, 80)}"**\n\n1. **Fundamental Invariant**: What underlying conservation law or algebraic state balance applies here?\n2. **Boundary & Asymptotic Behavior**: What happens when the primary variable approaches $0$ or $\\infty$?\n3. **Guiding Question**: If you set the first derivative or rate of change to equilibrium ($\\Delta = 0$), what relationship does your unknown term satisfy?`;
    } else if (mode === 'conceptual_explainer') {
      fallbackReply = `### First-Principles Intuitive Breakdown\n\nTo understand **"${prompt.slice(0, 70)}"**:\n\n* **Ground-Truth Foundation**: Physical and mathematical laws emerge from conservation rules, symmetrical invariance, and minimal energy states.\n* **Mental Model**: Visualize the system evolving along the direction of steepest gradient descent toward its local equilibrium well.\n* **Core Takeaway**: Rather than memorizing formulas, identify the invariant quantity that remains constant throughout the transformation.`;
    } else {
      fallbackReply = `### Step-by-Step Analytical Derivation\n\n1. **Step 1 — State & Domain Definition**: Define the objective function $f(\\mathbf{x})$ over its admissible convex domain $\\Omega$.\n2. **Step 2 — Differential Operator**: Compute the total gradient vector $\\nabla f(\\mathbf{x})$.\n3. **Step 3 — Stationarity Condition**: Enforce the first-order necessary condition $\\nabla f(\\mathbf{x}^*) = \\mathbf{0}$ to isolate critical points.\n4. **Step 4 — Curvature & Stability Test**: Compute the Hessian matrix $\\mathbf{H}(\\mathbf{x}^*)$ and verify $\\mathbf{H} \\succ 0$ (all eigenvalues $\\lambda_i > 0$) for strict local minimality.`;
    }

    res.json({
      reply: `**AI is unavailable.** The following is generic guidance, not an AI-generated or verified answer.\n\n${fallbackReply}`,
      fallback: true,
      difficulty: diffTier,
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(500).json({ error: err.message || 'AI request failed.' });
  }
});

// POST /api/ai/generate-resource
router.post('/generate-resource', (_req: Request, res: Response) => {
  res.status(503).json({
    error: 'This legacy generator is unavailable. Use Creator Studio to generate a resource.',
    code: 'GENERATOR_UNAVAILABLE',
  });
});

// POST /api/ai/voice-exam-eval
// 100% zero-API-cost deterministic oral examination rubric scoring
router.post('/voice-exam-eval', (req: Request, res: Response) => {
  try {
    const { rubric = '', thesis = '', derivation = '', constraints = '', transcript = '' } = req.body || {};

    const cleanTranscript = String(transcript || '').trim();
    const cleanThesis = String(thesis || '').trim() || cleanTranscript;
    const cleanDerivation = String(derivation || '').trim() || cleanTranscript;
    const cleanConstraints = String(constraints || '').trim() || cleanTranscript;

    if (!cleanThesis && !cleanDerivation && !cleanTranscript) {
      res.status(400).json({ error: 'Please speak or provide an oral response before grading.' });
      return;
    }

    assertStudyQueryAllowed([String(rubric || ''), cleanThesis, cleanDerivation, cleanConstraints, cleanTranscript]);

    const combinedText = `${cleanThesis} ${cleanDerivation} ${cleanConstraints} ${cleanTranscript}`.toLowerCase();
    const rubricWords = String(rubric || '')
      .toLowerCase()
      .split(/[\s,.;:()/]+/)
      .filter((w: string) => w.length > 3);

    const uniqueRubricWords: string[] = Array.from(new Set(rubricWords));
    const matchedWords = uniqueRubricWords.filter((w: string) => combinedText.includes(w));
    const missingWords = uniqueRubricWords.filter((w: string) => !combinedText.includes(w));
    const coverage = uniqueRubricWords.length > 0 ? matchedWords.length / uniqueRubricWords.length : 0.5;

    const thesisScore = Math.min(30, Math.round((Math.min(cleanThesis.length, 140) / 140) * 14 + coverage * 16));
    const derivationScore = Math.min(45, Math.round((Math.min(cleanDerivation.length, 240) / 240) * 20 + coverage * 25));
    const boundaryScore = Math.min(25, Math.round((Math.min(cleanConstraints.length, 120) / 120) * 12 + coverage * 13));
    const score = Math.max(25, Math.min(100, thesisScore + derivationScore + boundaryScore));

    res.json({
      score,
      strength:
        matchedWords.length > 0
          ? `Covered core rubric concepts: ${matchedWords.slice(0, 4).join(', ')}.`
          : 'Structured spoken response recorded cleanly.',
      missing:
        missingWords.length > 0
          ? `Next step: explicitly include ${missingWords.slice(0, 3).join(', ')} from "${rubric}".`
          : 'Strong rubric alignment across definition, mechanism, and boundary conditions.',
      verdict: score >= 70 ? 'PASS' : 'REVISE',
      mode: 'deterministic_offline',
      apiCostTokens: 0,
      rubricBreakdown: { thesisScore, derivationScore, boundaryScore },
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(500).json({ error: err.message || 'Evaluation failed.' });
  }
});

// POST /api/ai/generate-content
router.post('/generate-content', async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { topic, prompt: bodyPrompt, message: bodyMessage, subject = 'STEM', difficulty } = req.body || {};
    const effectiveTopic = topic || bodyPrompt || bodyMessage;
    const diffTier = normalizeDifficulty(difficulty);
    assertStudyQueryAllowed([String(effectiveTopic || '')]);
    assertStudyQueryAllowed([String(subject || '')]);

    try {
      const prompt = `Write crisp study notes on "${topic || 'Core STEM Concept'}" (${subject}). Include definitions, core equations/invariants, and 3 takeaway checks.`;
      const result = await AiGateway.generateText({
        userId,
        feature: 'ai_notes_maker',
        prompt,
        systemInstruction: `Curriculum author. ${compactDifficultyDirective(diffTier)} Concise Markdown.`,
        maxOutputTokens: 1800,
        idempotencyKey: getIdempotencyKey(req),
        isFaq: true,
        semanticQueryText: String(topic || 'Core STEM Concept'),
        cacheScope: {
          subject: String(subject),
          topic: String(topic || 'Core STEM Concept'),
          difficulty: diffTier,
          mode: 'study_notes',
          isPrivate: false,
        },
      });
      res.json({
        success: true,
        topic,
        difficulty: diffTier,
        content: result.text,
        modelUsed: result.modelUsed,
        cacheHit: result.cacheHit,
        cacheLayer: result.cacheLayer,
        creditsCharged: result.creditsCharged,
        creditsRemaining: result.creditsRemaining,
        generatedAt: new Date().toISOString(),
      });
      return;
    } catch (err: any) {
      if (handlePolicyError(err, res)) return;
    }

    res.json({
      success: true,
      topic: topic || 'Core Principle',
      difficulty: diffTier,
      fallback: true,
      content: `**AI is unavailable.** The following is generic guidance, not a verified topic summary.\n\n### Study Guidance: ${topic || 'Key Concept'}\n\n* **Core Idea**: Understanding ${subject} requires identifying core invariants and boundary conditions.\n* **Key Takeaway**: Apply active recall and spaced practice to lock in retention.`,
      generatedAt: new Date().toISOString(),
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(500).json({ error: err.message || 'Content generation failed.' });
  }
});

// POST /api/ai/copilot/chat
router.post('/copilot/chat', chatValidation, handleValidation, async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const prompt = req.body.prompt || req.body.message;
    const { mode = 'socratic_hint', context, difficulty, subject = 'general' } = req.body;
    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    assertStudyQueryAllowed([String(prompt), context ? String(context) : '']);
    assertStudyQueryAllowed([String(subject)]);
    const diffTier = normalizeDifficulty(difficulty);
    try {
      const result = await AiGateway.generateText({
        userId,
        feature: 'ai_doubt_solver',
        prompt: `${context ? `[Context]: ${String(context).slice(0, 600)}\n` : ''}${prompt}`,
        systemInstruction: `Learn.co Socratic Copilot. ${compactDifficultyDirective(diffTier)} Guide with targeted diagnostic hints before giving the solution.`,
        maxOutputTokens: 1600,
        idempotencyKey: getIdempotencyKey(req),
        isFaq: !context,
        semanticQueryText: String(prompt),
        cacheScope: {
          subject: String(subject),
          difficulty: diffTier,
          mode: String(mode),
          isPrivate: Boolean(context),
        },
      });
      res.json({
        reply: result.text,
        mode,
        context,
        difficulty: diffTier,
        modelUsed: result.modelUsed,
        cacheHit: result.cacheHit,
        creditsCharged: result.creditsCharged,
        creditsRemaining: result.creditsRemaining,
      });
      return;
    } catch (err: any) {
      if (handlePolicyError(err, res)) return;
    }

    res.json({
      fallback: true,
      reply: `**AI is unavailable.** The following is generic guidance, not an AI-generated or verified answer.\n\n### Socratic Diagnostic Hint\n\nRegarding: "${prompt.slice(0, 100)}"\n\n1. What is the fundamental conservation law or invariant at play?\n2. What does setting the rate of change to zero ($\\Delta = 0$) yield?`,
      mode,
      context,
      difficulty: diffTier,
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(500).json({ error: err.message || 'Copilot chat failed.' });
  }
});

// POST /api/ai/quiz/generate
// Prioritizes Reusable Question Bank -> Response Cache -> Batch AI Generation
router.post('/quiz/generate', async (req: Request, res: Response) => {
  const started = Date.now();
  try {
    const {
      subject = 'Math',
      chapter = '',
      topic = 'Calculus',
      difficulty = 'intermediate',
      count = 4,
      questionType = 'multiple_choice',
    } = req.body || {};
    assertStudyQueryAllowed([String(chapter || ''), String(topic)]);
    assertStudyQueryAllowed([String(subject)]);
    const diffTier = normalizeDifficulty(difficulty);
    const qType = normalizeQuestionType(questionType);
    const safeCount = Math.min(10, Math.max(1, Number(count) || 4));
    const userId = getAuthenticatedUserId(req);

    // 1. Check Reusable Question Bank BEFORE calling AI
    const bankMatch = ReusableQuestionBank.findReusableQuestions({
      subject: String(subject),
      chapter: String(chapter || ''),
      topic: String(topic),
      difficulty: diffTier,
      questionType: qType,
      count: safeCount,
    });

    if (bankMatch.questions.length >= safeCount) {
      const outcome = await AiCostControlService.recordUsageOutcome({
        userId,
        feature: 'ai_quiz_generate',
        model: 'question_bank',
        tier: 'lite',
        inputTokens: 280,
        outputTokens: safeCount * 145,
        tokensSaved: 280 + safeCount * 145,
        cacheHit: true,
        cacheLayer: 'question_bank',
        bankReused: true,
        latencyMs: Date.now() - started,
        success: true,
      });
      recordAiUsage(userId);
      res.json({
        success: true,
        subject,
        chapter,
        topic,
        difficulty: diffTier,
        questionType: qType,
        bankReused: true,
        bankSource: bankMatch.source,
        cacheHit: true,
        creditsCharged: 0,
        creditsRemaining: outcome.creditsRemaining,
        questions: bankMatch.questions.slice(0, safeCount).map((q) => ({
          id: q.id,
          questionType: q.questionType,
          questionText: q.questionText,
          options: q.options,
          correctAnswer: q.correctAnswer,
          ...(q.matchPairs ? { matchPairs: q.matchPairs } : {}),
          explanation: q.explanation,
        })),
      });
      return;
    }

    // 2. Otherwise generate in a reusable batch (up to 10 questions) via unified AiGateway + cache
    const batchTarget = Math.min(10, Math.max(safeCount, 6));
    const chapterInfo = chapter ? ` (Chapter: "${chapter}")` : '';
    const typeSpec =
      qType === 'true_false'
        ? 'true_false questions (options strictly ["True","False"], correctAnswer "True" or "False")'
        : qType === 'fill_in_blank'
        ? 'fill_in_blank questions (questionText includes "____", options: 4 candidate choices, correctAnswer matches exact blank term)'
        : qType === 'match'
        ? 'match questions (include options: 4 concise A->B pairings and matchPairs:[{left,right}], correctAnswer summarizes correct pairings)'
        : qType === 'mixed'
        ? 'mixed questions alternating multiple_choice, true_false, and fill_in_blank (always populate options and questionType)'
        : 'multiple_choice questions with 4 distinct options';

    const prompt = `Generate ${batchTarget} ${typeSpec} on "${topic}"${chapterInfo} in ${subject}.
Return STRICT JSON array of objects with keys: id, questionType, questionText, options (array of strings), correctAnswer (exact matching string), explanation (1-2 sentences).`;

    try {
      const result = await AiGateway.generateText({
        userId,
        feature: 'ai_quiz_generate',
        prompt,
        systemInstruction: `Assessment author. ${compactDifficultyDirective(diffTier)} Output STRICT valid JSON array only.`,
        responseMimeType: 'application/json',
        thinkingLevel: ThinkingLevel?.LOW ?? 'LOW',
        maxOutputTokens: 2800,
        idempotencyKey: getIdempotencyKey(req),
        semanticQueryText: `${subject} ${chapter} ${topic} ${qType}`,
        cacheScope: {
          subject: String(subject),
          chapter: String(chapter || ''),
          topic: String(topic),
          difficulty: diffTier,
          questionType: qType,
          mode: 'quiz_batch',
          outputFormat: 'json',
          count: safeCount,
          isPrivate: false,
        },
      });

      const jsonMatch = result.text.match(/\[\s*\{[\s\S]*\}\s*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const normalizedAll = (Array.isArray(parsed) ? parsed : []).map((q: any, i: number) => ({
          id: String(q.id || `ai-q-${Date.now()}-${i}`),
          questionType: String(q.questionType || (qType === 'mixed' ? 'multiple_choice' : qType)),
          questionText: String(q.questionText || ''),
          options: Array.isArray(q.options) ? q.options.map(String) : q.questionType === 'true_false' ? ['True', 'False'] : [],
          correctAnswer: String(q.correctAnswer || ''),
          ...(Array.isArray(q.matchPairs) ? { matchPairs: q.matchPairs } : {}),
          explanation: String(q.explanation || ''),
        }));

        if (normalizedAll.length > 0) {
          const savedBatch = ReusableQuestionBank.storeGeneratedBatch({
            subject: String(subject),
            chapter: String(chapter || '') || undefined,
            topic: String(topic),
            difficulty: diffTier,
            questionType: qType === 'mixed' ? 'multiple_choice' : qType,
            questions: normalizedAll,
          });
          recordAiUsage(userId);
          res.json({
            success: true,
            subject,
            chapter,
            topic,
            difficulty: diffTier,
            questionType: qType,
            bankReused: false,
            batchStoredCount: savedBatch.length,
            modelUsed: result.modelUsed,
            cacheHit: result.cacheHit,
            cacheLayer: result.cacheLayer,
            creditsCharged: result.creditsCharged,
            creditsRemaining: result.creditsRemaining,
            questions: normalizedAll.slice(0, safeCount),
          });
          return;
        }
      }

      res.status(503).json({
        error: 'AI quiz generation returned an unreadable response. Please retry.',
        code: 'AI_PARSE_ERROR',
      });
      return;
    } catch (err: any) {
      if (handlePolicyError(err, res)) return;
      if (!(err instanceof AiUnavailableError)) {
        console.warn('Gemini quiz/generate error:', err?.message || err);
      }
      res.status(503).json({
        error: err?.message || 'AI quiz generation is temporarily unavailable. Please try again later.',
        code: err?.code || 'AI_UNAVAILABLE',
      });
      return;
    }
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(500).json({ error: err.message || 'Quiz generation failed.' });
  }
});

function buildFeatureFeatureKey(key: AiFeatureKey): AiFeatureKey {
  return key;
}

// POST /api/ai/teacher — Interactive AI Teacher explanation tailored by difficulty
router.post('/teacher', async (req: Request, res: Response) => {
  try {
    const topic = sanitizeInput(String(req.body?.topic || '')).trim();
    const subject = sanitizeInput(String(req.body?.subject || 'STEM')).trim();
    const goal = sanitizeInput(String(req.body?.goal || '')).trim();
    const diffTier = normalizeDifficulty(req.body?.difficulty);

    if (!topic) {
      res.status(400).json({ error: 'Please provide a concept or topic to teach.' });
      return;
    }
    assertStudyQueryAllowed([topic, goal]);
    assertStudyQueryAllowed([subject]);

    const userId = getAuthenticatedUserId(req);
    const prompt = `Teach "${topic}" in "${subject}". ${goal ? `Goal: "${goal}".` : ''}
Return STRICT JSON: {"title":"...","overview":"2 sentences","simpleExplanation":"...","keyTakeaways":["..."],"workedExample":{"problem":"...","solution":"..."},"quickCheck":{"question":"...","answer":"..."}}`;

    const result = await AiGateway.generateText({
      userId,
      feature: buildFeatureFeatureKey('ai_teacher'),
      prompt,
      systemInstruction: `Personal STEM teacher. ${compactDifficultyDirective(diffTier)} Output STRICT valid JSON only.`,
      responseMimeType: 'application/json',
      thinkingLevel: ThinkingLevel?.LOW ?? 'LOW',
      maxOutputTokens: 2400,
      idempotencyKey: getIdempotencyKey(req),
      isFaq: !goal,
      semanticQueryText: `${subject} ${topic}`,
      cacheScope: {
        subject,
        topic,
        difficulty: diffTier,
        mode: goal ? 'custom_goal' : 'standard_lesson',
        outputFormat: 'json',
        isPrivate: false,
      },
    });

    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(503).json({ error: 'AI Teacher returned an unreadable response. Please retry.', code: 'AI_PARSE_ERROR' });
      return;
    }

    const rawLesson = JSON.parse(jsonMatch[0]);
    const lesson = {
      title: String(rawLesson?.title || topic),
      overview: String(rawLesson?.overview || ''),
      simpleExplanation: String(rawLesson?.simpleExplanation || ''),
      keyTakeaways: Array.isArray(rawLesson?.keyTakeaways)
        ? rawLesson.keyTakeaways.map(String).filter(Boolean)
        : [],
      workedExample: {
        problem: String(rawLesson?.workedExample?.problem || ''),
        solution: String(rawLesson?.workedExample?.solution || ''),
      },
      quickCheck: {
        question: String(rawLesson?.quickCheck?.question || ''),
        answer: String(rawLesson?.quickCheck?.answer || ''),
      },
    };
    assertStudyPayloadAllowed(lesson);
    recordAiUsage(userId);
    res.json({
      success: true,
      difficulty: diffTier,
      subject,
      topic,
      lesson,
      modelUsed: result.modelUsed,
      cacheHit: result.cacheHit,
      cacheLayer: result.cacheLayer,
      creditsCharged: result.creditsCharged,
      creditsRemaining: result.creditsRemaining,
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(503).json({
      error: err.message || 'AI Teacher temporarily unavailable.',
      code: err?.code || 'AI_UNAVAILABLE',
    });
  }
});

// POST /api/ai/notes-maker — Convert lesson or study material into structured saved-ready notes
router.post('/notes-maker', async (req: Request, res: Response) => {
  try {
    const titleInput = sanitizeInput(String(req.body?.title || '')).trim();
    const subject = sanitizeInput(String(req.body?.subject || 'STEM')).trim();
    const material = String(req.body?.material || req.body?.topic || '').trim();
    const diffTier = normalizeDifficulty(req.body?.difficulty);

    if (!material) {
      res.status(400).json({ error: 'Provide a topic or study material to convert into organized notes.' });
      return;
    }
    if (material.length > 15000) {
      res.status(400).json({ error: 'Study material exceeds the 15,000 character limit.' });
      return;
    }
    assertStudyQueryAllowed([titleInput, material], { allowLongAcademicDoc: true });
    assertStudyQueryAllowed([subject]);

    const userId = getAuthenticatedUserId(req);
    const prompt = `Convert into exam-ready notes (${subject}). Title: ${titleInput || 'Auto'}.
Material:
"""
${material}
"""
Return STRICT JSON: {"title":"...","summary":"2 sentences","keyTerms":["..."],"markdownNotes":"Markdown with ### headings, bullets, formulas, common mistakes"}`;

    const result = await AiGateway.generateText({
      userId,
      feature: 'ai_notes_maker',
      prompt,
      systemInstruction: `Notes Maker. ${compactDifficultyDirective(diffTier)} Output STRICT valid JSON only.`,
      responseMimeType: 'application/json',
      thinkingLevel: ThinkingLevel?.LOW ?? 'LOW',
      maxOutputTokens: 2800,
      idempotencyKey: getIdempotencyKey(req),
      semanticQueryText: `${titleInput} ${material.slice(0, 300)}`,
      cacheScope: {
        subject,
        topic: titleInput || undefined,
        difficulty: diffTier,
        mode: 'notes_json',
        outputFormat: 'json',
        isPrivate: material.length > 180,
      },
    });

    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(503).json({ error: 'AI Notes Maker response could not be parsed. Please retry.', code: 'AI_PARSE_ERROR' });
      return;
    }

    const rawNote = JSON.parse(jsonMatch[0]);
    const note = {
      title: String(rawNote?.title || titleInput || `${subject} Study Notes`),
      summary: String(rawNote?.summary || ''),
      keyTerms: Array.isArray(rawNote?.keyTerms) ? rawNote.keyTerms.map(String).filter(Boolean) : [],
      markdownNotes: String(rawNote?.markdownNotes || ''),
    };
    assertStudyPayloadAllowed(note);
    recordAiUsage(userId);
    res.json({
      success: true,
      difficulty: diffTier,
      subject,
      note,
      modelUsed: result.modelUsed,
      cacheHit: result.cacheHit,
      cacheLayer: result.cacheLayer,
      creditsCharged: result.creditsCharged,
      creditsRemaining: result.creditsRemaining,
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(503).json({
      error: err.message || 'AI Notes Maker temporarily unavailable.',
      code: err?.code || 'AI_UNAVAILABLE',
    });
  }
});

// POST /api/ai/revision-assistant — Real weak-topic-aware revision plan + cheat sheet
router.post('/revision-assistant', async (req: Request, res: Response) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const { focusSubject = 'all', examTarget = '', daysAvailable = 7, difficulty, weakTopics = [] } = req.body || {};
    const diffTier = normalizeDifficulty(difficulty);
    const safeDays = Math.min(30, Math.max(1, Number(daysAvailable) || 7));

    const weakList = Array.isArray(weakTopics) ? weakTopics.slice(0, 8).map(String) : [];
    assertStudyQueryAllowed([String(examTarget), ...weakList]);
    assertStudyQueryAllowed([String(focusSubject)]);
    const prompt = `Create a ${safeDays}-day revision plan + cheat sheet.
Subject: ${focusSubject} | Exam: ${examTarget || 'General mastery'} | Weak Topics: ${weakList.join(', ') || 'Cumulative review'}
Return STRICT JSON: {"headline":"...","priorityTopics":["..."],"dailySchedule":[{"day":"Day 1","focus":"...","tasks":["..."],"minutes":30}],"cheatSheetMarkdown":"High-yield formulas and memory hooks"}`;

    const result = await AiGateway.generateText({
      userId,
      feature: 'ai_revision_assistant',
      prompt,
      systemInstruction: `Spaced-repetition revision coach. ${compactDifficultyDirective(diffTier)} Output STRICT JSON only.`,
      responseMimeType: 'application/json',
      thinkingLevel: ThinkingLevel?.LOW ?? 'LOW',
      maxOutputTokens: 2800,
      idempotencyKey: getIdempotencyKey(req),
      cacheScope: {
        subject: String(focusSubject),
        topic: weakList.join('|'),
        difficulty: diffTier,
        mode: `${safeDays}d_${examTarget}`,
        outputFormat: 'json',
        isPrivate: true,
      },
    });

    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(503).json({ error: 'AI Revision Assistant response could not be parsed.', code: 'AI_PARSE_ERROR' });
      return;
    }

    const rawPlan = JSON.parse(jsonMatch[0]);
    const plan = {
      headline: String(rawPlan?.headline || `${safeDays}-Day Revision Plan`),
      priorityTopics: Array.isArray(rawPlan?.priorityTopics)
        ? rawPlan.priorityTopics.map(String).filter(Boolean)
        : weakList,
      dailySchedule: Array.isArray(rawPlan?.dailySchedule)
        ? rawPlan.dailySchedule.map((d: any, idx: number) => ({
            day: String(d?.day || `Day ${idx + 1}`),
            focus: String(d?.focus || 'Focused Review'),
            tasks: Array.isArray(d?.tasks) ? d.tasks.map(String).filter(Boolean) : [],
            minutes: Math.max(10, Math.min(240, Number(d?.minutes) || 35)),
          }))
        : [],
      cheatSheetMarkdown: String(rawPlan?.cheatSheetMarkdown || ''),
    };
    assertStudyPayloadAllowed(plan);
    recordAiUsage(userId);
    res.json({
      success: true,
      difficulty: diffTier,
      daysAvailable: safeDays,
      plan,
      modelUsed: result.modelUsed,
      cacheHit: result.cacheHit,
      creditsCharged: result.creditsCharged,
      creditsRemaining: result.creditsRemaining,
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(503).json({
      error: err.message || 'AI Revision Assistant temporarily unavailable.',
      code: err?.code || 'AI_UNAVAILABLE',
    });
  }
});

// POST /api/ai/evaluate-test — AI Test Evaluator with rubric grading & constructive feedback
router.post('/evaluate-test', async (req: Request, res: Response) => {
  try {
    const questionPrompt = String(req.body?.questionPrompt || '').trim();
    const studentAnswer = String(req.body?.studentAnswer || '').trim();
    const rubric = String(req.body?.rubric || '').trim();
    const subject = sanitizeInput(String(req.body?.subject || 'STEM')).trim();
    const diffTier = normalizeDifficulty(req.body?.difficulty);

    if (!questionPrompt || !studentAnswer) {
      res.status(400).json({ error: 'Both question prompt and student answer are required for evaluation.' });
      return;
    }
    if (studentAnswer.length > 10000) {
      res.status(400).json({ error: 'Student answer exceeds the 10,000 character limit.' });
      return;
    }
    assertStudyQueryAllowed([questionPrompt, studentAnswer, rubric]);
    assertStudyQueryAllowed([subject]);

    const userId = getAuthenticatedUserId(req);
    const prompt = `Grade honestly (${subject}).
Question:\n"""\n${questionPrompt}\n"""
${rubric ? `Rubric:\n"""\n${rubric}\n"""\n` : ''}Answer:\n"""\n${studentAnswer}\n"""
Return STRICT JSON: {"score":82,"gradeBand":"Strong","strengths":["..."],"gaps":["..."],"constructiveFeedback":"2-3 sentences","modelSolution":"..."}`;

    const result = await AiGateway.generateText({
      userId,
      feature: 'ai_test_evaluator',
      prompt,
      systemInstruction: `Objective academic test evaluator. Grade strictly without inflating scores. ${compactDifficultyDirective(diffTier)} STRICT JSON only.`,
      responseMimeType: 'application/json',
      thinkingLevel: ThinkingLevel?.LOW ?? 'LOW',
      maxOutputTokens: 2200,
      idempotencyKey: getIdempotencyKey(req),
      cacheScope: {
        subject,
        difficulty: diffTier,
        mode: 'evaluator',
        outputFormat: 'json',
        isPrivate: true,
      },
    });

    const jsonMatch = result.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(503).json({ error: 'AI Test Evaluator response could not be parsed.', code: 'AI_PARSE_ERROR' });
      return;
    }

    const rawEval = JSON.parse(jsonMatch[0]);
    assertStudyPayloadAllowed(rawEval);
    const numericScore = Math.max(0, Math.min(100, Math.round(Number(rawEval.score) || 0)));
    recordAiUsage(userId);
    res.json({
      success: true,
      difficulty: diffTier,
      modelUsed: result.modelUsed,
      cacheHit: result.cacheHit,
      creditsCharged: result.creditsCharged,
      creditsRemaining: result.creditsRemaining,
      evaluation: {
        score: numericScore,
        gradeBand: String(
          rawEval.gradeBand ||
            (numericScore >= 85
              ? 'Exemplary'
              : numericScore >= 70
              ? 'Strong'
              : numericScore >= 50
              ? 'Developing'
              : 'Needs Review')
        ),
        strengths: Array.isArray(rawEval.strengths) ? rawEval.strengths.map(String) : [],
        gaps: Array.isArray(rawEval.gaps) ? rawEval.gaps.map(String) : [],
        constructiveFeedback: String(rawEval.constructiveFeedback || ''),
        modelSolution: String(rawEval.modelSolution || ''),
      },
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(503).json({
      error: err.message || 'AI Test Evaluator temporarily unavailable.',
      code: err?.code || 'AI_UNAVAILABLE',
    });
  }
});

// POST /api/ai/recommendations (0-token deterministic)
router.post('/recommendations', async (req: Request, res: Response) => {
  try {
    const { currentSubject = 'math', weaknesses = [] } = req.body;
    assertStudyQueryAllowed(Array.isArray(weaknesses) ? weaknesses.map(String) : []);
    assertStudyQueryAllowed([String(currentSubject || '')]);
    res.json({
      success: true,
      recommendations: [
        {
          type: 'review_concept',
          title: `Review Core Fundamentals in ${currentSubject}`,
          reason:
            weaknesses.length > 0
              ? `Identified lower accuracy in: ${weaknesses.slice(0, 2).join(', ')}.`
              : 'Reinforces baseline conceptual strength before advancing to higher difficulty.',
          priority: 'high',
        },
        {
          type: 'practice_drill',
          title: 'Complete 5-Question Daily Sprint',
          reason: 'Consolidates memory retrieval speed under time constraints.',
          priority: 'medium',
        },
      ],
    });
  } catch (err: any) {
    if (handlePolicyError(err, res)) return;
    res.status(500).json({ error: err.message || 'Recommendation engine failed.' });
  }
});

export default router;
