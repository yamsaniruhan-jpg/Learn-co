import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/authMiddleware';
import { Database } from '../db';
import { updateAiCostConfig } from '../services/aiCostConfig';
import { AiCostControlService } from '../services/aiCostControlService';
import { CopilotCacheEngine } from '../services/copilotCacheEngine';
import { AiResponseCache } from '../services/aiResponseCache';
import { ReusableQuestionBank } from '../services/reusableQuestionBank';
import { AiGateway } from '../services/aiGateway';
import { AiStudyPolicyError, assertStudyPayloadAllowed, assertStudyQueryAllowed } from '../services/studyGuardrail';
import { QuestionBankItem } from '../../src/types/curriculum';
import { randomUUID } from 'node:crypto';

const router = Router();

// Strictly admin-only governance routes
router.use(requireAuth, requireRole('admin'));

// GET /api/admin/ai/costs?days=30
router.get('/costs', (req: AuthenticatedRequest, res: Response) => {
  try {
    const rawDays = Number(req.query.days);
    const days = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 365 ? Math.round(rawDays) : 30;
    const dashboard = AiCostControlService.getAdminCostDashboard(days);
    res.json({ success: true, dashboard });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load AI cost dashboard.' });
  }
});

// PUT /api/admin/ai/config
router.put('/config', (req: AuthenticatedRequest, res: Response) => {
  try {
    const patch = req.body && typeof req.body === 'object' ? req.body : {};
    const updated = updateAiCostConfig(patch);

    Database.addAuditLog({
      category: 'SYSTEM',
      action: 'ADMIN_AI_CONFIG_UPDATED',
      userId: req.userId,
      status: 'INFO',
      details: 'Updated AI cost routing, budgets, limits, and alert thresholds.',
      metadata: {
        models: updated.models,
        limits: updated.limits,
        alerts: updated.alerts,
      },
    });

    res.json({ success: true, config: updated });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Invalid AI configuration.' });
  }
});

// POST /api/admin/ai/credits/adjust
router.post('/credits/adjust', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { targetUserId, amount, reason, idempotencyKey } = req.body || {};
    if (typeof targetUserId !== 'string' || !targetUserId.trim()) {
      res.status(400).json({ success: false, error: 'targetUserId is required.' });
      return;
    }
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount === 0) {
      res.status(400).json({ success: false, error: 'A non-zero numeric amount is required.' });
      return;
    }
    const cleanReason = String(reason || '').trim().slice(0, 160) || 'Admin manual credit adjustment';

    const result = await AiCostControlService.adminAdjustCredits({
      targetUserId: targetUserId.trim(),
      amount: Math.round(numericAmount),
      reason: cleanReason,
      adminUserId: req.userId!,
      idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey : req.get('x-idempotency-key'),
    });

    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to adjust user credits.' });
  }
});

// POST /api/admin/ai/cache/clear
router.post('/cache/clear', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const persistentCleared = await AiResponseCache.clearAll();
    const copilotCleared = CopilotCacheEngine.clear();
    Database.addAuditLog({
      category: 'SYSTEM',
      action: 'ADMIN_AI_CACHE_CLEARED',
      userId: req.userId,
      status: 'WARNING',
      details: `Cleared ${persistentCleared} persistent cache entries and ${copilotCleared} Copilot cache entries.`,
    });
    res.json({
      success: true,
      clearedPersistent: persistentCleared,
      clearedCopilot: copilotCleared,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to clear AI caches.' });
  }
});

