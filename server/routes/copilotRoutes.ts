import { Router, Response } from 'express';
import { Database } from '../db';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';
import { CopilotGateway, sanitizeImageAttachment } from '../services/copilotGateway';
import { CopilotToolRegistry } from '../services/copilotTools';
import { CopilotCacheEngine } from '../services/copilotCacheEngine';
import { AiCostControlService, AiCreditError, AiLimitError } from '../services/aiCostControlService';
import { XpEngine } from '../xpEngine';
import { DAILY_DOUBTS_LIMIT, DAILY_PHOTOS_LIMIT } from '../../src/types/auth';
import { findMasterQuestionById } from '../data/questionBankData';
import { isValidSubmittedAnswer } from '../../src/utils/gradeAnswer';
import {
  CopilotPromptOptions,
} from '../../src/types/copilot';
import { adminDb } from '../services/firebaseAdmin';
import { AiStudyPolicyError, assertStudyQueryAllowed } from '../services/studyGuardrail';
import { persistGamificationToSql } from '../../src/db/persistence';

const router = Router();

const COPILOT_MODES = ['socratic_hint', 'conceptual_explainer', 'exam_solver', 'code_tutor', 'mistake_doctor', 'practice_generator'];
const LEARNER_LEVELS = ['beginner', 'intermediate', 'advanced', 'exam_focused'];
const isPlainRecord = (value: unknown): value is Record<string, any> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const validateIdempotencyKey = (body: Record<string, any>, headerValue?: string) => {
  const key = body.idempotencyKey ?? headerValue;
  if (key === undefined) return { valid: true as const, key: undefined };
  if (typeof key !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
    return { valid: false as const, key: undefined };
  }
  return { valid: true as const, key };
};

const validateCopilotOptions = (body: Record<string, any>) => {
  if (body.mode !== undefined && (typeof body.mode !== 'string' || !COPILOT_MODES.includes(body.mode))) return 'mode is not supported.';
  if (body.learnerLevel !== undefined && (typeof body.learnerLevel !== 'string' || !LEARNER_LEVELS.includes(body.learnerLevel))) return 'learnerLevel is not supported.';
  if (body.context !== undefined && !isPlainRecord(body.context)) return 'context must be an object.';
  if (body.selectedModel !== undefined && (typeof body.selectedModel !== 'string' || body.selectedModel.length > 120)) return 'selectedModel must be a string of at most 120 characters.';
  if (body.hintFirst !== undefined && typeof body.hintFirst !== 'boolean') return 'hintFirst must be a boolean.';
  if (body.revealFullSolution !== undefined && typeof body.revealFullSolution !== 'boolean') return 'revealFullSolution must be a boolean.';
  if (body.context?.studyContextNote !== undefined && (typeof body.context.studyContextNote !== 'string' || body.context.studyContextNote.length > 12000)) return 'context.studyContextNote must be a string of at most 12000 characters.';
  return null;
};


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

const IDEMPOTENT_CHAT_TTL_MS = 5 * 60 * 1000;
const COMPLETED_COPILOT_CHAT_MAX = 2000;
const inFlightCopilotChat = new Map<string, Promise<Record<string, any>>>();
const completedCopilotChat = new Map<string, { payload: Record<string, any>; expiresAt: number }>();
const localCopilotFeedback = new Map<string, Array<{ id: string; feedback: string | number; comment?: string; updatedAt: string }>>();

/** Evict expired entries and cap the completed-idempotency store (oldest first). */
function pruneCompletedCopilotChat(now = Date.now()): void {
  for (const [key, entry] of completedCopilotChat) {
    if (entry.expiresAt <= now) completedCopilotChat.delete(key);
  }
  while (completedCopilotChat.size > COMPLETED_COPILOT_CHAT_MAX) {
    const oldest = completedCopilotChat.keys().next().value;
    if (oldest === undefined) break;
    completedCopilotChat.delete(oldest);
  }
}

function rememberCompletedCopilotChat(key: string, payload: Record<string, any>): void {
  pruneCompletedCopilotChat();
  completedCopilotChat.delete(key);
  completedCopilotChat.set(key, { payload, expiresAt: Date.now() + IDEMPOTENT_CHAT_TTL_MS });
  pruneCompletedCopilotChat();
}

function getCompletedCopilotChat(key: string): Record<string, any> | undefined {
  pruneCompletedCopilotChat();
  const entry = completedCopilotChat.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    completedCopilotChat.delete(key);
    return undefined;
  }
  return entry.payload;
}

