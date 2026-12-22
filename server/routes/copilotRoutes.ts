import { Router, Response } from 'express';
import { Database } from '../db';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';
import { CopilotGateway, sanitizeImageAttachment } from '../services/copilotGateway';
import { CopilotToolRegistry } from '../services/copilotTools';
import { CopilotCacheEngine } from '../services/copilotCacheEngine';
import { AiCostControlService, AiCreditError, AiLimitError } from '../services/aiCostControlService';
import { XpEngine } from '../xpEngine';
import { DAILY_DOUBTS_LIMIT } from '../../src/types/auth';
import { findMasterQuestionById } from '../data/questionBankData';
import { isValidSubmittedAnswer } from '../../src/utils/gradeAnswer';
import {
  CopilotPromptOptions,
} from '../../src/types/copilot';
import { adminDb } from '../services/firebaseAdmin';
import { AiStudyPolicyError, assertStudyQueryAllowed } from '../services/studyGuardrail';
import { persistGamificationToSql } from '../../src/db/persistence';

const router = Router();

// Reservations are in-memory and not transactional across processes. Avoid
// subtracting yesterday's reservation from a new day's quota after a slow call.
function refundUnavailableDoubt(userId: string, reservationDate: string | undefined) {
  const gam = Database.getGamification(userId);
  if (gam && reservationDate && (gam as any).lastQuotaResetDate === reservationDate) {
    gam.dailyDoubtsAskedToday = Math.max(0, (gam.dailyDoubtsAskedToday || 0) - 1);
    Database.saveToDisk();
    void persistGamificationToSql(gam);
  }
  const { used, remaining } = Database.getUserDailyQuotas(userId).doubts;
  return { used, remaining };
}

// GET /api/copilot/quota
router.get('/quota', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const quotas = Database.getUserDailyQuotas(userId);
    res.json({ success: true, quota: quotas.doubts });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch doubt quota.' });
  }
});

// GET /api/copilot/cache-stats - Telemetry on AI cost savings & token efficiency (Admin only)
router.get('/cache-stats', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
  try {
    const stats = CopilotCacheEngine.getStats();
    const unified = AiCostControlService.getAdminCostDashboard(30);
    res.json({ success: true, stats, unifiedSummary: unified.summary });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch cache stats.' });
  }
});

// POST /api/copilot/cache-clear - Reset cache (Admin only)
router.post('/cache-clear', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
  try {
    CopilotCacheEngine.clear();
    res.json({ success: true, message: 'Copilot AI response cache purged.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to clear cache.' });
  }
});

// -------------------------------------------------------------
// 1. CONVERSATIONS MANAGEMENT API
// -------------------------------------------------------------

// GET /api/copilot/conversations
router.get('/conversations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { search } = req.query;
    const conversations = Database.listCopilotConversations(userId, search as string);
    res.json({ conversations });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to list conversations.' });
  }
});

// POST /api/copilot/conversations
router.post('/conversations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { title, mode, learnerLevel, subjectId } = req.body || {};
    if (title !== undefined && typeof title !== 'string') {
      res.status(400).json({ error: 'title must be a string.' });
      return;
    }

    const conversation = Database.createCopilotConversation(userId, {
      title: typeof title === 'string' ? title.trim().slice(0, 180) : undefined,
      mode: mode || 'socratic_hint',
      learnerLevel: learnerLevel || 'intermediate',
      subjectId,
    });

    res.status(201).json({ conversation });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to create conversation.' });
  }
});

// GET /api/copilot/conversations/:id
router.get('/conversations/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const convId = req.params.id;

    const result = Database.getCopilotConversation(userId, convId);
    if (!result) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    res.json({ conversation: result.conversation, messages: result.messages });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to get conversation.' });
  }
});

// PATCH /api/copilot/conversations/:id
router.patch('/conversations/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const convId = req.params.id;
    const { title, mode, learnerLevel, subjectId, pinned } = req.body || {};
    if (title !== undefined && typeof title !== 'string') {
      res.status(400).json({ error: 'title must be a string.' });
      return;
    }
    if (pinned !== undefined && typeof pinned !== 'boolean') {
      res.status(400).json({ error: 'pinned must be a boolean.' });
      return;
    }

    const updated = Database.updateCopilotConversation(userId, convId, {
      title: typeof title === 'string' ? title.trim().slice(0, 180) : undefined,
      mode,
      learnerLevel,
      subjectId,
      pinned,
    });

    if (!updated) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    res.json({ conversation: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update conversation.' });
  }
});

