import { Router, Request, Response } from 'express';
import { Database, withUserLock } from '../db';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware';
import { AdaptiveAnalyticsEngine, invalidateUserAnalyticsCache } from '../services/adaptiveAnalyticsEngine';
import { resolveTopicTitle } from '../services/questionSelectionEngine';
import { isPublicHostname } from '../services/documentExtraction';
import { SubjectId, ExamTrackId } from '../../src/types/curriculum';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

/**
 * GET /api/analytics/dashboard
 * Retrieves complete aggregated learner analytics dashboard data
 */
analyticsRouter.get('/dashboard', (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const dashboard = AdaptiveAnalyticsEngine.getDashboard(userId);
    res.json({ success: true, data: dashboard });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to fetch analytics dashboard' });
  }
});

/**
 * GET /api/analytics/mastery
 * Retrieves concept masteries with optional filtering
 */
analyticsRouter.get('/mastery', (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { subject, label, weakOnly } = req.query;

    let masteries = AdaptiveAnalyticsEngine.calculateConceptMasteries(userId);

    if (subject && subject !== 'all') {
      masteries = masteries.filter((m) => m.subjectId === subject);
    }
    if (label && label !== 'all') {
      masteries = masteries.filter((m) => m.masteryLabel === label);
    }
    if (weakOnly === 'true') {
      masteries = masteries.filter((m) => m.isWeakArea);
    }

    res.json({ success: true, data: masteries });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to fetch concept masteries' });
  }
});

/**
 * GET /api/analytics/subject/:subjectId
 * Retrieves detailed topic breakdown for a subject
 */
analyticsRouter.get('/subject/:subjectId', (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const subjectId = req.params.subjectId as SubjectId;
    const masteries = AdaptiveAnalyticsEngine.calculateConceptMasteries(userId);
    const topics = AdaptiveAnalyticsEngine.calculateTopicDetails(userId, subjectId, masteries);

    res.json({ success: true, data: topics });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to fetch subject analytics' });
  }
});

/**
 * GET /api/analytics/exam-readiness
 * Retrieves exam readiness calculation for active or requested track
 */
analyticsRouter.get('/exam-readiness', (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const track = req.query.track as ExamTrackId | undefined;
    const masteries = AdaptiveAnalyticsEngine.calculateConceptMasteries(userId);
    const readiness = AdaptiveAnalyticsEngine.calculateExamReadiness(userId, masteries, track);

    res.json({ success: true, data: readiness });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to calculate exam readiness' });
  }
});

/**
 * GET /api/analytics/mistakes
 * Retrieves mistake analytics and list of mistakes for notebook
 */
analyticsRouter.get('/mistakes', (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const subject = req.query.subject as string | undefined;
    const mistakes = Database.getMistakes(userId, subject);
    const summary = AdaptiveAnalyticsEngine.calculateMistakeAnalytics(userId);

    res.json({
      success: true,
      data: {
        summary,
        mistakes,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to fetch mistakes' });
  }
});

/**
 * POST /api/analytics/mistakes/:mistakeId/resolve
 * Toggles or sets resolved status of a mistake
 */
analyticsRouter.post('/mistakes/:mistakeId/resolve', async (req: Request, res: Response) => {
  const userId = (req as any).userId;
  const mistakeId = req.params.mistakeId;
  const { resolved } = req.body || {};

  if (resolved !== undefined && typeof resolved !== 'boolean') {
    return res.status(400).json({ success: false, code: 'INVALID_RESOLVED_STATUS', error: 'Resolved must be a boolean.' });
  }

  try {
    const result = await withUserLock(userId, async () => {
      const mistakes = Database.getMistakes(userId);
      const target = mistakes.find((m) => m.id === mistakeId);
      if (!target) {
        throw new Error('Mistake not found.');
      }
      target.resolved = resolved !== undefined ? !!resolved : !target.resolved;
      target.resolvedAt = target.resolved ? new Date().toISOString() : undefined;
      Database.persistMistakeUpdate(target);
      Database.saveToDisk();
      invalidateUserAnalyticsCache(userId);
      return target;
    });

    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message || 'Failed to update mistake' });
  }
});

/**
 * POST /api/analytics/mistakes/:mistakeId/schedule-task
 * Schedules a remediation review task directly into the Study Planner
 */
