import { Router, Request, Response } from 'express';
import { Database, withUserLock } from '../db';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware';
import { PlannerEngine } from '../services/plannerEngine';
import { PlanGenerationInput, StudyPlan, StudyTask, StudyGoal } from '../../src/types/planner';
import { AiStudyPolicyError, assertStudyQueryAllowed } from '../services/studyGuardrail';

const router = Router();

// Ensure all planner routes require an authenticated user
router.use(requireAuth);

function resolveUserId(req: Request): string {
  const authReq = req as AuthenticatedRequest;
  if (!authReq.userId) {
    throw new Error('Authentication required.');
  }
  return authReq.userId;
}

const VALID_DAYS_OF_WEEK = new Set(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
const VALID_SUBJECT_IDS = new Set(['math', 'cs', 'physics', 'chemistry', 'biology', 'english', 'data_science']);
const VALID_TASK_TYPES = new Set([
  'LEARN_CONCEPT',
  'READ_NOTES',
  'PRACTICE_QUESTIONS',
  'REVIEW_MISTAKES',
  'REVISION',
  'FLASHCARDS',
  'QUIZ',
  'WORKSHEET',
  'MIND_MAP',
  'CREATOR_RESOURCE_REVIEW',
  'MENTORSHIP_TASK',
]);
const VALID_TASK_PRIORITIES = new Set(['LOW', 'NORMAL', 'HIGH', 'CRITICAL']);
const VALID_TASK_STATUSES = new Set(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'RESCHEDULED']);
const VALID_GOAL_STATUSES = new Set(['ACTIVE', 'COMPLETED', 'PAUSED', 'ARCHIVED']);

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function isValidPlannerDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function isValidPlannerTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
function validateGoalPayload(value: unknown, partial = false, existingGoal?: StudyGoal | null): string | null {
  if (!isRecord(value)) return 'Goal payload must be an object.';
  if (value.title !== undefined && (typeof value.title !== 'string' || !value.title.trim() || value.title.length > 160)) return 'Goal title must be a non-empty string of at most 160 characters.';
  if (!partial && value.title === undefined) return 'Goal title is required.';
  for (const key of ['startDate', 'deadline']) {
    if (value[key] !== undefined && !isValidPlannerDate(value[key])) return `Goal ${key} must be a valid YYYY-MM-DD date.`;
    if (!partial && value[key] === undefined) return `Goal ${key} is required.`;
  }
  const effectiveStart = (value.startDate as string | undefined) ?? existingGoal?.startDate;
  const effectiveDeadline = (value.deadline as string | undefined) ?? existingGoal?.deadline;
  if (effectiveStart && effectiveDeadline && isValidPlannerDate(effectiveStart) && isValidPlannerDate(effectiveDeadline)) {
    if (effectiveDeadline < effectiveStart) {
      return 'Goal deadline must be on or after startDate.';
    }
  }
  if (value.subjects !== undefined && (!Array.isArray(value.subjects) || value.subjects.length === 0 || value.subjects.length > 20 || value.subjects.some((item: unknown) => typeof item !== 'string' || !item.trim()))) return 'Goal subjects must be a non-empty array of at most 20 subject IDs.';
  if (!partial && value.subjects === undefined) return 'Goal subjects are required.';
  if (value.topics !== undefined && (!Array.isArray(value.topics) || value.topics.length > 200 || value.topics.some((item: unknown) => typeof item !== 'string' || item.length > 160))) return 'Goal topics must be an array of at most 200 short strings.';
  if (value.description !== undefined && (typeof value.description !== 'string' || value.description.length > 4000)) return 'Goal description must be a string of at most 4000 characters.';
  if (value.progressPercent !== undefined && (typeof value.progressPercent !== 'number' || !Number.isFinite(value.progressPercent) || value.progressPercent < 0 || value.progressPercent > 100)) return 'Goal progress must be between 0 and 100.';
  if (value.status !== undefined && (typeof value.status !== 'string' || !VALID_GOAL_STATUSES.has(value.status))) return 'Goal status must be ACTIVE, COMPLETED, PAUSED, or ARCHIVED.';
  return null;
}
function validateTaskPayload(value: unknown, partial = false, existingTask?: StudyTask | null): string | null {
  if (!isRecord(value)) return 'Task payload must be an object.';
  if (value.title !== undefined && (typeof value.title !== 'string' || !value.title.trim() || value.title.length > 200)) return 'Task title must be a non-empty string of at most 200 characters.';
  if (!partial && value.title === undefined) return 'Task title is required.';
  if (value.description !== undefined && (typeof value.description !== 'string' || value.description.length > 4000)) return 'Task description must be a string of at most 4000 characters.';
  if (value.scheduledDate !== undefined && !isValidPlannerDate(value.scheduledDate)) return 'Task scheduledDate must be a valid YYYY-MM-DD date.';
  if (!partial && value.scheduledDate === undefined) return 'Task scheduledDate is required.';
  for (const key of ['scheduledStartTime', 'scheduledEndTime']) if (value[key] !== undefined && !isValidPlannerTime(value[key])) return `Task ${key} must use 24-hour HH:mm format.`;
  if (value.scheduledStartTime !== undefined && value.scheduledEndTime !== undefined) {
    if (value.scheduledEndTime <= value.scheduledStartTime) {
      return 'Task scheduledEndTime must be strictly after scheduledStartTime.';
    }
  } else if (partial && existingTask) {
    const startT = value.scheduledStartTime !== undefined ? value.scheduledStartTime : existingTask.scheduledStartTime;
    const endT = value.scheduledEndTime !== undefined ? value.scheduledEndTime : existingTask.scheduledEndTime;
    if (
      (value.scheduledStartTime !== undefined && value.scheduledEndTime === undefined && endT && endT <= startT!) ||
      (value.scheduledEndTime !== undefined && value.scheduledStartTime === undefined && startT && endT! <= startT)
    ) {
      return 'Task scheduledEndTime must be strictly after scheduledStartTime.';
    }
  }
  if (value.subjectId !== undefined && (typeof value.subjectId !== 'string' || !VALID_SUBJECT_IDS.has(value.subjectId))) return 'Task subjectId must be a valid curriculum subject.';
  if (value.taskType !== undefined && (typeof value.taskType !== 'string' || !VALID_TASK_TYPES.has(value.taskType))) return 'Task taskType is invalid.';
  if (value.priority !== undefined && (typeof value.priority !== 'string' || !VALID_TASK_PRIORITIES.has(value.priority))) return 'Task priority must be LOW, NORMAL, HIGH, or CRITICAL.';
  if (value.status !== undefined && (typeof value.status !== 'string' || !VALID_TASK_STATUSES.has(value.status))) return 'Task status is invalid.';
  if (value.estimatedDurationMinutes !== undefined && (typeof value.estimatedDurationMinutes !== 'number' || !Number.isInteger(value.estimatedDurationMinutes) || value.estimatedDurationMinutes < 1 || value.estimatedDurationMinutes > 1440)) return 'Task duration must be an integer between 1 and 1440 minutes.';
  if (value.practiceQuestionCount !== undefined && (typeof value.practiceQuestionCount !== 'number' || !Number.isInteger(value.practiceQuestionCount) || value.practiceQuestionCount < 0 || value.practiceQuestionCount > 50)) return 'Task practiceQuestionCount must be an integer between 0 and 50.';
  if (value.manualProgress !== undefined && (typeof value.manualProgress !== 'number' || !Number.isFinite(value.manualProgress) || value.manualProgress < 0 || value.manualProgress > 100)) return 'Task manualProgress must be between 0 and 100.';
  if (value.measuredProgress !== undefined && (typeof value.measuredProgress !== 'number' || !Number.isFinite(value.measuredProgress) || value.measuredProgress < 0 || value.measuredProgress > 100)) return 'Task measuredProgress must be between 0 and 100.';
  return null;
}