// DELETE /api/copilot/conversations/:id
router.delete('/conversations/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const convId = req.params.id;

    const deleted = Database.deleteCopilotConversation(userId, convId);
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    res.json({ success: true, message: 'Conversation deleted.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete conversation.' });
  }
});

// POST /api/copilot/conversations/:id/clear
router.post('/conversations/:id/clear', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const convId = req.params.id;

    const cleared = Database.clearCopilotConversation(userId, convId);
    if (!cleared) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    res.json({ success: true, message: 'Conversation cleared.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to clear conversation.' });
  }
});

// DELETE /api/copilot/conversations - Delete all conversations
router.delete('/conversations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    Database.deleteAllCopilotConversations(userId);
    res.json({ success: true, message: 'All conversation history deleted.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete all conversations.' });
  }
});

// GET /api/copilot/history/export - Export all history
router.get('/history/export', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const exportData = Database.exportAllCopilotHistory(userId);
    res.json({ success: true, data: exportData });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to export history.' });
  }
});

// -------------------------------------------------------------
// 2. COPILOT GENERATION & CHAT API
// -------------------------------------------------------------

// POST /api/copilot/chat
router.post('/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const body = req.body as CopilotPromptOptions & { message?: string };
    const {
      conversationId,
      mode = 'socratic_hint',
      learnerLevel = 'intermediate',
      context,
      selectedModel,
      hintFirst = false,
      revealFullSolution = false,
      imageAttachment,
    } = body;
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt : typeof body.message === 'string' ? body.message : '';

    let validImage;
    try {
      validImage = sanitizeImageAttachment(imageAttachment);
    } catch (imgErr: any) {
      res.status(400).json({ error: imgErr.message || 'Invalid image attachment.' });
      return;
    }

    if (!rawPrompt.trim() && !validImage) {
      res.status(400).json({ error: 'Prompt or question image is required.' });
      return;
    }

    const prompt = rawPrompt.trim() || 'Solve and explain the question shown in this image.';
    if (conversationId && (typeof conversationId !== 'string' || !Database.getCopilotConversation(userId, conversationId))) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    try {
      assertStudyQueryAllowed([rawPrompt, context?.studyContextNote]);
    } catch (policyErr: any) {
      if (policyErr instanceof AiStudyPolicyError) {
        res.status(403).json({ error: policyErr.message, code: policyErr.code });
        return;
      }
      throw policyErr;
    }

    let quotaInfo;
    try {
      quotaInfo = Database.checkAndIncrementDoubtQuota(userId);
    } catch (quotaErr: any) {
      res.status(429).json({
        error: quotaErr.message || 'Daily doubts quota exceeded.',
        isLimitReached: true,
        limit: DAILY_DOUBTS_LIMIT,
        remaining: 0,
      });
      return;
    }

    const reservationDate = (Database.getGamification(userId) as any)?.lastQuotaResetDate as string | undefined;

    let targetConvId = conversationId;
    if (!targetConvId) {
      const newConv = Database.createCopilotConversation(userId, {
        title: prompt.slice(0, 45),
        mode,
        learnerLevel,
        subjectId: context?.subjectId,
      });
      targetConvId = newConv.id;
    }

    const userMsg = Database.addCopilotMessage(userId, targetConvId, {
      role: 'user',
      content: validImage && !rawPrompt.trim() ? '[Attached question photo]' : prompt,
      mode,
    });

    let genResult;
    try {
      genResult = await CopilotGateway.generate({
        userId,
        conversationId: targetConvId,
        prompt,
        mode,
        learnerLevel,
        context,
        selectedModel,
        hintFirst: Boolean(hintFirst),
        revealFullSolution: Boolean(revealFullSolution),
        imageAttachment: validImage,
        idempotencyKey: typeof (req.body as any)?.idempotencyKey === 'string' ? (req.body as any).idempotencyKey : req.get('x-idempotency-key'),
      });
    } catch (policyErr: any) {
      if (policyErr instanceof AiStudyPolicyError || policyErr instanceof AiLimitError || policyErr instanceof AiCreditError) {
        refundUnavailableDoubt(userId, reservationDate);
        res.status(policyErr.statusCode).json({ error: policyErr.message, code: policyErr.code });
        return;
      }
      throw policyErr;
    }

    if (genResult.modelUsed === 'unavailable') quotaInfo = refundUnavailableDoubt(userId, reservationDate);
    if (!Database.getCopilotConversation(userId, targetConvId)) {
      res.status(409).json({ error: 'Conversation is no longer available.' });
      return;
    }

    const assistantMsg = Database.addCopilotMessage(userId, targetConvId, {
      role: 'assistant',
      content: genResult.reply,
      mode,
      modelUsed: genResult.modelUsed,
      hintOnly: genResult.hintOnly,
      unavailableReason: genResult.unavailableReason,
      fallbackPracticeQuestions: genResult.fallbackPracticeQuestions,
      citations: genResult.citations,
      toolCalls: genResult.toolCalls,
      artifact: genResult.artifact,
    });

    res.json({
      conversationId: targetConvId,
      userMessage: userMsg,
      message: assistantMsg,
      citations: genResult.citations,
      toolCalls: genResult.toolCalls,
      artifact: genResult.artifact,
      modelUsed: genResult.modelUsed,
      hintOnly: genResult.hintOnly,
      unavailableReason: genResult.unavailableReason,
      fallbackPracticeQuestions: genResult.fallbackPracticeQuestions,
      doubtQuota: quotaInfo,
      creditsCharged: genResult.creditsCharged,
      creditsRemaining: genResult.creditsRemaining,
    });
  } catch (err: any) {
    console.error('Error in /api/copilot/chat:', err);
    res.status(500).json({ error: err.message || 'Copilot generation failed.' });
  }
});