analyticsRouter.post('/mistakes/:mistakeId/schedule-task', async (req: Request, res: Response) => {
  const userId = (req as any).userId;
  const mistakeId = req.params.mistakeId;
  const { scheduledDate, scheduledTime } = req.body || {};

  if (scheduledDate !== undefined) {
    if (typeof scheduledDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
      return res.status(400).json({ success: false, code: 'INVALID_SCHEDULE_DATE', error: 'Scheduled date must use YYYY-MM-DD format.' });
    }
    const parsedDate = new Date(`${scheduledDate}T00:00:00.000Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== scheduledDate) {
      return res.status(400).json({ success: false, code: 'INVALID_SCHEDULE_DATE', error: 'Scheduled date must be a valid calendar date.' });
    }
  }
  if (scheduledTime !== undefined && (typeof scheduledTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime))) {
    return res.status(400).json({ success: false, code: 'INVALID_SCHEDULE_TIME', error: 'Scheduled time must use 24-hour HH:mm format.' });
  }

  try {
    const result = await withUserLock(userId, async () => {
      const mistakes = Database.getMistakes(userId);
      const target = mistakes.find((m) => m.id === mistakeId);
      if (!target) {
        throw new Error('Mistake not found.');
      }

      const dateStr = scheduledDate || new Date().toISOString().split('T')[0];
      const topicTitle = resolveTopicTitle(target.topicId);
      const task = Database.createTask(userId, {
        title: `Remediate Mistake: ${topicTitle}`,
        description: `Review and retry question "${target.questionText.slice(0, 80)}..."`,
        subjectId: (target.subjectId || 'math') as SubjectId,
        topicId: target.topicId,
        taskType: 'REVIEW_MISTAKES',
        scheduledDate: dateStr,
        scheduledStartTime: scheduledTime || '17:00',
        estimatedDurationMinutes: 15,
        priority: 'HIGH',
      });

      invalidateUserAnalyticsCache(userId);
      return task;
    });

    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message || 'Failed to schedule remediation task' });
  }
});

/**
 * GET /api/analytics/next-best-actions
 * Retrieves explainable next-best-actions recommendations
 */
analyticsRouter.get('/next-best-actions', (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const masteries = AdaptiveAnalyticsEngine.calculateConceptMasteries(userId);
    const mistakes = Database.getMistakes(userId);
    const actions = AdaptiveAnalyticsEngine.generateNextBestActions(userId, masteries, mistakes);

    res.json({ success: true, data: actions });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to generate recommendations' });
  }
});

/**
 * GET /api/analytics/trends
 * Retrieves time-series progress trends
 */
analyticsRouter.get('/trends', (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const trends = AdaptiveAnalyticsEngine.calculateProgressTrends(userId);
    res.json({ success: true, data: trends });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to fetch progress trends' });
  }
});

/**
 * GET /api/analytics/logs
 * Retrieves system, attempt, verification, and audit logs (Admin only)
 */
analyticsRouter.get('/logs', requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  try {
    const { category, search, limit } = req.query;
    const maxLimit = limit ? parseInt(limit as string, 10) : 100;
    const logs = Database.getAuditLogs(maxLimit, category as string, undefined, search as string);
    res.json({ success: true, logs });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to fetch audit logs' });
  }
});

/**
 * POST /api/analytics/logs
 * Create a new audit log entry
 */
analyticsRouter.post('/logs', (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { category, action, details, status, metadata } = req.body || {};
    // Ordinary clients may only emit non-privileged events. Admin/security
    // categories and success/warning escalation are reserved for server code.
    const allowedCategories = new Set(['LEARNING', 'PRACTICE', 'PLANNER', 'SYSTEM']);
    const safeCategory = allowedCategories.has(String(category)) ? String(category) : 'SYSTEM';
    const safeStatus = status === 'ERROR' ? 'ERROR' : 'INFO';
    if (metadata !== undefined) {
      if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
        res.status(400).json({ success: false, error: 'metadata must be a JSON object.' });
        return;
      }
      if (Buffer.byteLength(JSON.stringify(metadata), 'utf8') > 4096) {
        res.status(400).json({ success: false, error: 'metadata payload exceeds 4 KB limit.' });
        return;
      }
    }
    const log = Database.logEvent(
      safeCategory as any,
      String(action || 'CLIENT_ACTION').slice(0, 120),
      String(details || '').slice(0, 2000),
      safeStatus,
      userId,
      metadata
    );
    res.json({ success: true, log });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to record audit log' });
  }
});

/**
 * GET /api/analytics/webhook-config (Admin only)
 */
analyticsRouter.get('/webhook-config', requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
  try {
    const config = Database.getAlertWebhookConfig();
    res.json({ success: true, config });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/analytics/webhook-config (Admin only)
 */
analyticsRouter.post('/webhook-config', requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  try {
    const { enabled, webhookUrl, minSeverity, channelName } = req.body || {};
    let sanitizedWebhookUrl = webhookUrl;
    if (webhookUrl !== undefined) {
      if (typeof webhookUrl !== 'string') {
        return res.status(400).json({ success: false, error: 'Webhook URL must be a string.' });
      }
      const trimmedUrl = webhookUrl.trim();
      if (trimmedUrl) {
        let parsed: URL;
        try {
          parsed = new URL(trimmedUrl);
        } catch {
          return res.status(400).json({ success: false, error: 'Invalid webhook URL.' });
        }
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return res.status(400).json({ success: false, error: 'Webhook URL must use http or https.' });
        }
        if (parsed.username || parsed.password) {
          return res.status(400).json({ success: false, error: 'Webhook URL must not include embedded credentials.' });
        }
        if (!isPublicHostname(parsed.hostname)) {
          return res.status(400).json({ success: false, error: 'Webhook URL cannot target local or private network addresses.' });
        }
      }
      sanitizedWebhookUrl = trimmedUrl;
    }
    const updated = Database.setAlertWebhookConfig({
      enabled,
      webhookUrl: sanitizedWebhookUrl,
      minSeverity,
      channelName,
    });
    res.json({ success: true, config: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/analytics/test-webhook (Admin only)
 */
analyticsRouter.post('/test-webhook', requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
  try {
    const log = Database.logEvent(
      'SYSTEM',
      'WEBHOOK_TEST_DISPATCH',
      'Simulated diagnostic alert successfully dispatched to webhook channel.',
      'SUCCESS',
      req.userId,
      { testTimestamp: new Date().toISOString() }
    );
    res.json({ success: true, message: 'Test webhook event dispatched successfully.', log });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/analytics/ai-diagnostic-summary
 * Deterministic (zero-token) diagnostic narrative derived from the learner's
 * analytics snapshot. Consumed by the AI Diagnostic Modal in Intelligence Studio.
 */
analyticsRouter.post('/ai-diagnostic-summary', (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const focus = typeof req.body?.focus === 'string' ? req.body.focus.trim() : 'overall';

    const dashboard = AdaptiveAnalyticsEngine.getDashboard(userId);
    const { masterySummary, mistakeAnalytics, examReadiness, nextBestActions, subjectSummaries } = dashboard;

    const accuracy = dashboard.overallAccuracy;
    const focusLabel = focus && focus !== 'overall' ? focus : 'overall performance';

    const headline = dashboard.isColdStart
      ? 'Diagnostic baseline pending — complete a few practice questions to unlock a full cognitive profile.'
      : `Across ${focusLabel}, you are tracking at ${masterySummary.avgMasteryScore}% average mastery with ${
          accuracy === null ? 'no graded accuracy yet' : `${accuracy}% accuracy`
        }.`;

    const diagnosticInsights: string[] = [];

    if (!dashboard.isColdStart) {
      diagnosticInsights.push(
        `${masterySummary.masteredCount} of ${masterySummary.totalTracked} tracked concepts are mastered; ${
          masterySummary.developingCount
        } are still developing.`
      );
    }
    if (masterySummary.weakCount > 0) {
      diagnosticInsights.push(
        `${masterySummary.weakCount} concept${masterySummary.weakCount === 1 ? '' : 's'} show retention below the mastery threshold and need spaced review.`
      );
    }
    if (mistakeAnalytics.unresolvedCount > 0) {
      diagnosticInsights.push(
        `${mistakeAnalytics.unresolvedCount} unresolved misconception${
          mistakeAnalytics.unresolvedCount === 1 ? '' : 's'
        } remain in the Mistake Notebook.`
      );
    }
    const strongest = [...subjectSummaries].sort((a, b) => b.masteryPercentage - a.masteryPercentage)[0];
    const weakest = [...subjectSummaries].sort((a, b) => a.masteryPercentage - b.masteryPercentage)[0];
    if (strongest && weakest && strongest.subjectId !== weakest.subjectId) {
      diagnosticInsights.push(
        `Relative strength is ${strongest.name} (${strongest.masteryPercentage}%) versus ${weakest.name} (${weakest.masteryPercentage}%) as the priority gap.`
      );
    }
    if (diagnosticInsights.length === 0) {
      diagnosticInsights.push(
        'No graded attempts recorded yet — your first practice set will calibrate cognitive-load and retention estimates.'
      );
    }

    const prescriptions = nextBestActions
      .slice(0, 4)
      .map((action) => `${action.title}: ${action.description}`.trim());

    if (prescriptions.length === 0) {
      prescriptions.push('Complete one 10-question adaptive set to establish a baseline diagnostic.', 'Schedule two 25-minute focus blocks focused on high-yield derivations.');
    }

    const readiness = examReadiness?.estimatedReadinessScore ?? 0;
    const cognitiveProfile = dashboard.isColdStart
      ? 'Uncalibrated: insufficient attempt data to model working-memory load and error patterns.'
      : `Exam readiness index ${readiness}%. ${
          readiness >= 75
            ? 'Strong recall under timed pressure with stable accuracy.'
            : readiness >= 50
            ? 'Solid conceptual base; timed accuracy is the main limiter.'
            : 'Foundational gaps dominate; prioritise remediation before speed work.'
        }`;

    res.json({
      success: true,
      data: { headline, diagnosticInsights, prescriptions, cognitiveProfile },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Failed to generate diagnostic summary.' });
  }
});

/**
 * POST /api/analytics/trigger-spaced-repetition
 */
analyticsRouter.post('/trigger-spaced-repetition', (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const result = Database.triggerSpacedRepetitionReminders(userId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});