function validateScheduleSettingsPayload(value: unknown, current?: { preferredStartTime?: string; preferredEndTime?: string }): string | null {
  if (!isRecord(value)) return 'Schedule settings payload must be an object.';
  if (value.availableDays !== undefined) {
    if (
      !Array.isArray(value.availableDays) ||
      value.availableDays.length === 0 ||
      value.availableDays.length > 7 ||
      value.availableDays.some((d: unknown) => typeof d !== 'string' || !VALID_DAYS_OF_WEEK.has(d))
    ) {
      return 'availableDays must be a non-empty array of valid weekday codes (mon..sun).';
    }
  }
  if (
    value.dailyAvailableMinutes !== undefined &&
    (typeof value.dailyAvailableMinutes !== 'number' ||
      !Number.isInteger(value.dailyAvailableMinutes) ||
      value.dailyAvailableMinutes < 15 ||
      value.dailyAvailableMinutes > 960)
  ) {
    return 'dailyAvailableMinutes must be an integer between 15 and 960.';
  }
  if (value.preferredStartTime !== undefined && !isValidPlannerTime(value.preferredStartTime)) {
    return 'preferredStartTime must use 24-hour HH:mm format.';
  }
  if (value.preferredEndTime !== undefined && !isValidPlannerTime(value.preferredEndTime)) {
    return 'preferredEndTime must use 24-hour HH:mm format.';
  }
  const effectiveStart = (value.preferredStartTime as string | undefined) ?? current?.preferredStartTime;
  const effectiveEnd = (value.preferredEndTime as string | undefined) ?? current?.preferredEndTime;
  if (effectiveStart && effectiveEnd && isValidPlannerTime(effectiveStart) && isValidPlannerTime(effectiveEnd)) {
    if (effectiveEnd <= effectiveStart) {
      return 'preferredEndTime must be strictly after preferredStartTime.';
    }
  }
  if (
    value.preferredSessionLength !== undefined &&
    (typeof value.preferredSessionLength !== 'number' ||
      !Number.isInteger(value.preferredSessionLength) ||
      value.preferredSessionLength < 10 ||
      value.preferredSessionLength > 240)
  ) {
    return 'preferredSessionLength must be an integer between 10 and 240 minutes.';
  }
  if (
    value.breakDurationMinutes !== undefined &&
    (typeof value.breakDurationMinutes !== 'number' ||
      !Number.isInteger(value.breakDurationMinutes) ||
      value.breakDurationMinutes < 0 ||
      value.breakDurationMinutes > 120)
  ) {
    return 'breakDurationMinutes must be an integer between 0 and 120 minutes.';
  }
  if (
    value.reminderMinutesBefore !== undefined &&
    (typeof value.reminderMinutesBefore !== 'number' ||
      !Number.isInteger(value.reminderMinutesBefore) ||
      value.reminderMinutesBefore < 0 ||
      value.reminderMinutesBefore > 1440)
  ) {
    return 'reminderMinutesBefore must be an integer between 0 and 1440 minutes.';
  }
  if (value.autoRescheduleMissed !== undefined && typeof value.autoRescheduleMissed !== 'boolean') {
    return 'autoRescheduleMissed must be a boolean.';
  }
  if (value.reminderNotifications !== undefined && typeof value.reminderNotifications !== 'boolean') {
    return 'reminderNotifications must be a boolean.';
  }
  if (value.targetExamTrack !== undefined && (typeof value.targetExamTrack !== 'string' || value.targetExamTrack.length > 160)) {
    return 'targetExamTrack must be a string of at most 160 characters.';
  }
  if (value.unavailablePeriods !== undefined) {
    if (!Array.isArray(value.unavailablePeriods) || value.unavailablePeriods.length > 50) {
      return 'unavailablePeriods must be an array of at most 50 blackout ranges.';
    }
    for (const period of value.unavailablePeriods) {
      if (!isRecord(period)) return 'Each unavailablePeriod must be an object.';
      if (!isValidPlannerDate(period.startDate) || !isValidPlannerDate(period.endDate)) {
        return 'Each unavailablePeriod must have valid YYYY-MM-DD startDate and endDate.';
      }
      if (period.endDate < period.startDate) {
        return 'unavailablePeriod endDate must be on or after startDate.';
      }
      if (period.reason !== undefined && (typeof period.reason !== 'string' || period.reason.length > 200)) {
        return 'unavailablePeriod reason must be at most 200 characters.';
      }
    }
  }
  return null;
}