// POST /api/copilot/stream (Server-Sent Events streaming)
router.post('/stream', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const {
      conversationId,
      prompt: rawPrompt,
      mode = 'socratic_hint',
      learnerLevel = 'intermediate',
      context,
      selectedModel,
      hintFirst = false,
      revealFullSolution = false,
      imageAttachment,
    } = req.body as CopilotPromptOptions;

    let validImage;
    try {
      validImage = sanitizeImageAttachment(imageAttachment);
    } catch (imgErr: any) {
      res.status(400).json({ error: imgErr.message || 'Invalid image attachment.' });
      return;
    }

    const cleanPrompt = typeof rawPrompt === 'string' ? rawPrompt.trim() : '';
    if (!cleanPrompt && !validImage) {
      res.status(400).json({ error: 'Prompt or question image is required.' });
      return;
    }
    const prompt = cleanPrompt || 'Solve and explain the question shown in this image.';

    if (conversationId && (typeof conversationId !== 'string' || !Database.getCopilotConversation(userId, conversationId))) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    try {
      assertStudyQueryAllowed([cleanPrompt, context?.studyContextNote]);
    } catch (policyErr: any) {
      if (policyErr instanceof AiStudyPolicyError) {
        res.status(403).json({ error: policyErr.message, code: policyErr.code });
        return;
      }
      throw policyErr;
    }

    try {
      Database.checkAndIncrementDoubtQuota(userId);
    } catch (quotaErr: any) {
      res.status(429).json({
        error: quotaErr.message || 'Daily doubts quota exceeded.',
        isLimitReached: true,
        limit: DAILY_DOUBTS_LIMIT,
        remaining: 0,
      });
      return;
    }

    const reservationDate = (Database.getGamification(userId) as any)?.lastQuotaResetDate as string | undefined;

    let targetConvId = conversationId;
    if (!targetConvId) {
      const newConv = Database.createCopilotConversation(userId, {
        title: prompt.slice(0, 45),
        mode,
        learnerLevel,
        subjectId: context?.subjectId,
      });
      targetConvId = newConv.id;
    }

    Database.addCopilotMessage(userId, targetConvId, {
      role: 'user',
      content: validImage && !cleanPrompt ? '[Attached question photo]' : prompt,
      mode,
    });

    const abortController = new AbortController();
    const handleDisconnect = () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    };
    res.on('close', handleDisconnect);
    req.on('aborted', handleDisconnect);

    let sseStarted = false;
    const ensureSseHeaders = () => {
      if (sseStarted || res.headersSent || res.writableEnded) return;
      sseStarted = true;
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
    };

    let chunkIndex = 0;
    let genResult;
    try {
      genResult = await CopilotGateway.generateStream(
        {
          userId,
          conversationId: targetConvId,
          prompt,
          mode,
          learnerLevel,
          context,
          selectedModel,
          hintFirst: Boolean(hintFirst),
          revealFullSolution: Boolean(revealFullSolution),
          imageAttachment: validImage,
          idempotencyKey: typeof (req.body as any)?.idempotencyKey === 'string' ? (req.body as any).idempotencyKey : req.get('x-idempotency-key'),
        },
        {
          signal: abortController.signal,
          onToken: (chunk: string) => {
            if (abortController.signal.aborted || res.writableEnded) return;
            ensureSseHeaders();
            if (!Database.getCopilotConversation(userId, targetConvId)) return;
            res.write(`data: ${JSON.stringify({ type: 'token', content: chunk, index: chunkIndex, conversationId: targetConvId })}\n\n`);
            chunkIndex += chunk.length;
          },
        }
      );
    } catch (policyErr: any) {
      if (policyErr instanceof AiStudyPolicyError || policyErr instanceof AiLimitError || policyErr instanceof AiCreditError) {
        refundUnavailableDoubt(userId, reservationDate);
        if (!sseStarted && !res.headersSent) {
          res.status(policyErr.statusCode).json({ error: policyErr.message, code: policyErr.code });
        } else if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: 'error', error: policyErr.message, code: policyErr.code })}\n\n`);
          res.end();
        }
        return;
      }
      throw policyErr;
    }

    if (abortController.signal.aborted || res.writableEnded) {
      if (genResult.modelUsed === 'unavailable') refundUnavailableDoubt(userId, reservationDate);
      if (!res.writableEnded) res.end();
      return;
    }

    ensureSseHeaders();

    if (genResult.modelUsed === 'unavailable') refundUnavailableDoubt(userId, reservationDate);
    if (!Database.getCopilotConversation(userId, targetConvId)) {
      res.write(`data: ${JSON.stringify({ type: 'error', error: 'Conversation is no longer available.' })}\n\n`);
      res.end();
      return;
    }

    if (genResult.citations && genResult.citations.length > 0) {
      for (const cit of genResult.citations) {
        res.write(`data: ${JSON.stringify({ type: 'citation', citation: cit })}\n\n`);
      }
    }

    if (genResult.artifact) {
      res.write(`data: ${JSON.stringify({ type: 'artifact', artifact: genResult.artifact })}\n\n`);
    }

    if (!Database.getCopilotConversation(userId, targetConvId)) {
      res.write(`data: ${JSON.stringify({ type: 'error', error: 'Conversation is no longer available.' })}\n\n`);
      res.end();
      return;
    }

    const assistantMsg = Database.addCopilotMessage(userId, targetConvId, {
      role: 'assistant',
      content: genResult.reply,
      mode,
      modelUsed: genResult.modelUsed,
      hintOnly: genResult.hintOnly,
      unavailableReason: genResult.unavailableReason,
      fallbackPracticeQuestions: genResult.fallbackPracticeQuestions,
      citations: genResult.citations,
      toolCalls: genResult.toolCalls,
      artifact: genResult.artifact,
    });

    res.write(
      `data: ${JSON.stringify({
        type: 'done',
        conversationId: targetConvId,
        messageId: assistantMsg.id,
        modelUsed: genResult.modelUsed,
        hintOnly: genResult.hintOnly,
        unavailableReason: genResult.unavailableReason,
        fallbackPracticeQuestions: genResult.fallbackPracticeQuestions,
        creditsCharged: genResult.creditsCharged,
        creditsRemaining: genResult.creditsRemaining,
      })}\n\n`
    );
    res.end();
  } catch (err: any) {
    console.error('Error in /api/copilot/stream:', err);
    if (!res.writableEnded) {
      if (!res.headersSent) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
      }
      res.write(`data: ${JSON.stringify({ type: 'error', error: err.message || 'Streaming failed.' })}\n\n`);
      res.end();
    }
  }
});

// -------------------------------------------------------------
// 3. TOOLS EXECUTION & PRACTICE SUBMISSION
// -------------------------------------------------------------

// POST /api/copilot/tools/execute
router.post('/tools/execute', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { toolName, toolInput, args } = req.body || {};

    if (typeof toolName !== 'string' || !toolName.trim() || toolName.length > 100) {
      res.status(400).json({ error: 'A valid toolName string is required.' });
      return;
    }

    const cleanToolName = toolName.trim();
    assertStudyQueryAllowed([cleanToolName]);
    const result = await CopilotToolRegistry.executeTool(userId, cleanToolName, toolInput ?? args);
    if (result?.code === 'STUDY_ONLY_RESTRICTION') {
      res.status(403).json({ error: result.error, code: result.code });
      return;
    }
    res.json(result);
  } catch (err: any) {
    if (err instanceof AiStudyPolicyError) {
      res.status(403).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: err.message || 'Tool execution failed.' });
  }
});

// POST /api/copilot/practice/submit
router.post('/practice/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const {
      questionId = `q-gen-${Date.now()}`,
      subjectId = 'math',
      topic = 'STEM Practice',
      userAnswer,
      correctAnswer: providedCorrectAnswer,
      isCorrect: providedIsCorrect,
      timeSpentSeconds = 30,
    } = req.body || {};

    const safeTimeSpent = Number.isFinite(Number(timeSpentSeconds))
      ? Math.min(86400, Math.max(0, Math.round(Number(timeSpentSeconds))))
      : 30;

    let resolvedCorrectAnswer = providedCorrectAnswer;
    const bankQuestion = findMasterQuestionById(questionId);
    if (bankQuestion) {
      // Never allow a submitted answer key to override a known bank question.
      resolvedCorrectAnswer = Array.isArray(bankQuestion.correctAnswer)
        ? bankQuestion.correctAnswer.join(', ')
        : bankQuestion.correctAnswer;
    }
    if (!isValidSubmittedAnswer(userAnswer) ||
        (resolvedCorrectAnswer !== undefined && !isValidSubmittedAnswer(resolvedCorrectAnswer)) ||
        (resolvedCorrectAnswer === undefined && typeof providedIsCorrect !== 'boolean')) {
      res.status(400).json({ error: 'A valid userAnswer and correctAnswer or self-check are required.' });
      return;
    }
    const unverifiedCorrect = !bankQuestion && resolvedCorrectAnswer === undefined ? providedIsCorrect : undefined;
    if (resolvedCorrectAnswer === undefined) resolvedCorrectAnswer = 'Answer key unavailable (self-check)';
    if (Array.isArray(resolvedCorrectAnswer)) resolvedCorrectAnswer = resolvedCorrectAnswer.join(', ');

    const attemptResult = await XpEngine.submitAttempt(userId, {
      attemptId: `att-copilot-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      questionId,
      subjectId,
      topicId: topic,
      difficulty: 'medium',
      questionText: `Practice Question: ${topic}`,
      selectedAnswer: userAnswer,
      correctAnswer: resolvedCorrectAnswer,
      unverifiedCorrect,
      explanation: bankQuestion ? bankQuestion.explanation : 'Answer key supplied by the practice artifact; correctness has not been verified by the server.',
      solvingTimeSeconds: safeTimeSpent,
      hintsRevealedCount: 0,
    });

    res.json({
      isCorrect: attemptResult.isCorrect,
      xpEarned: attemptResult.xpAwarded,
      verification: attemptResult.verification,
      message: attemptResult.verification === 'unverified'
        ? 'Compared with the artifact answer key; this result is unverified and earns no server XP.'
        : attemptResult.isCorrect
          ? `Correct! +${attemptResult.xpAwarded} XP awarded. Each bank question earns XP once per day.`
          : 'Not quite. Review the question explanation.',
      gamification: Database.getGamification(userId),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Practice submission failed.' });
  }
});