/** Test/ops visibility into the bounded idempotency stores. */
export const __copilotIdempotencyInternals = {
  inFlightCopilotChat,
  completedCopilotChat,
  pruneCompletedCopilotChat,
};

function refundUnavailablePhoto(userId: string, reservationDate: string | undefined) {
  const gam = Database.getGamification(userId);
  if (gam && reservationDate && (gam as any).lastQuotaResetDate === reservationDate) {
    gam.dailyPhotosUploadedToday = Math.max(0, (gam.dailyPhotosUploadedToday || 0) - 1);
    Database.saveToDisk();
    void persistGamificationToSql(gam);
  }
}

/** Replay a completed chat payload to a duplicate /stream caller as SSE events. */
function replayCopilotPayloadAsStream(res: Response, payload: Record<string, any>): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  const writeEvent = (event: Record<string, any>) => {
    if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  const content = typeof payload.message?.content === 'string' ? payload.message.content : '';
  if (content) {
    writeEvent({ type: 'token', content, index: 0, conversationId: payload.conversationId });
  }
  if (Array.isArray(payload.citations)) {
    for (const citation of payload.citations) writeEvent({ type: 'citation', citation });
  }
  if (payload.artifact) writeEvent({ type: 'artifact', artifact: payload.artifact });
  writeEvent({
    type: 'done',
    conversationId: payload.conversationId,
    messageId: payload.message?.id,
    modelUsed: payload.modelUsed || payload.message?.modelUsed,
    hintOnly: payload.hintOnly ?? payload.message?.hintOnly,
    unavailableReason: payload.unavailableReason ?? payload.message?.unavailableReason,
    fallbackPracticeQuestions: payload.fallbackPracticeQuestions ?? payload.message?.fallbackPracticeQuestions,
    creditsCharged: payload.creditsCharged,
    creditsRemaining: payload.creditsRemaining,
    deduplicated: true,
  });
  res.end();
}

// GET /api/copilot/quota
router.get('/quota', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const quotas = Database.getUserDailyQuotas(userId);
    res.json({ success: true, quota: quotas.doubts });
  } catch (err: any) {
    console.error('Failed to fetch doubt quota.', err);
    res.status(500).json({ error: 'Failed to fetch doubt quota.' });
  }
});

// GET /api/copilot/cache-stats - Telemetry on AI cost savings & token efficiency (Admin only)
router.get('/cache-stats', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
  try {
    const stats = CopilotCacheEngine.getStats();
    const unified = AiCostControlService.getAdminCostDashboard(30);
    res.json({ success: true, stats, unifiedSummary: unified.summary });
  } catch (err: any) {
    console.error('Failed to fetch cache stats.', err);
    res.status(500).json({ error: 'Failed to fetch cache stats.' });
  }
});

// POST /api/copilot/cache-clear - Reset cache (Admin only)
router.post('/cache-clear', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
  try {
    CopilotCacheEngine.clear();
    res.json({ success: true, message: 'Copilot AI response cache purged.' });
  } catch (err: any) {
    console.error('Failed to clear cache.', err);
    res.status(500).json({ error: 'Failed to clear cache.' });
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
    if (search !== undefined && (typeof search !== 'string' || search.length > 200)) {
      res.status(400).json({ error: 'search must be a string of at most 200 characters.', code: 'INVALID_CONVERSATION_SEARCH' });
      return;
    }
    const conversations = Database.listCopilotConversations(userId, search as string | undefined);
    res.json({ conversations });
  } catch (err: any) {
    console.error('Failed to list conversations.', err);
    res.status(500).json({ error: 'Failed to list conversations.' });
  }
});

// POST /api/copilot/conversations
router.post('/conversations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    if (!isPlainRecord(req.body)) {
      res.status(400).json({ error: 'A conversation request object is required.', code: 'INVALID_CONVERSATION_REQUEST' });
      return;
    }
    const { title, mode, learnerLevel, subjectId } = req.body;
    if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.trim().length > 180)) {
      res.status(400).json({ error: 'title must be a non-empty string of at most 180 characters.', code: 'INVALID_CONVERSATION_TITLE' });
      return;
    }
    const optionError = validateCopilotOptions({ mode, learnerLevel });
    if (optionError || (subjectId !== undefined && (typeof subjectId !== 'string' || subjectId.length > 80))) {
      res.status(400).json({ error: optionError || 'subjectId must be a string of at most 80 characters.', code: 'INVALID_CONVERSATION_OPTIONS' });
      return;
    }

    const conversation = Database.createCopilotConversation(userId, {
      title: typeof title === 'string' ? title.trim() : undefined,
      mode: mode || 'socratic_hint',
      learnerLevel: learnerLevel || 'intermediate',
      subjectId,
    });

    res.status(201).json({ conversation });
  } catch (err: any) {
    console.error('Failed to create conversation.', err);
    res.status(500).json({ error: 'Failed to create conversation.' });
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
    console.error('Failed to get conversation.', err);
    res.status(500).json({ error: 'Failed to get conversation.' });
  }
});