function escapeIcsValue(raw: string): string {
  return String(raw || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsLocalDateTime(dateStr: string, timeStr: string): string {
  const cleanDate = dateStr.replace(/-/g, '');
  const cleanTime = `${timeStr.replace(/:/g, '')}00`;
  return `${cleanDate}T${cleanTime}`;
}

function addMinutesClamped(timeStr: string, durationMinutes: number): string {
  const [h, m] = timeStr.split(':').map(Number);
  const startTotal = (Number.isFinite(h) ? h : 17) * 60 + (Number.isFinite(m) ? m : 30);
  const endTotal = Math.min(23 * 60 + 59, Math.max(startTotal + 1, startTotal + durationMinutes));
  return `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
}

// -------------------------------------------------------------
// 1. OVERVIEW & COMPLETE PLANNER STATE
// -------------------------------------------------------------

// GET /api/planner/overview
router.get('/overview', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const activeData = Database.getActivePlan(userId);
    const analytics = Database.getPlannerAnalytics(userId);
    const conflicts = Database.detectScheduleConflicts(userId);
    const recommendations = Database.getPlannerAdaptRecommendations(userId);

    res.json({
      plan: activeData.plan,
      tasks: activeData.tasks,
      goals: activeData.goals,
      settings: activeData.scheduleSettings,
      analytics,
      conflicts,
      recommendations,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch planner overview.' });
  }
});

// -------------------------------------------------------------
// 2. PLAN CREATION, AI GENERATION & VERSION CONTROL
// -------------------------------------------------------------

// GET /api/planner/plan
router.get('/plan', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const activeData = Database.getActivePlan(userId);
    res.json(activeData);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch plan.' });
  }
});

// Alias: GET /api/planner/active
router.get('/active', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const activeData = Database.getActivePlan(userId);
    res.json(activeData);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch active plan.' });
  }
});

// POST /api/planner/plan (Manual plan creation)
router.post('/plan', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'A valid plan payload is required.' });
      return;
    }
    const { plan, tasks, goal } = req.body;
    if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
      res.status(400).json({ error: 'plan object is required.' });
      return;
    }
    if (plan.startDate !== undefined && !isValidPlannerDate(plan.startDate)) {
      res.status(400).json({ error: 'plan.startDate must be a valid YYYY-MM-DD date.', code: 'INVALID_PLAN' });
      return;
    }
    if (plan.targetEndDate !== undefined && !isValidPlannerDate(plan.targetEndDate)) {
      res.status(400).json({ error: 'plan.targetEndDate must be a valid YYYY-MM-DD date.', code: 'INVALID_PLAN' });
      return;
    }
    if (plan.startDate && plan.targetEndDate && plan.targetEndDate < plan.startDate) {
      res.status(400).json({ error: 'plan.targetEndDate must be on or after plan.startDate.', code: 'INVALID_PLAN' });
      return;
    }
    if (tasks !== undefined && !Array.isArray(tasks)) {
      res.status(400).json({ error: 'tasks must be an array when provided.' });
      return;
    }
    if (Array.isArray(tasks)) {
      if (tasks.length > 500) {
        res.status(400).json({ error: 'Cannot create more than 500 tasks in a single plan.', code: 'INVALID_PLAN' });
        return;
      }
      for (const t of tasks) {
        const taskErr = validateTaskPayload(t, true);
        if (taskErr) {
          res.status(400).json({ error: taskErr, code: 'INVALID_TASK' });
          return;
        }
      }
    }
    if (goal !== undefined && (!goal || typeof goal !== 'object' || Array.isArray(goal))) {
      res.status(400).json({ error: 'goal must be an object when provided.' });
      return;
    }
    if (goal) {
      const goalErr = validateGoalPayload(goal, true);
      if (goalErr) {
        res.status(400).json({ error: goalErr, code: 'INVALID_GOAL' });
        return;
      }
    }

    const result = await withUserLock(userId, async () => {
      let createdGoal: StudyGoal | null = null;
      if (goal) {
        createdGoal = Database.createGoal(userId, goal);
      }

      const planData = {
        ...plan,
        goalIds: createdGoal ? [createdGoal.id, ...(plan.goalIds || [])] : plan.goalIds,
      };
      const tasksWithGoal = createdGoal && Array.isArray(tasks)
        ? tasks.map((t: Partial<StudyTask>) => ({ ...t, goalId: t.goalId || createdGoal!.id }))
        : tasks;

      return Database.createPlan(userId, planData, tasksWithGoal);
    });

    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to create plan.' });
  }
});

// POST /api/planner/identify-topics (Identify top topics & subtopics per subject)
router.post('/identify-topics', async (req: Request, res: Response) => {
  try {
    resolveUserId(req);
    const { subjects, targetExamTrack, customFocus } = req.body || {};
    const result = await PlannerEngine.identifyTopTopics(subjects, targetExamTrack, customFocus);
    res.json(result);
  } catch (err: any) {
    const status = err instanceof AiStudyPolicyError || err?.statusCode === 403 ? 403 : 400;
    res.status(status).json({ error: err.message || 'Failed to identify topics.', ...(err?.code ? { code: err.code } : {}) });
  }
});

// POST /api/planner/generate-ai (Preview AI-assisted plan)
router.post('/generate-ai', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const raw = isRecord(req.body) ? req.body : {};
    if (raw.targetDate !== undefined && !isValidPlannerDate(raw.targetDate)) {
      res.status(400).json({ error: 'targetDate must be a valid YYYY-MM-DD date.', code: 'INVALID_PLAN_INPUT' });
      return;
    }
    if (raw.preferredStartTime !== undefined && !isValidPlannerTime(raw.preferredStartTime)) {
      res.status(400).json({ error: 'preferredStartTime must use 24-hour HH:mm format.', code: 'INVALID_PLAN_INPUT' });
      return;
    }

    const defaultTargetDate = new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10);
    const resolvedSubjects = Array.isArray(raw.subjects) && raw.subjects.length > 0
      ? raw.subjects
      : typeof raw.subject === 'string' && VALID_SUBJECT_IDS.has(raw.subject)
      ? [raw.subject]
      : ['math', 'cs'];
    const resolvedDailyMinutes = typeof raw.dailyAvailableMinutes === 'number' && Number.isFinite(raw.dailyAvailableMinutes)
      ? Math.min(480, Math.max(20, Math.round(raw.dailyAvailableMinutes)))
      : typeof raw.hoursPerWeek === 'number' && Number.isFinite(raw.hoursPerWeek)
      ? Math.min(480, Math.max(20, Math.round((raw.hoursPerWeek * 60) / 6)))
      : 120;

    const input: PlanGenerationInput = {
      goalTitle: typeof raw.goalTitle === 'string' && raw.goalTitle.trim()
        ? raw.goalTitle.trim()
        : typeof raw.goal === 'string' && raw.goal.trim()
        ? raw.goal.trim()
        : 'STEM Mastery Sprint',
      targetExamTrack: typeof raw.targetExamTrack === 'string' && raw.targetExamTrack.trim()
        ? raw.targetExamTrack.trim()
        : 'Advanced STEM Mastery',
      subjects: resolvedSubjects as any,
      targetDate: typeof raw.targetDate === 'string' ? raw.targetDate : defaultTargetDate,
      dailyAvailableMinutes: resolvedDailyMinutes,
      preferredStartTime: typeof raw.preferredStartTime === 'string' ? raw.preferredStartTime : '17:30',
      availableDays: Array.isArray(raw.availableDays) && raw.availableDays.length > 0
        ? raw.availableDays
        : ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
      preferredSessionLength: typeof raw.preferredSessionLength === 'number' && Number.isFinite(raw.preferredSessionLength)
        ? Math.min(120, Math.max(20, Math.round(raw.preferredSessionLength)))
        : 45,
      priorityTopics: Array.isArray(raw.priorityTopics) ? raw.priorityTopics : undefined,
      identifiedTopicGroups: Array.isArray(raw.identifiedTopicGroups) ? raw.identifiedTopicGroups : undefined,
      includeWeakMistakeRemediation: raw.includeWeakMistakeRemediation !== false,
      includeSpacedRevision: raw.includeSpacedRevision !== false,
      customPrompt: typeof raw.customPrompt === 'string' ? raw.customPrompt : undefined,
    };

    assertStudyQueryAllowed([
      input.goalTitle,
      input.targetExamTrack,
      input.customPrompt,
      ...(Array.isArray(input.subjects) ? input.subjects.map(String) : []),
      ...(Array.isArray(input.priorityTopics) ? input.priorityTopics.map(String) : []),
    ]);

    Database.checkAndIncrementAiPlanQuota(userId);

    const preview = await PlannerEngine.generateAiPlan(userId, input);
    res.json(preview);
  } catch (err: any) {
    const status = err instanceof AiStudyPolicyError || err?.statusCode === 403 ? 403 : err?.statusCode === 429 || err?.statusCode === 402 ? err.statusCode : 400;
    res.status(status).json({ error: err.message || 'Failed to generate AI plan.', ...(err?.code ? { code: err.code } : {}) });
  }
});

// POST /api/planner/apply-generated (Commit generated plan)
router.post('/apply-generated', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const body = isRecord(req.body?.generatedPlan) ? req.body.generatedPlan : req.body;
    const { plan, tasks, goal } = isRecord(body) ? body : ({} as Record<string, any>);

    if (!isRecord(plan)) {
      res.status(400).json({ error: 'Missing plan payload in request body.' });
      return;
    }
    if (plan.startDate !== undefined && !isValidPlannerDate(plan.startDate)) {
      res.status(400).json({ error: 'plan.startDate must be a valid YYYY-MM-DD date.', code: 'INVALID_PLAN' });
      return;
    }
    if (plan.targetEndDate !== undefined && !isValidPlannerDate(plan.targetEndDate)) {
      res.status(400).json({ error: 'plan.targetEndDate must be a valid YYYY-MM-DD date.', code: 'INVALID_PLAN' });
      return;
    }
    if (Array.isArray(tasks)) {
      for (const t of tasks) {
        const taskErr = validateTaskPayload(t, true);
        if (taskErr) {
          res.status(400).json({ error: taskErr, code: 'INVALID_TASK' });
          return;
        }
      }
    }

    const result = await withUserLock(userId, async () => {
      let createdGoal: StudyGoal | null = null;
      if (isRecord(goal) && Object.keys(goal).length > 0) {
        const goalErr = validateGoalPayload(goal, true);
        if (goalErr) {
          const invalidErr = new Error(goalErr);
          (invalidErr as any).statusCode = 400;
          throw invalidErr;
        }
        createdGoal = Database.createGoal(userId, goal);
      }

      const planData = {
        ...plan,
        goalIds: createdGoal ? [createdGoal.id] : plan.goalIds || [],
      };
      const tasksWithGoal = createdGoal && Array.isArray(tasks)
        ? tasks.map((t: Partial<StudyTask>) => ({ ...t, goalId: t.goalId || createdGoal!.id }))
        : (tasks || []);

      return Database.createPlan(userId, planData, tasksWithGoal);
    });

    res.status(201).json(result);
  } catch (err: any) {
    const status = err?.statusCode === 400 ? 400 : 500;
    res.status(status).json({ error: err.message || 'Failed to apply generated plan.' });
  }
});

// GET /api/planner/versions/:planId
router.get('/versions/:planId', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { planId } = req.params;
    const versions = Database.getPlanVersions(userId, planId);
    res.json({ versions });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to get plan versions.' });
  }
});

// POST /api/planner/versions/:planId/rollback/:versionId
router.post('/versions/:planId/rollback/:versionId', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { planId, versionId } = req.params;

    const result = await withUserLock(userId, async () => {
      return Database.rollbackPlanVersion(userId, planId, versionId);
    });

    if (!result) {
      res.status(404).json({ error: 'Version not found or rollback failed.' });
      return;
    }

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to rollback version.' });
  }
});

// -------------------------------------------------------------
// 3. GOALS MANAGEMENT
// -------------------------------------------------------------

// GET /api/planner/goals
router.get('/goals', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const goals = Database.listGoals(userId);
    res.json({ goals });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to list goals.' });
  }
});

// POST /api/planner/goals
router.post('/goals', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const goalData = req.body;
    const validationError = validateGoalPayload(goalData);
    if (validationError) return res.status(400).json({ error: validationError, code: 'INVALID_GOAL' });

    const goal = await withUserLock(userId, async () => {
      return Database.createGoal(userId, goalData);
    });

    res.status(201).json({ goal });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to create goal.' });
  }
});

// PATCH /api/planner/goals/:id
router.patch('/goals/:id', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { id } = req.params;
    const updates = req.body;
    const existingGoal = Database.getGoal(userId, id);
    const validationError = validateGoalPayload(updates, true, existingGoal);
    if (validationError) return res.status(400).json({ error: validationError, code: 'INVALID_GOAL' });
    if (!existingGoal) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }

    const goal = await withUserLock(userId, async () => {
      return Database.updateGoal(userId, id, updates);
    });

    if (!goal) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }

    res.json({ goal });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update goal.' });
  }
});

// DELETE /api/planner/goals/:id
router.delete('/goals/:id', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { id } = req.params;

    const success = await withUserLock(userId, async () => {
      return Database.deleteGoal(userId, id);
    });

    if (!success) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete goal.' });
  }
});

// -------------------------------------------------------------
// 4. TASKS MANAGEMENT & RESCHEDULING
// -------------------------------------------------------------

// GET /api/planner/tasks
router.get('/tasks', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { date, startDate, endDate, subjectId, status, goalId, planId } = req.query;

    const tasks = Database.listTasks(userId, {
      date: date as string,
      startDate: startDate as string,
      endDate: endDate as string,
      subjectId: subjectId as string,
      status: status as string,
      goalId: goalId as string,
      planId: planId as string,
    });

    res.json({ tasks });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to list tasks.' });
  }
});

// POST /api/planner/tasks
router.post('/tasks', async (req: Request, res: Response) => {
  console.log('[PlannerRoutes] POST /tasks received');
  try {
    const userId = resolveUserId(req);
    const taskData = req.body;
    const validationError = validateTaskPayload(taskData);
    if (validationError) return res.status(400).json({ error: validationError, code: 'INVALID_TASK' });

    const task = await withUserLock(userId, async () => {
      return Database.createTask(userId, taskData);
    });

    res.status(201).json({ task });
  } catch (err: any) {
    console.error('[PlannerRoutes] POST /tasks error:', err);
    res.status(500).json({ error: err.message || 'Failed to create task.' });
  }
});

// PATCH /api/planner/tasks/:id
router.patch('/tasks/:id', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { id } = req.params;
    const updates = req.body;
    const existingTask = Database.getTask(userId, id);
    const validationError = validateTaskPayload(updates, true, existingTask);
    if (validationError) return res.status(400).json({ error: validationError, code: 'INVALID_TASK' });
    if (!existingTask) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    const task = await withUserLock(userId, async () => {
      return Database.updateTask(userId, id, updates);
    });

    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    res.json({ task });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update task.' });
  }
});

// DELETE /api/planner/tasks/:id
router.delete('/tasks/:id', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { id } = req.params;

    const success = await withUserLock(userId, async () => {
      return Database.deleteTask(userId, id);
    });

    if (!success) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete task.' });
  }
});

// POST /api/planner/tasks/:id/reschedule
router.post('/tasks/:id/reschedule', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { id } = req.params;
    const { newDate, newStartTime, newEndTime } = req.body || {};
    if (!isValidPlannerDate(newDate) || (newStartTime !== undefined && !isValidPlannerTime(newStartTime)) || (newEndTime !== undefined && !isValidPlannerTime(newEndTime)) || (newStartTime && newEndTime && newEndTime <= newStartTime)) {
      res.status(400).json({ error: 'Provide a valid date and optional 24-hour start/end times with end after start.', code: 'INVALID_TASK_SCHEDULE' });
      return;
    }

    if (!newDate) {
      res.status(400).json({ error: 'newDate is required.' });
      return;
    }

    const task = await withUserLock(userId, async () => {
      return Database.rescheduleTask(userId, id, newDate, newStartTime, newEndTime);
    });

    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    res.json({ task });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to reschedule task.' });
  }
});

// POST /api/planner/tasks/batch-reschedule-missed
router.post('/tasks/batch-reschedule-missed', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { targetDate } = req.body || {};
    const todayStr = new Date().toISOString().slice(0, 10);
    if (targetDate !== undefined) {
      if (!isValidPlannerDate(targetDate) || targetDate < todayStr) {
        res.status(400).json({ error: 'targetDate must be a valid YYYY-MM-DD date on or after today.', code: 'INVALID_TASK_SCHEDULE' });
        return;
      }
    }

    const result = await withUserLock(userId, async () => {
      return Database.batchRescheduleMissedTasks(userId, targetDate);
    });

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to batch reschedule missed tasks.' });
  }
});

// Alias: POST /api/planner/reschedule-missed
router.post('/reschedule-missed', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { targetDate } = req.body || {};
    const todayStr = new Date().toISOString().slice(0, 10);
    if (targetDate !== undefined) {
      if (!isValidPlannerDate(targetDate) || targetDate < todayStr) {
        res.status(400).json({ error: 'targetDate must be a valid YYYY-MM-DD date on or after today.', code: 'INVALID_TASK_SCHEDULE' });
        return;
      }
    }

    const result = await withUserLock(userId, async () => {
      return Database.batchRescheduleMissedTasks(userId, targetDate);
    });

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to batch reschedule missed tasks.' });
  }
});

// -------------------------------------------------------------
// 5. SCHEDULE SETTINGS, ANALYTICS, REMINDERS & CALENDAR SYNC
// -------------------------------------------------------------

// GET /api/planner/settings
router.get('/settings', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const settings = Database.getScheduleSettings(userId);
    res.json({ settings });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to get settings.' });
  }
});

// PUT /api/planner/settings
router.put('/settings', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const updates = req.body;
    const current = Database.getScheduleSettings(userId);
    const validationErr = validateScheduleSettingsPayload(updates, current);
    if (validationErr) {
      res.status(400).json({ error: validationErr, code: 'INVALID_SETTINGS' });
      return;
    }

    const settings = await withUserLock(userId, async () => {
      return Database.updateScheduleSettings(userId, updates);
    });

    res.json({ settings });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update settings.' });
  }
});

// GET /api/planner/reminders - Active reminders for upcoming scheduled tasks & mentorship sessions
router.get('/reminders', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const settings = Database.getScheduleSettings(userId);
    if (!settings.reminderNotifications) {
      res.json({ enabled: false, reminderMinutesBefore: settings.reminderMinutesBefore, reminders: [] });
      return;
    }

    const nowMs = Date.now();
    const todayStr = new Date(nowMs).toISOString().slice(0, 10);
    const tomorrowStr = new Date(nowMs + 86400000).toISOString().slice(0, 10);
    const leadMinutes = settings.reminderMinutesBefore ?? 15;

    const tasks = Database.listTasks(userId, { startDate: todayStr, endDate: tomorrowStr }).filter(
      (t) => t.status !== 'COMPLETED' && t.status !== 'SKIPPED'
    );
    const mentorshipSessions = Database.listMentorshipSessions(userId).filter(
      (s) => s.status === 'SCHEDULED' && s.scheduledDate >= todayStr && s.scheduledDate <= tomorrowStr
    );

    const reminders = [
      ...tasks.map((t) => {
        const startTime = t.scheduledStartTime || settings.preferredStartTime || '17:30';
        const scheduledIso = `${t.scheduledDate}T${startTime}:00`;
        const scheduledMs = new Date(scheduledIso).getTime();
        const minutesUntilStart = Number.isFinite(scheduledMs)
          ? Math.round((scheduledMs - nowMs) / 60000)
          : 0;
        return {
          id: `rem-task-${t.id}`,
          sourceType: 'STUDY_TASK' as const,
          sourceId: t.id,
          title: t.title,
          subjectId: t.subjectId,
          scheduledDate: t.scheduledDate,
          startTime,
          durationMinutes: t.estimatedDurationMinutes || 45,
          minutesUntilStart,
          isDueSoon: minutesUntilStart >= -15 && minutesUntilStart <= Math.max(leadMinutes, 60),
        };
      }),
      ...mentorshipSessions.map((s) => {
        const scheduledIso = `${s.scheduledDate}T${s.startTime}:00`;
        const scheduledMs = new Date(scheduledIso).getTime();
        const minutesUntilStart = Number.isFinite(scheduledMs)
          ? Math.round((scheduledMs - nowMs) / 60000)
          : 0;
        return {
          id: `rem-mentor-${s.id}`,
          sourceType: 'MENTORSHIP_SESSION' as const,
          sourceId: s.id,
          title: `1:1 Mentorship: ${s.title}`,
          subjectId: 'math',
          scheduledDate: s.scheduledDate,
          startTime: s.startTime,
          durationMinutes: s.durationMinutes || 45,
          minutesUntilStart,
          isDueSoon: minutesUntilStart >= -15 && minutesUntilStart <= Math.max(leadMinutes, 60),
        };
      }),
    ].sort((a, b) => `${a.scheduledDate}T${a.startTime}`.localeCompare(`${b.scheduledDate}T${b.startTime}`));

    res.json({
      enabled: true,
      reminderMinutesBefore: leadMinutes,
      reminders,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to compute study reminders.' });
  }
});

// GET /api/planner/calendar.ics - Export RFC 5545 iCalendar feed for Google/Apple/Outlook Calendar sync
router.get('/calendar.ics', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const settings = Database.getScheduleSettings(userId);
    const tasks = Database.listTasks(userId).filter((t) => t.status !== 'SKIPPED');
    const mentorshipSessions = Database.listMentorshipSessions(userId).filter(
      (s) => s.status !== 'CANCELLED'
    );
    const dtstamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const alarmLead = Math.max(5, Math.min(1440, settings.reminderMinutesBefore || 15));

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Learn.co//Study Planner & Mentorship Sync//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Learn.co Study Schedule',
    ];

    for (const t of tasks) {
      if (!isValidPlannerDate(t.scheduledDate)) continue;
      const startT = isValidPlannerTime(t.scheduledStartTime) ? t.scheduledStartTime! : (settings.preferredStartTime || '17:30');
      const endT =
        isValidPlannerTime(t.scheduledEndTime) && t.scheduledEndTime! > startT
          ? t.scheduledEndTime!
          : addMinutesClamped(startT, t.estimatedDurationMinutes || 45);
      lines.push(
        'BEGIN:VEVENT',
        `UID:learnco-task-${escapeIcsValue(t.id)}@learn.co`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART:${formatIcsLocalDateTime(t.scheduledDate, startT)}`,
        `DTEND:${formatIcsLocalDateTime(t.scheduledDate, endT)}`,
        `SUMMARY:${escapeIcsValue(`[${String(t.subjectId).toUpperCase()}] ${t.title}`)}`,
        `DESCRIPTION:${escapeIcsValue(t.description || `Learn.co ${t.taskType} (${t.estimatedDurationMinutes}m)`)}`,
        `STATUS:${t.status === 'COMPLETED' ? 'CONFIRMED' : 'TENTATIVE'}`
      );
      if (settings.reminderNotifications && t.status !== 'COMPLETED') {
        lines.push(
          'BEGIN:VALARM',
          `TRIGGER:-PT${alarmLead}M`,
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsValue(`Upcoming study session: ${t.title}`)}`,
          'END:VALARM'
        );
      }
      lines.push('END:VEVENT');
    }

    for (const s of mentorshipSessions) {
      if (!isValidPlannerDate(s.scheduledDate) || !isValidPlannerTime(s.startTime)) continue;
      const endT = addMinutesClamped(s.startTime, s.durationMinutes || 45);
      lines.push(
        'BEGIN:VEVENT',
        `UID:learnco-mentorship-${escapeIcsValue(s.id)}@learn.co`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART:${formatIcsLocalDateTime(s.scheduledDate, s.startTime)}`,
        `DTEND:${formatIcsLocalDateTime(s.scheduledDate, endT)}`,
        `SUMMARY:${escapeIcsValue(`1:1 Mentorship: ${s.title}`)}`,
        `DESCRIPTION:${escapeIcsValue(`Meeting Room: ${s.inPlatformMeetingId}`)}`,
        'STATUS:CONFIRMED',
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    const icsBody = `${lines.join('\r\n')}\r\n`;

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="learnco-study-schedule.ics"');
    res.send(icsBody);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to export calendar.' });
  }
});

