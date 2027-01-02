import { Router, Response } from 'express';
import { requireAuth, optionalAuth, AuthenticatedRequest } from '../middleware/authMiddleware';
import { Database } from '../db';
import { XpEngine } from '../xpEngine';
import { QuestionSelectionEngine } from '../services/questionSelectionEngine';
import { CURRICULUM_DATA, EXAM_TRACKS } from '../../src/data/curriculumData';
import { CURRICULUM_COVERAGE_REGISTER, getCoverageSummary } from '../../src/data/curriculumCoverage';
import { MASTER_QUESTION_BANK, findMasterQuestionById } from '../data/questionBankData';
import { SUBJECT_ASSESSMENT_PRESETS } from '../data/multiSubjectAssessmentBank';
import { convertCreatorQuiz } from '../services/creatorQuizConversion';
import { PracticeSessionConfig, QuestionBankItem } from '../../src/types/curriculum';
// Legacy CommonJS service (its folder is marked "type": "commonjs").
import progressService from '../../services/progressService';
import { adminDb } from '../services/firebaseAdmin';
import { getSolvedQuestionIdsFromSql } from '../../src/db/persistence';
import {
  OlympiadDiscipline,
  resolveParameterizedQuestionById,
} from '../services/parameterizedQuestionGenerator';
import { gradeQuestionAnswer, isValidSubmittedAnswer } from '../../src/utils/gradeAnswer';
import { invalidateUserAnalyticsCache } from '../services/adaptiveAnalyticsEngine';
import { evaluateContestTiming } from '../services/contestTiming';
import { AiGateway, AiUnavailableError } from '../services/aiGateway';
import { AiCreditError, AiLimitError } from '../services/aiCostControlService';
import { AiStudyPolicyError, assertStudyQueryAllowed } from '../services/studyGuardrail';

const router = Router();
const userImportedQuestions = new Map<string, QuestionBankItem[]>();
const MAX_IMPORTED_QUESTION_USERS = 500;