// POST /api/copilot/feedback
router.post('/feedback', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { interactionId, messageId, rating } = req.body || {};

    const rawDocId = interactionId ?? messageId ?? 'feedback';
    if (typeof rawDocId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(rawDocId.trim())) {
      res.status(400).json({ error: 'Invalid interactionId or messageId.' });
      return;
    }

    const allowedStringRatings = new Set(['up', 'down', 'helpful', 'unhelpful', 'positive', 'negative']);
    const isValidRating =
      (typeof rating === 'string' && allowedStringRatings.has(rating.trim().toLowerCase())) ||
      (typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 5);
    if (!isValidRating) {
      res.status(400).json({ error: 'rating must be "up"/"down" or an integer between 1 and 5.' });
      return;
    }
    const normalizedRating = typeof rating === 'string' ? rating.trim().toLowerCase() : rating;

    if (adminDb) {
      try {
        await adminDb
          .collection('users').doc(userId)
          .collection('copilotHistory').doc(rawDocId.trim())
          .set({ feedback: normalizedRating, updatedAt: new Date().toISOString() }, { merge: true });
      } catch (err: any) {
        console.warn('Firestore feedback write skipped:', err?.message);
      }
    }

    res.json({ success: true, feedback: normalizedRating });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to save feedback.' });
  }
});

// GET /api/copilot/history
router.get('/history', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    let history: any[] = [];

    if (adminDb) {
      try {
        const snap = await adminDb
          .collection('users').doc(userId)
          .collection('copilotHistory')
          .orderBy('timestamp', 'desc')
          .limit(50)
          .get();

        history = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      } catch (err: any) {
        console.warn('Firestore history read skipped:', err?.message);
      }
    }

    if (!history.length) {
      const convs = Database.listCopilotConversations(userId);
      history = convs.map((c) => ({
        id: c.id,
        role: 'assistant',
        title: c.title,
        mode: c.mode,
        timestamp: c.updatedAt,
      }));
    }

    res.json({ history });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch history.' });
  }
});

export default router;