// POST /api/planner/recommendations/:id/apply - Execute an adaptive schedule recommendation
router.post('/recommendations/:id/apply', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { id } = req.params;
    const recommendations = Database.getPlannerAdaptRecommendations(userId);
    const rec = recommendations.find((r) => r.id === id);
    if (!rec) {
      res.status(404).json({ error: 'Recommendation not found or already resolved.' });
      return;
    }

    const applied = await withUserLock(userId, async () => {
      if (rec.type === 'RESCHEDULE_MISSED') {
        return Database.batchRescheduleMissedTasks(userId);
      }
      if (rec.suggestedAction?.newTasksToInsert?.length) {
        const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
        const created = rec.suggestedAction.newTasksToInsert.map((item) =>
          Database.createTask(userId, {
            ...item,
            scheduledDate: item.scheduledDate || tomorrowStr,
          })
        );
        return { createdCount: created.length, tasks: created };
      }
      return { applied: true };
    });

    res.json({ success: true, recommendationId: id, result: applied });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to apply recommendation.' });
  }
});

// GET /api/planner/analytics
router.get('/analytics', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const analytics = Database.getPlannerAnalytics(userId);
    res.json({ analytics });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to get analytics.' });
  }
});

// GET /api/planner/conflicts
router.get('/conflicts', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const conflicts = Database.detectScheduleConflicts(userId);
    res.json({ conflicts });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to detect conflicts.' });
  }
});