// PATCH /api/copilot/conversations/:id
router.patch('/conversations/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const convId = req.params.id;
    if (!isPlainRecord(req.body)) {
      res.status(400).json({ error: 'A conversation update object is required.', code: 'INVALID_CONVERSATION_REQUEST' });
      return;
    }
    const { title, mode, learnerLevel, subjectId, pinned } = req.body;
    if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.trim().length > 180)) {
      res.status(400).json({ error: 'title must be a non-empty string of at most 180 characters.', code: 'INVALID_CONVERSATION_TITLE' });
      return;
    }
    if (!['title', 'mode', 'learnerLevel', 'subjectId', 'pinned'].some((key) => Object.prototype.hasOwnProperty.call(req.body, key))) {
      res.status(400).json({ error: 'At least one supported conversation field must be provided.', code: 'EMPTY_CONVERSATION_UPDATE' });
      return;
    }
    if (pinned !== undefined && typeof pinned !== 'boolean') {
      res.status(400).json({ error: 'pinned must be a boolean.', code: 'INVALID_CONVERSATION_OPTIONS' });
      return;
    }
    const optionError = validateCopilotOptions({ mode, learnerLevel });
    if (optionError || (subjectId !== undefined && (typeof subjectId !== 'string' || subjectId.length > 80))) {
      res.status(400).json({ error: optionError || 'subjectId must be a string of at most 80 characters.', code: 'INVALID_CONVERSATION_OPTIONS' });
      return;
    }

    const updated = Database.updateCopilotConversation(userId, convId, {
      title: typeof title === 'string' ? title.trim() : undefined,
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
    console.error('Failed to update conversation.', err);
    res.status(500).json({ error: 'Failed to update conversation.' });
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
    console.error('Failed to delete conversation.', err);
    res.status(500).json({ error: 'Failed to delete conversation.' });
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
    console.error('Failed to clear conversation.', err);
    res.status(500).json({ error: 'Failed to clear conversation.' });
  }
});

// DELETE /api/copilot/conversations - Delete all conversations
router.delete('/conversations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    Database.deleteAllCopilotConversations(userId);
    res.json({ success: true, message: 'All conversation history deleted.' });
  } catch (err: any) {
    console.error('Failed to delete all conversations.', err);
    res.status(500).json({ error: 'Failed to delete all conversations.' });
  }
});

// GET /api/copilot/history/export - Export all history
router.get('/history/export', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const exportData = Database.exportAllCopilotHistory(userId);
    res.json({ success: true, data: exportData });
  } catch (err: any) {
    console.error('Failed to export history.', err);
    res.status(500).json({ error: 'Failed to export history.' });
  }
});

// -------------------------------------------------------------
// 2. COPILOT GENERATION & CHAT API
// -------------------------------------------------------------