// GET /api/learning/curriculum
router.get('/curriculum', (req, res: Response) => {
  try {
    const { subjectId, trackId } = req.query;

    let data = [...CURRICULUM_DATA];

    if (subjectId && subjectId !== 'all') {
      data = data.filter((s) => s.id === subjectId);
    }

    if (trackId && trackId !== 'all') {
      data = data.map((subject) => ({
        ...subject,
        chapters: subject.chapters.filter(
          (ch) =>
            ch.examTracks.includes(trackId as any) ||
            (trackId === 'ioitc' && ch.examTracks.includes('ioi')) ||
            ch.examTracks.includes('all')
        ),
      }));
    }

    res.json({
      success: true,
      subjects: data,
      tracks: EXAM_TRACKS,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch curriculum.' });
  }
});

// GET /api/learning/curriculum/coverage
// Returns the curriculum coverage register: per-chapter syllabus basis and
// computed content coverage, plus an aggregate summary. Reconciles every
// chapter to a syllabus basis so a chapter is never marked complete on title
// only, and distinguishes confirmed-2027 from prior-year/standard references.
router.get('/curriculum/coverage', (req, res: Response) => {
  try {
    const { subjectId } = req.query;
    const summary = getCoverageSummary();
    const entries = subjectId && subjectId !== 'all'
      ? CURRICULUM_COVERAGE_REGISTER.filter((e) => e.subjectId === subjectId)
      : CURRICULUM_COVERAGE_REGISTER;
    res.json({ success: true, summary, entries });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch curriculum coverage.' });
  }
});

// GET /api/learning/assessment-presets
// Returns subject-specific session configurations; the existing session/start
// endpoint executes these configs through the normal question selector.
router.get('/assessment-presets', (req, res: Response) => {
  const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined;
  if (subjectId && subjectId !== 'all' && !(subjectId in SUBJECT_ASSESSMENT_PRESETS)) {
    res.status(400).json({ success: false, error: 'Unsupported assessment subject.' });
    return;
  }
  const presets = subjectId && subjectId !== 'all'
    ? { [subjectId]: SUBJECT_ASSESSMENT_PRESETS[subjectId as keyof typeof SUBJECT_ASSESSMENT_PRESETS] }
    : SUBJECT_ASSESSMENT_PRESETS;
  res.json({ success: true, presets });
});

// GET /api/learning/tracks
router.get('/tracks', (req, res: Response) => {
  try {
    res.json({
      success: true,
      tracks: EXAM_TRACKS,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch exam tracks.' });
  }
});

// GET /api/learning/concept/:conceptId
router.get('/concept/:conceptId', (req, res: Response) => {
  try {
    const { conceptId } = req.params;

    for (const subject of CURRICULUM_DATA) {
      for (const chapter of subject.chapters) {
        for (const topic of chapter.topics) {
          for (const subtopic of topic.subtopics) {
            const concept = subtopic.concepts.find((c) => c.id === conceptId);
            if (concept) {
              res.json({
                success: true,
                concept,
                chapterTitle: chapter.title,
                topicTitle: topic.title,
                subjectName: subject.name,
              });
              return;
            }
          }
        }
      }
    }

    res.status(404).json({ error: 'Concept not found.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch concept.' });
  }
});

// POST /api/learning/session/start
router.post('/session/start', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const suppliedConfig = req.body?.config;
    if (suppliedConfig !== undefined && (!suppliedConfig || typeof suppliedConfig !== 'object' || Array.isArray(suppliedConfig))) {
      res.status(400).json({ error: 'Practice session config must be an object.', code: 'INVALID_SESSION_CONFIG' });
      return;
    }
    const rawConfig = suppliedConfig || {
      questionCount: 5,
      difficultyMode: 'calibrated_ladder',
      timed: false,
    };
    const rawQuestionCount = rawConfig.questionCount ?? 5;
    const requestedCount = typeof rawQuestionCount === 'number' ? rawQuestionCount : Number.NaN;
    if (!Number.isFinite(requestedCount) || !Number.isInteger(requestedCount) || requestedCount < 1) {
      res.status(400).json({ error: 'questionCount must be a positive integer.', code: 'INVALID_QUESTION_COUNT' });
      return;
    }
    if (rawConfig.timed !== undefined && typeof rawConfig.timed !== 'boolean') {
      res.status(400).json({ error: 'timed must be a boolean.', code: 'INVALID_SESSION_CONFIG' });
      return;
    }
    if (rawConfig.excludeQuestionIds !== undefined && (
      !Array.isArray(rawConfig.excludeQuestionIds) ||
      rawConfig.excludeQuestionIds.length > 2000 ||
      rawConfig.excludeQuestionIds.some((id: unknown) => typeof id !== 'string' || !id.trim() || id.length > 128)
    )) {
      res.status(400).json({ error: 'excludeQuestionIds must contain at most 2000 non-empty string IDs.', code: 'INVALID_EXCLUDED_QUESTION_IDS' });
      return;
    }
    // Keep one authenticated request from asking the selector to generate an
    // unbounded session and consuming excessive CPU/memory.
    const safeQuestionCount = Math.min(50, requestedCount);
    const sqlSolvedIds = await getSolvedQuestionIdsFromSql(userId);
    const clientExcluded = (rawConfig.excludeQuestionIds || []) as string[];
    const config: PracticeSessionConfig = {
      ...rawConfig,
      questionCount: safeQuestionCount,
      excludeQuestionIds: Array.from(new Set([...clientExcluded, ...sqlSolvedIds])).slice(0, 25000),
    };

    // Check user daily quota before starting
    const quota = XpEngine.getDailyQuota(userId);
    if (quota.isLimitReached) {
      res.status(429).json({
        error: 'Daily practice limit (25 questions) has been reached for today.',
        code: 'DAILY_LIMIT_REACHED',
        quota,
      });
      return;
    }

    // Select questions using QuestionSelectionEngine
    const questions = QuestionSelectionEngine.selectPracticeSession(userId, config);

    res.json({
      success: true,
      sessionId: `sess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      config,
      questions,
      quota,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to generate practice session.' });
  }
});

// ============================================
// TIMED OLYMPIAD MOCK CONTEST ENDPOINTS
// ============================================
const CONTEST_TITLES: Record<OlympiadDiscipline, string> = {
  imo: 'IMO / INMO Mathematics Olympiad Mock Contest',
  ipho: 'IPhO Physics Olympiad Mock Contest',
  icho: 'IChO Chemistry Olympiad Mock Contest',
  ibho: 'IBHO / IBO Biology Olympiad Mock Contest',
  ijso: 'IJSO Junior Science Olympiad Mock Contest',
  ict: 'ICT International Coding & Informatics Mock Contest',
  mixed: 'All-Olympiad Multi-Discipline Mock Contest',
};

// POST /api/learning/contest/start
router.post('/contest/start', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'A valid contest request object is required.', code: 'INVALID_CONTEST_REQUEST' });
      return;
    }
    const rawTrack = req.body.track ?? 'mixed';
    if (typeof rawTrack !== 'string' || !['imo', 'ipho', 'icho', 'ibho', 'ijso', 'ict', 'mixed'].includes(rawTrack.toLowerCase())) {
      res.status(400).json({ error: 'track must be a supported Olympiad discipline.', code: 'INVALID_CONTEST_TRACK' });
      return;
    }
    const track = rawTrack.toLowerCase() as OlympiadDiscipline;
    const rawCount = req.body.questionCount ?? 10;
    if (typeof rawCount !== 'number' || !Number.isInteger(rawCount) || rawCount < 5 || rawCount > 25) {
      res.status(400).json({ error: 'questionCount must be an integer from 5 to 25.', code: 'INVALID_CONTEST_QUESTION_COUNT' });
      return;
    }
    const questionCount = rawCount;
    const rawDurationMin = req.body.durationMinutes ?? 30;
    if (typeof rawDurationMin !== 'number' || !Number.isFinite(rawDurationMin) || rawDurationMin < 10 || rawDurationMin > 180) {
      res.status(400).json({ error: 'durationMinutes must be between 10 and 180.', code: 'INVALID_CONTEST_DURATION' });
      return;
    }
    const durationSeconds = Math.round(rawDurationMin * 60);
    if (req.body.excludeQuestionIds !== undefined && (
      !Array.isArray(req.body.excludeQuestionIds) ||
      req.body.excludeQuestionIds.length > 2000 ||
      req.body.excludeQuestionIds.some((id: unknown) => typeof id !== 'string' || !id.trim() || id.length > 128)
    )) {
      res.status(400).json({ error: 'excludeQuestionIds must contain at most 2000 non-empty string IDs.', code: 'INVALID_EXCLUDED_QUESTION_IDS' });
      return;
    }

    const sqlSolvedIds = await getSolvedQuestionIdsFromSql(userId);
    const clientExcluded = (req.body.excludeQuestionIds || []) as string[];

    const selected = QuestionSelectionEngine.selectOlympiadContest(
      userId,
      track,
      questionCount,
      Array.from(new Set([...sqlSolvedIds, ...clientExcluded]))
    );

    const contestId = `contest-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const title = CONTEST_TITLES[track];
    await Database.saveLearningContest({
      contestId, userId, track, title, durationSeconds,
      questionIds: selected.map((q) => q.id),
      startedAt: new Date().toISOString(),
      status: 'active',
    });

    // Delayed grading: strip answer keys and step-by-step solutions until contest submission
    const sanitizedQuestions = selected.map(({ correctAnswer: _ca, explanation: _ex, stepByStepSolution: _st, ...rest }) => ({
      ...rest,
    }));

    res.json({
      success: true,
      contestId,
      track,
      title,
      durationSeconds,
      questions: sanitizedQuestions,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to launch Olympiad contest.' });
  }
});

// GET /api/learning/contest/active
// Finds a learner's active contest after a page reload without requiring the client to retain its ID.
router.get('/contest/active', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const record = Database.getActiveLearningContestForUser(req.userId!);
  if (!record) {
    res.status(404).json({ error: 'No active contest found.', code: 'CONTEST_NOT_FOUND' });
    return;
  }
  const timing = evaluateContestTiming(record.startedAt, record.durationSeconds);
  if (timing.status !== 'active') {
    void Database.saveLearningContest({ ...record, status: 'expired' });
    res.status(410).json({ error: 'The contest time limit has expired.', code: 'CONTEST_EXPIRED' });
    return;
  }
  res.json({
    success: true,
    contestId: record.contestId,
    track: record.track,
    title: record.title,
    durationSeconds: record.durationSeconds,
    startedAt: record.startedAt,
    elapsedSeconds: timing.elapsedSeconds,
    remainingSeconds: timing.remainingSeconds,
  });
});

// GET /api/learning/contest/:contestId
// Allows a learner to resume an active contest after a page refresh or server restart.
router.get('/contest/:contestId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const record = Database.getLearningContest(req.params.contestId);
  if (!record || record.status !== 'active') {
    res.status(404).json({ error: 'Active contest not found.', code: 'CONTEST_NOT_FOUND' });
    return;
  }
  if (record.userId !== req.userId) {
    res.status(403).json({ error: 'Contest belongs to a different account.' });
    return;
  }
  const timing = evaluateContestTiming(record.startedAt, record.durationSeconds);
  if (timing.status !== 'active') {
    void Database.saveLearningContest({ ...record, status: 'expired' });
    res.status(410).json({ error: 'The contest time limit has expired.', code: 'CONTEST_EXPIRED' });
    return;
  }
  const questions = record.questionIds.map((id) => findMasterQuestionById(id) || resolveParameterizedQuestionById(id));
  if (questions.some((question) => !question)) {
    res.status(409).json({ error: 'One or more contest questions are unavailable.', code: 'CONTEST_QUESTION_UNAVAILABLE' });
    return;
  }
  res.json({
    success: true,
    contestId: record.contestId,
    track: record.track,
    title: record.title,
    durationSeconds: record.durationSeconds,
    startedAt: record.startedAt,
    elapsedSeconds: timing.elapsedSeconds,
    questions: questions.map((question) => {
      const { correctAnswer: _answer, explanation: _explanation, stepByStepSolution: _steps, ...safe } = question!;
      return safe;
    }),
  });
});

// POST /api/learning/contest/submit
router.post('/contest/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'A valid contest submission object is required.', code: 'INVALID_CONTEST_SUBMISSION' });
      return;
    }
    const { contestId, answers = {}, timeSpentSeconds = 0 } = req.body;
    if (typeof contestId !== 'string' || !contestId.trim() || contestId.length > 128) {
      res.status(400).json({ error: 'contestId must be a non-empty string of at most 128 characters.', code: 'INVALID_CONTEST_ID' });
      return;
    }
    if (!answers || typeof answers !== 'object' || Array.isArray(answers) || Object.keys(answers).length > 25) {
      res.status(400).json({ error: 'answers must be an object with at most 25 entries.', code: 'INVALID_CONTEST_ANSWERS' });
      return;
    }
    if (typeof timeSpentSeconds !== 'number' || !Number.isFinite(timeSpentSeconds) || timeSpentSeconds < 0 || timeSpentSeconds > 10800) {
      res.status(400).json({ error: 'timeSpentSeconds must be a number from 0 to 10800.', code: 'INVALID_CONTEST_TIME' });
      return;
    }
    const record = Database.getLearningContest(contestId);
    if (!record || record.status !== 'active') {
      res.status(404).json({ error: 'Contest not found or already submitted.', code: 'CONTEST_NOT_FOUND' });
      return;
    }
    if (record.userId !== userId) {
      res.status(403).json({ error: 'Contest belongs to a different account.' });
      return;
    }
    const contestTiming = evaluateContestTiming(record.startedAt, record.durationSeconds);
    if (contestTiming.status === 'invalid') {
      await Database.saveLearningContest({ ...record, status: 'expired' });
      res.status(410).json({ error: 'Contest timing data is no longer valid. Start a new contest.', code: 'CONTEST_TIMING_INVALID' });
      return;
    }
    if (contestTiming.status === 'expired') {
      await Database.saveLearningContest({ ...record, status: 'expired' });
      res.status(410).json({ error: 'The contest time limit has expired. Start a new contest.', code: 'CONTEST_EXPIRED' });
      return;
    }
    const issuedQuestionIds = new Set(record.questionIds);
    if (Object.keys(answers).some((questionId) => !issuedQuestionIds.has(questionId))) {
      res.status(400).json({ error: 'Answers may only reference questions issued for this contest.', code: 'INVALID_CONTEST_ANSWERS' });
      return;
    }
    // Resolve the full issued question set before claiming the contest or
    // recording any attempt. Never return a partial score if a bank item is
    // temporarily unavailable.
    const resolvedQuestions = record.questionIds.map((questionId) =>
      findMasterQuestionById(questionId) || resolveParameterizedQuestionById(questionId)
    );
    if (resolvedQuestions.some((question) => !question)) {
      res.status(409).json({
        error: 'One or more contest questions are temporarily unavailable. Your contest has not been submitted; please retry.',
        code: 'CONTEST_QUESTION_UNAVAILABLE',
      });
      return;
    }

    // Use server-measured elapsed time; client timing is validated for compatibility
    // but cannot inflate or reduce the persisted attempt-time metadata.
    const authoritativeTimeSpentSeconds = Math.min(
      record.durationSeconds,
      Math.max(0, contestTiming.elapsedSeconds)
    );
    // Atomically claim and remove the active contest before awaiting async grading
    // so concurrent POST /contest/submit calls cannot race and double-grade.
    await Database.saveLearningContest({ ...record, status: 'submitting' });

    // Only grade the exact set issued by /contest/start. Client-provided
    // questionIds must never select arbitrary bank items for XP.
    const orderedIds: string[] = record.questionIds;

    let correctCount = 0;
    let totalXpEarned = 0;
    const perQuestionReviews: any[] = [];
    const safeTotalTime = Math.max(orderedIds.length, authoritativeTimeSpentSeconds);
    const avgTime = Math.max(5, Math.round(safeTotalTime / Math.max(1, orderedIds.length)));

    for (let idx = 0; idx < orderedIds.length; idx++) {
      const qId = orderedIds[idx];
      const bankQ = resolvedQuestions[idx]!;

      const rawUserAnswer = answers && typeof answers === 'object' ? (answers as Record<string, any>)[qId] : undefined;
      const hasAnswer = isValidSubmittedAnswer(rawUserAnswer);
      const isCorrect = hasAnswer ? gradeQuestionAnswer(bankQ, rawUserAnswer) : false;
      if (isCorrect) correctCount++;

      let xpAwarded = 0;
      if (hasAnswer) {
        try {
          const attemptRes = await XpEngine.submitAttempt(
            userId,
            {
              attemptId: `cnt-${contestId || 'ad'}-${idx}-${qId.slice(0, 20)}`,
              questionId: bankQ.id,
              subjectId: bankQ.subjectId,
              topicId: bankQ.topicId,
              subtopicId: bankQ.subtopicId,
              conceptId: bankQ.conceptId,
              difficulty: bankQ.difficulty,
              questionText: bankQ.questionText,
              selectedAnswer: rawUserAnswer,
              correctAnswer: Array.isArray(bankQ.correctAnswer)
                ? bankQ.correctAnswer.join(', ')
                : bankQ.correctAnswer,
              explanation: bankQ.explanation,
              stepByStepSolution: bankQ.stepByStepSolution,
              solvingTimeSeconds: avgTime,
              hintsRevealedCount: 0,
            },
            { allowOverDailyQuotaWithZeroXp: true }
          );
          xpAwarded = attemptRes.xpAwarded;
          totalXpEarned += xpAwarded;
        } catch {
          // Preserve authoritative contest scoring if persistence fails unexpectedly
        }
      }

      perQuestionReviews.push({
        question: bankQ,
        userAnswer: hasAnswer ? rawUserAnswer : null,
        isCorrect,
        xpAwarded,
        timeSpent: avgTime,
      });
    }

    invalidateUserAnalyticsCache(userId);
    const totalQuestions = perQuestionReviews.length;
    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const medalTier =
      accuracy >= 85 ? 'Gold Medal Standing'
      : accuracy >= 70 ? 'Silver Medal Standing'
      : accuracy >= 50 ? 'Bronze Medal Standing'
      : 'Honorable Participant';

    const gamification = Database.getGamification(userId);
    const quota = XpEngine.getDailyQuota(userId);
    await Database.saveLearningContest({
      ...record,
      status: 'submitted',
      submittedAt: new Date().toISOString(),
      resultSummary: { totalQuestions, correctCount, accuracy, totalXpEarned },
    });

    res.json({
      success: true,
      contestId: record.contestId,
      track: record.track,
      title: record.title,
      totalQuestions,
      correctCount,
      accuracy,
      medalTier,
      totalXpEarned,
      timeSpentSeconds: safeTotalTime,
      reviews: perQuestionReviews,
      gamification,
      quota,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to grade Olympiad contest.' });
  }
});

// GET /api/learning/questions
router.get('/questions', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { subjectId, difficulty, questionType, search, limit, page } = req.query;

    const validSubjects = new Set(['math', 'cs', 'physics', 'chemistry', 'biology', 'english', 'data_science', 'all']);
    const validDifficulties = new Set(['easy', 'easy_medium', 'medium', 'medium_hard', 'hard', 'all']);
    const validQuestionTypes = new Set(['single_choice', 'multiple_choice', 'numerical', 'true_false', 'assertion_reason', 'code_output', 'fill_in_blank', 'match_following', 'drag_drop', 'all']);
    if (subjectId !== undefined && (typeof subjectId !== 'string' || !validSubjects.has(subjectId))) {
      res.status(400).json({ error: 'subjectId is not a supported subject filter.', code: 'INVALID_QUESTION_FILTER' });
      return;
    }
    if (difficulty !== undefined && (typeof difficulty !== 'string' || !validDifficulties.has(difficulty))) {
      res.status(400).json({ error: 'difficulty is not a supported difficulty filter.', code: 'INVALID_QUESTION_FILTER' });
      return;
    }
    if (questionType !== undefined && (typeof questionType !== 'string' || !validQuestionTypes.has(questionType))) {
      res.status(400).json({ error: 'questionType is not a supported question type filter.', code: 'INVALID_QUESTION_FILTER' });
      return;
    }
    if (search !== undefined && typeof search !== 'string') {
      res.status(400).json({ error: 'search must be a string.', code: 'INVALID_QUESTION_SEARCH' });
      return;
    }
    const userCustom = req.userId ? (userImportedQuestions.get(req.userId) || []) : [];
    // Imported quizzes can repeat editorial-bank questions. Collapse equivalent
    // prompts per subject and prefer the trusted bank record over an import.
    let pool: QuestionBankItem[] = [];
    const questionIndexes = new Map<string, number>();
    const qualityRank = (item: QuestionBankItem) =>
      item.verificationStatus === 'verified' ? 3 :
      item.verificationStatus === 'creator_imported' ? 2 : 1;
    for (const item of [...userCustom, ...MASTER_QUESTION_BANK]) {
      const normalizedPrompt = item.questionText.normalize('NFKC').toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      const key = `${item.subjectId}:${item.questionType}:${normalizedPrompt}`;
      const existingIndex = questionIndexes.get(key);
      if (existingIndex === undefined) {
        questionIndexes.set(key, pool.length);
        pool.push(item);
      } else if (qualityRank(item) > qualityRank(pool[existingIndex])) {
        pool[existingIndex] = item;
      }
    }

    if (subjectId && subjectId !== 'all') {
      pool = pool.filter((q) => q.subjectId === subjectId);
    }
    if (difficulty && difficulty !== 'all') {
      pool = pool.filter((q) => q.difficulty === difficulty);
    }
    if (questionType && questionType !== 'all') {
      pool = pool.filter((q) => q.questionType === questionType);
    }
    if (typeof search === 'string' && search.length > 200) {
      res.status(400).json({ error: 'search must be 200 characters or fewer.', code: 'INVALID_QUESTION_SEARCH' });
      return;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const q = search.toLowerCase().trim();
      pool = pool.filter(
        (item) =>
          item.questionText.toLowerCase().includes(q) ||
          item.topicId.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    const parseQueryInteger = (value: unknown, fallback: number): number | null => {
      if (value === undefined) return fallback;
      if (typeof value === 'number') {
        return Number.isSafeInteger(value) ? value : null;
      }
      if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
      const parsed = Number(value);
      return Number.isSafeInteger(parsed) ? parsed : null;
    };
    const pageNum = parseQueryInteger(page, 1);
    const requestedLimit = parseQueryInteger(limit, 20);
    if (pageNum === null || pageNum < 1 || pageNum > 100000 || requestedLimit === null || requestedLimit < 1 || requestedLimit > 50) {
      res.status(400).json({ error: 'page must be 1–100000 and limit must be 1–50.', code: 'INVALID_QUESTION_PAGINATION' });
      return;
    }
    const total = pool.length;
    const limitNum = requestedLimit;
    const offset = (pageNum - 1) * limitNum;
    const paginated = pool.slice(offset, offset + limitNum);

    res.json({
      success: true,
      questions: paginated,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch question bank.' });
  }
});

// GET /api/learning/weak-topics
router.get('/weak-topics', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const weakTopics = QuestionSelectionEngine.getWeakTopics(userId);
    res.json({ success: true, weakTopics });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch weak topics.' });
  }
});

// GET /api/learning/recommendations
router.get('/recommendations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const recommendations = QuestionSelectionEngine.getRecommendations(userId);
    res.json({ success: true, recommendations });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch recommendations.' });
  }
});

// POST /api/learning/import-creator-quiz
router.post('/import-creator-quiz', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { resourceId } = req.body;

    if (!resourceId) {
      res.status(400).json({ error: 'resourceId is required.' });
      return;
    }

    const resource = Database.getResource(userId, resourceId);
    if (!resource) {
      res.status(404).json({ error: 'Creator resource not found.' });
      return;
    }

    let convertedQuestions: QuestionBankItem[];
    try {
      convertedQuestions = convertCreatorQuiz(resource);
    } catch (error: any) {
      res.status(422).json({ error: error.message });
      return;
    }

    // Store imported quiz questions scoped to the authenticated user
    // Replace the previous snapshot for this resource, including removed items.
    if (userImportedQuestions.size >= MAX_IMPORTED_QUESTION_USERS && !userImportedQuestions.has(userId)) {
      const oldestUser = userImportedQuestions.keys().next().value;
      if (oldestUser) userImportedQuestions.delete(oldestUser);
    }
    const prefix = `creator-${resource.id}-`;
    const existing = (userImportedQuestions.get(userId) || []).filter(item => !item.id.startsWith(prefix));
    userImportedQuestions.set(userId, [...existing, ...convertedQuestions].slice(-200));

    res.json({
      success: true,
      importedCount: convertedQuestions.length,
      questions: convertedQuestions,
      message: `Imported ${convertedQuestions.length} unverified questions into your temporary private question list; they do not earn server XP.`,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to import creator quiz.' });
  }
});

// POST /api/learning/socratic-hint
router.post('/socratic-hint', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { questionText, topic, currentHintCount: rawHintCount = 0 } = req.body || {};
  const userId = req.userId!;
  const currentHintCount = Number.isFinite(Number(rawHintCount))
    ? Math.min(20, Math.max(0, Math.round(Number(rawHintCount))))
    : 0;
  const fallbackHint = `Recall the fundamental theorem governing ${topic || 'this topic'}: check your boundary conditions and sign changes. (Hint #${currentHintCount + 1})`;
  const cleanQ = String(questionText || '').trim().slice(0, 600);
  const cleanTopic = String(topic || 'STEM').trim().slice(0, 120);
  try {
    assertStudyQueryAllowed([cleanQ, cleanTopic]);
    const result = await AiGateway.generateText({
      userId,
      feature: 'socratic_hint',
      prompt: `Question: "${cleanQ}"\nTopic: "${cleanTopic}"\nHint #${currentHintCount + 1}. Give 1-2 sentences of Socratic intuition without revealing the answer.`,
      systemInstruction: 'Socratic STEM tutor. Concise first-principles nudge only.',
      maxOutputTokens: 700,
      cacheScope: {
        topic: cleanTopic,
        mode: `hint_${Math.min(3, currentHintCount)}`,
      },
    });
    res.json({
      success: true,
      hint: result.text?.trim() || fallbackHint,
      cacheHit: result.cacheHit,
      creditsCharged: result.creditsCharged,
    });
  } catch (err: any) {
    if (err instanceof AiStudyPolicyError || err instanceof AiLimitError || err instanceof AiCreditError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    res.json({
      success: true,
      hint: err instanceof AiUnavailableError
        ? `Focus on the foundational invariant: review how the derivative or conservation law behaves under small variations. (Hint #${currentHintCount + 1})`
        : fallbackHint,
    });
  }
});

// ============================================
// PROGRESS & SPACED REPETITION ENDPOINTS
// ============================================

// POST /api/learning/progress/:courseId/lesson/:lessonId
router.post('/progress/:courseId/lesson/:lessonId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { courseId, lessonId } = req.params;
    const uid = req.userId;
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(courseId) || !/^[A-Za-z0-9_-]{1,128}$/.test(lessonId)) {
      return res.status(400).json({ error: 'Invalid course or lesson identifier.' });
    }
    const { completed, score, minutesSpent } = req.body || {};
    if (completed !== undefined && typeof completed !== 'boolean') {
      return res.status(400).json({ error: 'completed must be a boolean.' });
    }
    if (score !== undefined && score !== null && (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100)) {
      return res.status(400).json({ error: 'score must be a number between 0 and 100.' });
    }
    if (minutesSpent !== undefined && (typeof minutesSpent !== 'number' || !Number.isFinite(minutesSpent) || minutesSpent < 0 || minutesSpent > 1440)) {
      return res.status(400).json({ error: 'minutesSpent must be between 0 and 1440.' });
    }
    const persisted = await progressService.updateProgress(uid, courseId, lessonId, {
      completed: completed === true,
      score: score ?? null,
      minutesSpent: minutesSpent ?? 0,
    });
    if (!persisted) {
      return res.status(503).json({
        error: 'Progress storage is unavailable; the lesson was not marked complete.',
        code: 'PROGRESS_STORAGE_UNAVAILABLE',
      });
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update progress.' });
  }
});