// GET /api/planner/recommendations
router.get('/recommendations', (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const recommendations = Database.getPlannerAdaptRecommendations(userId);
    res.json({ recommendations });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to get recommendations.' });
  }
});

// -------------------------------------------------------------
// 6. FOCUS STUDY SESSIONS (Interactive Study Session Mode)
// -------------------------------------------------------------

// POST /api/planner/sessions/start
router.post('/sessions/start', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { taskId, title, subjectId, topicTitle } = req.body || {};

    if (taskId !== undefined) {
      if (typeof taskId !== 'string' || !taskId.trim()) {
        res.status(400).json({ error: 'taskId must be a non-empty string.' });
        return;
      }
      const ownedTask = Database.getTask(userId, taskId);
      if (!ownedTask) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }
    }

    const result = await withUserLock(userId, async () => {
      const session = Database.startActiveStudySession(userId, {
        taskId,
        title: title || 'Focused Study Session',
        subjectId: subjectId || 'math',
        topicTitle,
      });
      const task = taskId ? Database.listTasks(userId).find((t) => t.id === taskId) || null : null;
      return { session, task };
    });

    res.status(201).json({
      session: result.session,
      sessionId: result.session.id,
      task: result.task,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to start study session.' });
  }
});

// POST /api/planner/sessions/stop
router.post('/sessions/stop', async (req: Request, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const { sessionId, durationSeconds, minutesSpent, completed, notes } = req.body || {};

    if (!sessionId) {
      res.status(400).json({ error: 'sessionId is required.' });
      return;
    }

    const resolvedSeconds =
      typeof durationSeconds === 'number' && Number.isFinite(durationSeconds)
        ? Math.max(0, Math.round(durationSeconds))
        : typeof minutesSpent === 'number' && Number.isFinite(minutesSpent)
        ? Math.max(0, Math.round(minutesSpent * 60))
        : 0;
    const isCompleted = typeof completed === 'boolean' ? completed : resolvedSeconds > 0;

    const result = await withUserLock(userId, async () => {
      const session = Database.stopActiveStudySession(
        userId,
        sessionId,
        resolvedSeconds,
        isCompleted,
        notes
      );
      if (!session) return null;
      const task = session.taskId
        ? Database.listTasks(userId).find((t) => t.id === session.taskId) || null
        : null;
      return { session, task };
    });

    if (!result) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }

    res.json({ session: result.session, task: result.task });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to stop study session.' });
  }
});

export default router;