// POST /api/copilot/chat
router.post('/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.userId!;
  let idemCacheKey: string | undefined;
  let ownsCopilotFlight = false;
  let flightSettled = false;
  let copilotCompleted = false;
  let doubtReserved = false;
  let photoReserved = false;
  let reservationDate: string | undefined;
  let resolveInFlight: ((val: Record<string, any>) => void) | undefined;
  let rejectInFlight: ((err: any) => void) | undefined;
  const refundDoubtOnce = () => {
    if (!doubtReserved) return undefined;
    doubtReserved = false;
    return refundUnavailableDoubt(userId, reservationDate);
  };
  const refundPhotoOnce = () => {
    if (!photoReserved) return;
    photoReserved = false;
    refundUnavailablePhoto(userId, reservationDate);
  };
  try {
    if (!isPlainRecord(req.body)) {
      res.status(400).json({ error: 'A chat request object is required.', code: 'INVALID_COPILOT_REQUEST' });
      return;
    }
    const body = req.body as CopilotPromptOptions & { message?: string; idempotencyKey?: string };
    const idempotency = validateIdempotencyKey(body as Record<string, any>, req.get('x-idempotency-key'));
    if (!idempotency.valid) {
      res.status(400).json({ error: 'idempotencyKey must contain 1–128 safe characters.', code: 'INVALID_IDEMPOTENCY_KEY' });
      return;
    }
    if (body.prompt !== undefined && typeof body.prompt !== 'string') {
      res.status(400).json({ error: 'prompt must be a string.', code: 'INVALID_COPILOT_PROMPT' });
      return;
    }
    const optionError = validateCopilotOptions(body as Record<string, any>);
    if (optionError) {
      res.status(400).json({ error: optionError, code: 'INVALID_COPILOT_OPTIONS' });
      return;
    }
    const {
      conversationId,
      mode: requestedMode,
      learnerLevel: requestedLearnerLevel,
      context: requestedContext,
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
    if (rawPrompt.length > 12000) {
      res.status(400).json({ error: 'prompt must be 12000 characters or fewer.', code: 'INVALID_COPILOT_PROMPT' });
      return;
    }
    if (body.message !== undefined && typeof body.message !== 'string') {
      res.status(400).json({ error: 'message must be a string.', code: 'INVALID_COPILOT_PROMPT' });
      return;
    }
    if (conversationId !== undefined && (typeof conversationId !== 'string' || conversationId.length > 128)) {
      res.status(400).json({ error: 'conversationId is invalid.', code: 'INVALID_COPILOT_CONVERSATION_ID' });
      return;
    }

    const prompt = rawPrompt.trim().replace(/\s+/g, ' ') ? rawPrompt.trim() : 'Solve and explain the question shown in this image.';
    const existingConvData = conversationId ? Database.getCopilotConversation(userId, conversationId) : null;
    if (conversationId && (typeof conversationId !== 'string' || !existingConvData)) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    const mode = requestedMode || existingConvData?.conversation.mode || 'socratic_hint';
    const learnerLevel = requestedLearnerLevel || existingConvData?.conversation.learnerLevel || 'intermediate';
    const inheritedSubjectId = requestedContext?.subjectId ?? existingConvData?.conversation.subjectId;
    const context = inheritedSubjectId
      ? { ...(requestedContext || {}), subjectId: inheritedSubjectId }
      : requestedContext;

    try {
      assertStudyQueryAllowed([rawPrompt, context?.studyContextNote]);
    } catch (policyErr: any) {
      if (policyErr instanceof AiStudyPolicyError) {
        res.status(403).json({ error: policyErr.message, code: policyErr.code });
        return;
      }
      throw policyErr;
    }

    idemCacheKey = idempotency.key ? `${userId}:${idempotency.key}` : undefined;
    if (idemCacheKey) {
      const completedPayload = getCompletedCopilotChat(idemCacheKey);
      if (completedPayload) {
        res.json({ ...completedPayload, deduplicated: true });
        return;
      }
      const pending = inFlightCopilotChat.get(idemCacheKey);
      if (pending) {
        const sharedPayload = await pending;
        res.json({ ...sharedPayload, deduplicated: true });
        return;
      }
    }

    let quotaInfo;
    try {
      quotaInfo = Database.checkAndIncrementDoubtQuota(userId);
      doubtReserved = true;
    } catch (quotaErr: any) {
      res.status(429).json({
        error: quotaErr.message || 'Daily doubts quota exceeded.',
        isLimitReached: true,
        limit: DAILY_DOUBTS_LIMIT,
        remaining: 0,
      });
      return;
    }

    reservationDate = (Database.getGamification(userId) as any)?.lastQuotaResetDate as string | undefined;

    // Server-side daily photo quota (3/day), charged atomically with the
    // doubt quota and refunded on any failure path below.
    if (validImage) {
      try {
        Database.checkAndIncrementPhotoQuota(userId);
        photoReserved = true;
      } catch (photoErr: any) {
        refundDoubtOnce();
        res.status(photoErr.statusCode || 429).json({
          error: photoErr.message || 'Daily photo upload limit reached.',
          code: photoErr.code || 'DAILY_PHOTO_LIMIT_REACHED',
          limit: DAILY_PHOTOS_LIMIT,
          remaining: 0,
        });
        return;
      }
    }

    if (idemCacheKey) {
      ownsCopilotFlight = true;
      const flightPromise = new Promise<Record<string, any>>((resolve, reject) => {
        resolveInFlight = (val) => { if (!flightSettled) { flightSettled = true; resolve(val); } };
        rejectInFlight = (err) => { if (!flightSettled) { flightSettled = true; reject(err); } };
      });
      // Prevent unhandled rejection if no duplicate waiter attaches before failure
      flightPromise.catch(() => {});
      inFlightCopilotChat.set(idemCacheKey, flightPromise);
    }

    try {

    const autoCreatedConv = !conversationId;
    let targetConvId = conversationId;
    if (!targetConvId) {
      const normalizedTitle = prompt.replace(/\s+/g, ' ').trim().slice(0, 45);
      const newConv = Database.createCopilotConversation(userId, {
        title: normalizedTitle,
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
        idempotencyKey: idempotency.key,
      });
    } catch (policyErr: any) {
      if (idemCacheKey) {
        inFlightCopilotChat.delete(idemCacheKey);
        rejectInFlight?.(policyErr);
      }
      Database.rollbackCopilotUserMessage(userId, targetConvId, userMsg.id, autoCreatedConv);
      refundDoubtOnce();
      refundPhotoOnce();
      if (policyErr instanceof AiStudyPolicyError || policyErr instanceof AiLimitError || policyErr instanceof AiCreditError) {
        res.status(policyErr.statusCode).json({ error: policyErr.message, code: policyErr.code });
        return;
      }
      throw policyErr;
    }

    if (genResult.modelUsed === 'unavailable') {
      const refundedQuota = refundDoubtOnce();
      if (refundedQuota) quotaInfo = refundedQuota;
      refundPhotoOnce();
    }
    if (!Database.getCopilotConversation(userId, targetConvId)) {
      if (idemCacheKey) {
        inFlightCopilotChat.delete(idemCacheKey);
        rejectInFlight?.(new Error('Conversation is no longer available.'));
      }
      refundDoubtOnce();
      refundPhotoOnce();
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

    const responsePayload = {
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
    };

    if (idemCacheKey) {
      rememberCompletedCopilotChat(idemCacheKey, responsePayload);
      copilotCompleted = true;
      resolveInFlight?.(responsePayload);
    }

    res.json(responsePayload);
    } catch (flightErr: any) {
      // Any failure after the flight was registered must settle waiters and
      // release the in-flight slot; otherwise retries hang forever.
      rejectInFlight?.(flightErr);
      if (!copilotCompleted) {
        refundDoubtOnce();
        refundPhotoOnce();
      }
      throw flightErr;
    } finally {
      if (idemCacheKey && ownsCopilotFlight) {
        inFlightCopilotChat.delete(idemCacheKey);
        if (!flightSettled) rejectInFlight?.(new Error('Copilot chat did not complete.'));
      }
    }
  } catch (err: any) {
    console.error('Error in /api/copilot/chat:', err);
    if (ownsCopilotFlight && idemCacheKey) {
      rejectInFlight?.(err);
      inFlightCopilotChat.delete(idemCacheKey);
    }
    if (!copilotCompleted) {
      refundDoubtOnce();
      refundPhotoOnce();
    }
    res.status(500).json({ error: 'Copilot generation failed. Please try again.' });
  }
});

// POST /api/copilot/stream (Server-Sent Events streaming)
router.post('/stream', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.userId!;
  let idemCacheKey: string | undefined;
  let ownsCopilotFlight = false;
  let flightSettled = false;
  let copilotCompleted = false;
  let doubtReserved = false;
  let photoReserved = false;
  let reservationDate: string | undefined;
  let resolveInFlight: ((val: Record<string, any>) => void) | undefined;
  let rejectInFlight: ((err: any) => void) | undefined;
  let quotaInfo: { remaining: number; used: number } | undefined;
  const refundDoubtOnce = () => {
    if (!doubtReserved) return undefined;
    doubtReserved = false;
    return refundUnavailableDoubt(userId, reservationDate);
  };
  const refundPhotoOnce = () => {
    if (!photoReserved) return;
    photoReserved = false;
    refundUnavailablePhoto(userId, reservationDate);
  };
  try {
    if (!isPlainRecord(req.body)) {
      res.status(400).json({ error: 'A streaming chat request object is required.', code: 'INVALID_COPILOT_REQUEST' });
      return;
    }
    const streamBody = req.body as CopilotPromptOptions & { idempotencyKey?: string };
    const idempotency = validateIdempotencyKey(streamBody as Record<string, any>, req.get('x-idempotency-key'));
    if (!idempotency.valid) {
      res.status(400).json({ error: 'idempotencyKey must contain 1–128 safe characters.', code: 'INVALID_IDEMPOTENCY_KEY' });
      return;
    }
    if (streamBody.prompt !== undefined && typeof streamBody.prompt !== 'string') {
      res.status(400).json({ error: 'prompt must be a string.', code: 'INVALID_COPILOT_PROMPT' });
      return;
    }
    const optionError = validateCopilotOptions(streamBody as Record<string, any>);
    if (optionError) {
      res.status(400).json({ error: optionError, code: 'INVALID_COPILOT_OPTIONS' });
      return;
    }
    const {
      conversationId,
      prompt: rawPrompt,
      mode: requestedMode,
      learnerLevel: requestedLearnerLevel,
      context: requestedContext,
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
    if (typeof rawPrompt !== 'string' && rawPrompt !== undefined) {
      res.status(400).json({ error: 'prompt must be a string.', code: 'INVALID_COPILOT_PROMPT' });
      return;
    }
    if (cleanPrompt.length > 12000) {
      res.status(400).json({ error: 'prompt must be 12000 characters or fewer.', code: 'INVALID_COPILOT_PROMPT' });
      return;
    }
    if (conversationId !== undefined && (typeof conversationId !== 'string' || conversationId.length > 128)) {
      res.status(400).json({ error: 'conversationId is invalid.', code: 'INVALID_COPILOT_CONVERSATION_ID' });
      return;
    }
    const prompt = cleanPrompt || 'Solve and explain the question shown in this image.';

    const existingConvData = conversationId ? Database.getCopilotConversation(userId, conversationId) : null;
    if (conversationId && (typeof conversationId !== 'string' || !existingConvData)) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }

    const mode = requestedMode || existingConvData?.conversation.mode || 'socratic_hint';
    const learnerLevel = requestedLearnerLevel || existingConvData?.conversation.learnerLevel || 'intermediate';
    const inheritedSubjectId = requestedContext?.subjectId ?? existingConvData?.conversation.subjectId;
    const context = inheritedSubjectId
      ? { ...(requestedContext || {}), subjectId: inheritedSubjectId }
      : requestedContext;

    try {
      assertStudyQueryAllowed([cleanPrompt, context?.studyContextNote]);
    } catch (policyErr: any) {
      if (policyErr instanceof AiStudyPolicyError) {
        res.status(403).json({ error: policyErr.message, code: policyErr.code });
        return;
      }
      throw policyErr;
    }

    // Idempotency dedup for /stream, enforced before any quota is charged so
    // concurrent/duplicate retries share one generation (and one doubt).
    idemCacheKey = idempotency.key ? `${userId}:${idempotency.key}` : undefined;
    if (idemCacheKey) {
      const completedPayload = getCompletedCopilotChat(idemCacheKey);
      if (completedPayload) {
        replayCopilotPayloadAsStream(res, completedPayload);
        return;
      }
      const pending = inFlightCopilotChat.get(idemCacheKey);
      if (pending) {
        let sharedPayload: Record<string, any>;
        try {
          sharedPayload = await pending;
        } catch {
          res.status(500).json({ error: 'Copilot generation failed. Please try again.', code: 'COPILOT_GENERATION_FAILED' });
          return;
        }
        replayCopilotPayloadAsStream(res, sharedPayload);
        return;
      }
    }

    try {
      quotaInfo = Database.checkAndIncrementDoubtQuota(userId);
      doubtReserved = true;
    } catch (quotaErr: any) {
      res.status(429).json({
        error: quotaErr.message || 'Daily doubts quota exceeded.',
        isLimitReached: true,
        limit: DAILY_DOUBTS_LIMIT,
        remaining: 0,
      });
      return;
    }

    reservationDate = (Database.getGamification(userId) as any)?.lastQuotaResetDate as string | undefined;

    if (validImage) {
      try {
        Database.checkAndIncrementPhotoQuota(userId);
        photoReserved = true;
      } catch (photoErr: any) {
        refundDoubtOnce();
        res.status(photoErr.statusCode || 429).json({
          error: photoErr.message || 'Daily photo upload limit reached.',
          code: photoErr.code || 'DAILY_PHOTO_LIMIT_REACHED',
          limit: DAILY_PHOTOS_LIMIT,
          remaining: 0,
        });
        return;
      }
    }

    if (idemCacheKey) {
      ownsCopilotFlight = true;
      const flightPromise = new Promise<Record<string, any>>((resolve, reject) => {
        resolveInFlight = (val) => { if (!flightSettled) { flightSettled = true; resolve(val); } };
        rejectInFlight = (err) => { if (!flightSettled) { flightSettled = true; reject(err); } };
      });
      flightPromise.catch(() => {});
      inFlightCopilotChat.set(idemCacheKey, flightPromise);
    }

    try {

    const autoCreatedConv = !conversationId;
    let targetConvId = conversationId;
    if (!targetConvId) {
      const normalizedTitle = prompt.replace(/\s+/g, ' ').trim().slice(0, 45);
      const newConv = Database.createCopilotConversation(userId, {
        title: normalizedTitle,
        mode,
        learnerLevel,
        subjectId: context?.subjectId,
      });
      targetConvId = newConv.id;
    }

    const streamUserMsg = Database.addCopilotMessage(userId, targetConvId, {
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
          idempotencyKey: idempotency.key,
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
      Database.rollbackCopilotUserMessage(userId, targetConvId, streamUserMsg.id, autoCreatedConv);
      refundDoubtOnce();
      refundPhotoOnce();
      rejectInFlight?.(policyErr);
      if (abortController.signal.aborted || res.destroyed) return;
      if (policyErr instanceof AiStudyPolicyError || policyErr instanceof AiLimitError || policyErr instanceof AiCreditError) {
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

    if (genResult.aborted || abortController.signal.aborted || res.writableEnded) {
      Database.rollbackCopilotUserMessage(userId, targetConvId, streamUserMsg.id, autoCreatedConv);
      refundDoubtOnce();
      refundPhotoOnce();
      if (!res.writableEnded) res.end();
      return;
    }

    ensureSseHeaders();

    if (genResult.modelUsed === 'unavailable') {
      const refundedQuota = refundDoubtOnce();
      if (refundedQuota) quotaInfo = refundedQuota;
      refundPhotoOnce();
    }
    if (!Database.getCopilotConversation(userId, targetConvId)) {
      refundDoubtOnce();
      refundPhotoOnce();
      rejectInFlight?.(new Error('Conversation is no longer available.'));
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
      refundDoubtOnce();
      refundPhotoOnce();
      rejectInFlight?.(new Error('Conversation is no longer available.'));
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

    if (idemCacheKey) {
      rememberCompletedCopilotChat(idemCacheKey, {
        conversationId: targetConvId,
        userMessage: streamUserMsg,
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
      copilotCompleted = true;
      resolveInFlight?.(completedCopilotChat.get(idemCacheKey)?.payload as Record<string, any>);
    }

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
    } catch (flightErr: any) {
      rejectInFlight?.(flightErr);
      if (!copilotCompleted) {
        refundDoubtOnce();
        refundPhotoOnce();
      }
      throw flightErr;
    } finally {
      if (idemCacheKey && ownsCopilotFlight) {
        inFlightCopilotChat.delete(idemCacheKey);
        if (!flightSettled) rejectInFlight?.(new Error('Copilot stream did not complete.'));
      }
    }
  } catch (err: any) {
    console.error('Error in /api/copilot/stream:', err);
    if (ownsCopilotFlight && idemCacheKey) {
      rejectInFlight?.(err);
      inFlightCopilotChat.delete(idemCacheKey);
    }
    if (!copilotCompleted) {
      refundDoubtOnce();
      refundPhotoOnce();
    }
    if (!res.writableEnded) {
      if (!res.headersSent) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
      }
      res.write(`data: ${JSON.stringify({ type: 'error', error: 'Streaming failed. Please try again.' })}\n\n`);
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
    if (!isPlainRecord(req.body)) {
      res.status(400).json({ error: 'A tool execution request object is required.', code: 'INVALID_COPILOT_TOOL_REQUEST' });
      return;
    }
    const { toolName, toolInput, args } = req.body;
    const effectiveInput = toolInput ?? args;
    if (effectiveInput !== undefined && !isPlainRecord(effectiveInput)) {
      res.status(400).json({ error: 'toolInput must be an object.', code: 'INVALID_COPILOT_TOOL_INPUT' });
      return;
    }
    if (effectiveInput && JSON.stringify(effectiveInput).length > 20000) {
      res.status(400).json({ error: 'toolInput exceeds the 20000-character limit.', code: 'INVALID_COPILOT_TOOL_INPUT' });
      return;
    }

    if (typeof toolName !== 'string' || !toolName.trim() || toolName.length > 100) {
      res.status(400).json({ error: 'A valid toolName string is required.' });
      return;
    }

    const cleanToolName = toolName.trim();
    assertStudyQueryAllowed([cleanToolName]);
    const result = await CopilotToolRegistry.executeTool(userId, cleanToolName, effectiveInput);
    if (result?.code === 'STUDY_ONLY_RESTRICTION') {
      res.status(403).json({ error: result.error, code: result.code });
      return;
    }
    if (result?.code === 'INVALID_COPILOT_TOOL_INPUT') {
      res.status(400).json({ error: result.error, code: result.code });
      return;
    }
    res.json(result);
  } catch (err: any) {
    if (err instanceof AiStudyPolicyError) {
      res.status(403).json({ error: err.message, code: err.code });
      return;
    }
    console.error('Tool execution failed.', err);
    res.status(500).json({ error: 'Tool execution failed.' });
  }
});

// POST /api/copilot/practice/submit
router.post('/practice/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    if (!isPlainRecord(req.body)) {
      res.status(400).json({ error: 'A practice submission object is required.', code: 'INVALID_COPILOT_PRACTICE_REQUEST' });
      return;
    }
    const {
      questionId = `q-gen-${Date.now()}`,
      subjectId = 'math',
      topic = 'STEM Practice',
      userAnswer,
      correctAnswer: providedCorrectAnswer,
      isCorrect: providedIsCorrect,
      timeSpentSeconds = 30,
    } = req.body || {};

    if (typeof questionId !== 'string' || !questionId.trim() || questionId.length > 128 ||
        typeof subjectId !== 'string' || !subjectId.trim() || subjectId.length > 80 ||
        typeof topic !== 'string' || !topic.trim() || topic.length > 200) {
      res.status(400).json({ error: 'questionId, subjectId, and topic must be valid bounded strings.', code: 'INVALID_COPILOT_PRACTICE_METADATA' });
      return;
    }
    if (typeof timeSpentSeconds !== 'number' || !Number.isInteger(timeSpentSeconds) || timeSpentSeconds < 0 || timeSpentSeconds > 86400) {
      res.status(400).json({ error: 'timeSpentSeconds must be an integer from 0 to 86400.', code: 'INVALID_COPILOT_PRACTICE_TIME' });
      return;
    }
    const safeTimeSpent = timeSpentSeconds;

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
      subjectId: (bankQuestion?.subjectId || subjectId) as any,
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
    console.error('Practice submission failed.', err);
    res.status(500).json({ error: 'Practice submission failed.' });
  }
});

// POST /api/copilot/feedback
router.post('/feedback', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { interactionId, messageId, rating, comment } = req.body || {};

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
    const cleanComment = typeof comment === 'string' ? comment.trim().slice(0, 1000) : undefined;
    const updatedAt = new Date().toISOString();
    const docId = rawDocId.trim();

    const existingList = localCopilotFeedback.get(userId) || [];
    const filtered = existingList.filter((item) => item.id !== docId);
    filtered.unshift({
      id: docId,
      feedback: normalizedRating,
      ...(cleanComment ? { comment: cleanComment } : {}),
      updatedAt,
    });
    localCopilotFeedback.set(userId, filtered.slice(0, 100));

    if (adminDb) {
      try {
        await adminDb
          .collection('users').doc(userId)
          .collection('copilotHistory').doc(docId)
          .set(
            {
              feedback: normalizedRating,
              ...(cleanComment ? { comment: cleanComment } : {}),
              updatedAt,
            },
            { merge: true }
          );
      } catch (err: any) {
        console.warn('Firestore feedback write skipped:', err?.message);
      }
    }

    res.json({ success: true, feedback: normalizedRating });
  } catch (err: any) {
    console.error('Failed to save feedback.', err);
    res.status(500).json({ error: 'Failed to save feedback.' });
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
      const localFeedback = localCopilotFeedback.get(userId) || [];
      history = [
        ...localFeedback.map((f) => ({
          id: f.id,
          role: 'assistant',
          feedback: f.feedback,
          ...(f.comment ? { comment: f.comment } : {}),
          timestamp: f.updatedAt,
        })),
        ...convs.map((c) => ({
          id: c.id,
          role: 'assistant',
          title: c.title,
          mode: c.mode,
          timestamp: c.updatedAt,
        })),
      ];
    }

    res.json({ history });
  } catch (err: any) {
    console.error('Failed to fetch history.', err);
    res.status(500).json({ error: 'Failed to fetch history.' });
  }
});

export default router;