// POST /api/admin/ai/question-bank/batch
router.post('/question-bank/batch', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      subject = 'cs',
      chapter = '',
      topic,
      difficulty = 'medium',
      questionType = 'multiple_choice',
      count = 5,
      questions: prebuiltQuestions,
    } = req.body || {};

    if (Array.isArray(prebuiltQuestions) && prebuiltQuestions.length > 0) {
      const normalized = prebuiltQuestions
        .filter((q: any) => q && typeof q.questionText === 'string' && typeof q.correctAnswer === 'string')
        .slice(0, 25)
        .map((q: any) => ({
          id: q.id || `qb-admin-${randomUUID().slice(0, 8)}`,
          subjectId: (q.subjectId || subject) as any,
          examTracks: ['all'],
          chapterId: String(chapter || `${q.subjectId || subject}-core`),
          topicId: String(q.topicId || topic || chapter || 'General'),
          conceptId: `concept-${String(q.topicId || topic || 'general').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          difficulty: (['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : difficulty) as any,
          verificationStatus: 'verified' as const,
          questionType: q.questionType || questionType,
          questionText: String(q.questionText),
          options: Array.isArray(q.options) ? q.options.map(String) : undefined,
          matchPairs: Array.isArray(q.matchPairs) ? q.matchPairs : undefined,
          correctAnswer: String(q.correctAnswer),
          explanation: String(q.explanation || ''),
          stepByStepSolution: Array.isArray(q.stepByStepSolution) ? q.stepByStepSolution.map(String) : [],
          hints: Array.isArray(q.hints) ? q.hints.map(String) : [],
          tags: [String(q.subjectId || subject), String(q.topicId || topic || 'batch')],
          source: 'Admin Question Bank Import',
          version: 1,
        })) as QuestionBankItem[];

      const stored = ReusableQuestionBank.storeGeneratedBatch({
        subject: String(subject),
        chapter: String(chapter || ''),
        topic: String(topic || chapter || 'General'),
        difficulty: String(difficulty),
        questionType: String(questionType),
        questions: normalized,
        createdByUserId: req.userId,
      });

      res.status(201).json({
        success: true,
        storedCount: stored.length,
        bankStats: ReusableQuestionBank.getStats(),
      });
      return;
    }

    const cleanTopic = String(topic || '').trim();
    if (!cleanTopic) {
      res.status(400).json({ success: false, error: 'topic (or prebuilt questions array) is required.' });
      return;
    }
    assertStudyQueryAllowed([String(chapter || ''), cleanTopic]);
    assertStudyQueryAllowed([String(subject)]);

    const num = Math.max(1, Math.min(15, Number(count) || 5));
    const aiRes = await AiGateway.generateText({
      userId: req.userId!,
      feature: 'question_bank_batch',
      prompt: `Generate ${num} reusable ${questionType} questions for Subject: ${subject}${chapter ? `, Chapter: ${chapter}` : ''}, Topic: ${cleanTopic}, Difficulty: ${difficulty}.
Return ONLY JSON: { "questions": [{ "id": string, "questionText": string, "options": [string], "correctAnswer": string, "explanation": string }] }.`,
      systemInstruction: 'STEM question bank author. Output STRICT valid JSON only.',
      responseMimeType: 'application/json',
      bypassCredits: true,
      bypassCache: true,
    });

    const parsed = JSON.parse(String(aiRes.text || '{}').replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim() || '{}');
    assertStudyPayloadAllowed(parsed);
    const generated = Array.isArray(parsed.questions) ? parsed.questions : [];
    const normalized = generated
      .filter((q: any) => q && typeof q.questionText === 'string' && typeof q.correctAnswer === 'string')
      .map((q: any, idx: number) => ({
        id: q.id || `qb-batch-${randomUUID().slice(0, 8)}-${idx}`,
        subjectId: subject as any,
        examTracks: ['all'],
        chapterId: String(chapter || `${subject}-core`),
        topicId: cleanTopic,
        conceptId: `concept-${cleanTopic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        difficulty: (['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium') as any,
        verificationStatus: 'ai_synthesized' as const,
        questionType,
        questionText: String(q.questionText),
        options: Array.isArray(q.options) ? q.options.map(String) : [],
        correctAnswer: String(q.correctAnswer),
        explanation: String(q.explanation || ''),
        stepByStepSolution: [],
        hints: [],
        tags: [String(subject), cleanTopic, String(questionType)],
        source: 'Admin Batch Generator',
        version: 1,
      })) as QuestionBankItem[];

    const stored = ReusableQuestionBank.storeGeneratedBatch({
      subject: String(subject),
      chapter: String(chapter || ''),
      topic: cleanTopic,
      difficulty: String(difficulty),
      questionType: String(questionType),
      questions: normalized,
      createdByUserId: req.userId,
    });

    res.status(201).json({
      success: true,
      storedCount: stored.length,
      modelUsed: aiRes.modelUsed,
      bankStats: ReusableQuestionBank.getStats(),
    });
  } catch (err: any) {
    const status = err instanceof AiStudyPolicyError || err?.statusCode === 403 ? 403 : err?.statusCode === 503 ? 503 : 400;
    res.status(status).json({
      success: false,
      error: err?.message || 'Failed to populate question bank batch.',
      ...(err?.code ? { code: err.code } : {}),
    });
  }
});

export default router;