// GET /api/learning/progress
router.get('/progress', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.userId;
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });
    let progress: any[] = [];
    try {
      if (!adminDb) throw new Error('Firestore is not configured; using local store only.');
      const snap = await adminDb.collection('users').doc(uid).collection('progress').get();
      progress = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
    } catch (err: any) {
      // Firestore is optional: the local JSON store remains authoritative.
      console.warn('Firestore progress query fallback:', err?.message);
    }
    res.json({ progress });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch progress.' });
  }
});

// GET /api/learning/review-cards
router.get('/review-cards', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.userId;
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });
    const cards = await progressService.getDueCards(uid);
    res.json({ cards });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch review cards.' });
  }
});

// POST /api/learning/review-cards/:cardId
router.post('/review-cards/:cardId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.userId;
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });
    const { cardId } = req.params;
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(cardId)) {
      return res.status(400).json({ error: 'Invalid review card identifier.' });
    }
    const quality = req.body?.quality;
    if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
      return res.status(400).json({ error: 'quality must be an integer from 0 to 5.' });
    }
    const result = await progressService.reviewCard(uid, cardId, quality);
    if (result === 'unavailable') {
      return res.status(503).json({
        error: 'Review storage is unavailable; the review was not saved.',
        code: 'REVIEW_STORAGE_UNAVAILABLE',
      });
    }
    if (result === 'not_found') {
      return res.status(404).json({ error: 'Review card not found.' });
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to save review.' });
  }
});

// GET /api/learning/weaknesses
router.get('/weaknesses', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = req.userId;
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });
    const analysis = await progressService.analyzeWeaknesses(uid);
    res.json(analysis);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to analyze.' });
  }
});

export default router;
