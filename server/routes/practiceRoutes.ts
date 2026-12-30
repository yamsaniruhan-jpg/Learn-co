import { Router, Response } from 'express';
import { Database } from '../db';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware';
import { XpEngine } from '../xpEngine';
import { findMasterQuestionById } from '../data/questionBankData';
import { invalidateUserAnalyticsCache } from '../services/adaptiveAnalyticsEngine';
import { isValidSubmittedAnswer } from '../../src/utils/gradeAnswer';
import { resolveParameterizedQuestionById } from '../services/parameterizedQuestionGenerator';
import { getSolvedQuestionIdsFromSql } from '../../src/db/persistence';

const router = Router();

// GET /api/practice/quota
router.get('/quota', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const quota = XpEngine.getDailyQuota(userId);
    res.json({ quota });
  } catch (err: any) {
    console.error('Failed to fetch practice quota.', err);
    res.status(500).json({ error: 'Failed to fetch practice quota.' });
  }
});

// POST /api/practice/submit-attempt
router.post('/submit-attempt', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    let {
      attemptId,
      questionId,
      subjectId,
      topicId,
      subtopicId,
      conceptId,
      difficulty,
      questionText,
      selectedAnswer,
      correctAnswer,
      isCorrect,
      explanation,
      stepByStepSolution,
      solvingTimeSeconds,
      timeSpentSeconds,
      hintsRevealedCount,
      hintsUsedCount,
    } = req.body;

    // Reject incomplete submissions. Previously an empty body was accepted and
    // persisted an attempt with `questionId: undefined`, silently corrupting
    // mastery, accuracy and exam-readiness calculations.
    const invalidFields: string[] = [];
    if (!questionId || typeof questionId !== 'string') invalidFields.push('questionId');
    if (!subjectId || typeof subjectId !== 'string') invalidFields.push('subjectId');
    if (typeof isCorrect !== 'boolean') invalidFields.push('isCorrect');
    if (!isValidSubmittedAnswer(selectedAnswer)) invalidFields.push('selectedAnswer');
    if (correctAnswer !== undefined && !isValidSubmittedAnswer(correctAnswer)) invalidFields.push('correctAnswer');

    if (invalidFields.length > 0) {
      res.status(400).json({
        success: false,
        error: `Invalid attempt payload. Missing or invalid: ${invalidFields.join(', ')}.`,
        code: 'INVALID_ATTEMPT',
      });
      return;
    }

    // Keep client-reported metadata finite and bounded before it reaches XP,
    // streak, and analytics records. Bank question correctness is still
    // calculated independently by the server-side question bank.
    const submittedTime = solvingTimeSeconds ?? timeSpentSeconds ?? 0;
    const submittedHints = hintsRevealedCount ?? hintsUsedCount ?? 0;
    if (typeof submittedTime !== 'number' || !Number.isFinite(submittedTime) || submittedTime < 0 || submittedTime > 7200) {
      res.status(400).json({ success: false, error: 'solvingTimeSeconds must be a number between 0 and 7200.', code: 'INVALID_ATTEMPT_METADATA' });
      return;
    }
    if (typeof submittedHints !== 'number' || !Number.isInteger(submittedHints) || submittedHints < 0 || submittedHints > 20) {
      res.status(400).json({ success: false, error: 'hintsRevealedCount must be an integer between 0 and 20.', code: 'INVALID_ATTEMPT_METADATA' });
      return;
    }

    if (attemptId !== undefined && (typeof attemptId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(attemptId) || ['__proto__', 'constructor', 'prototype'].includes(attemptId))) {
      res.status(400).json({ error: 'Invalid attempt ID.', code: 'INVALID_ATTEMPT_ID' });
      return;
    }
    if (!attemptId) {
      attemptId = `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    }

    // A bank or server-parameterized question must always be graded and recorded using
    // server-owned metadata. A caller-supplied answer key must never override the bank.
    const bankQuestion =
      findMasterQuestionById(questionId) ||
      resolveParameterizedQuestionById(questionId);
    if (bankQuestion) {
      subjectId = bankQuestion.subjectId;
      topicId = bankQuestion.topicId;
      conceptId = bankQuestion.conceptId;
      difficulty = bankQuestion.difficulty;
      questionText = bankQuestion.questionText;
      correctAnswer = Array.isArray(bankQuestion.correctAnswer)
        ? bankQuestion.correctAnswer.join(', ')
        : bankQuestion.correctAnswer;
      explanation = bankQuestion.explanation;
      stepByStepSolution = bankQuestion.stepByStepSolution;
    }

    // For unverified questions with no answer key, retain the client's
    // self-check result explicitly rather than inventing a conflicting key.
    const unverifiedCorrect = !bankQuestion && correctAnswer === undefined ? isCorrect : undefined;
    if (correctAnswer === undefined) correctAnswer = 'Answer key unavailable (self-check)';
    if (Array.isArray(correctAnswer)) correctAnswer = correctAnswer.join(', ');

    const result = await XpEngine.submitAttempt(userId, {
      attemptId,
      questionId: questionId || `q-custom-${Date.now()}`,
      subjectId: subjectId || 'math',
      topicId: topicId || 'General Practice',
      subtopicId,
      conceptId,
      difficulty: difficulty || 'medium',
      questionText: questionText || '',
      selectedAnswer: selectedAnswer ?? '',
      correctAnswer: correctAnswer ?? '',
      unverifiedCorrect,
      explanation: explanation || '',
      stepByStepSolution,
      solvingTimeSeconds: submittedTime,
      hintsRevealedCount: submittedHints,
    });

    invalidateUserAnalyticsCache(userId);

    res.json({
      success: true,
      ...result,
      xpEarned: result.xpAwarded,
      dailyQuotaRemaining: result.dailyAllowanceRemaining,
    });
  } catch (err: any) {
    const status = err.statusCode || 500;
    if (status >= 500) {
      console.error('[practice/submit-attempt] Unexpected failure:', err);
    }
    res.status(status).json({
      error: status >= 500 ? 'Failed to process question attempt.' : (err.message || 'Failed to process question attempt.'),
      code: status >= 500 ? 'ATTEMPT_ERROR' : (err.code || 'ATTEMPT_ERROR'),
    });
  }
});

// GET /api/practice/history
router.get('/history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const attempts = Database.getUserAttempts(userId);
    res.json({ attempts });
  } catch (err: any) {
    console.error('Failed to fetch attempt history.', err);
    res.status(500).json({ error: 'Failed to fetch attempt history.' });
  }
});

// GET /api/practice/solved-ids
router.get('/solved-ids', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const memoryIds = Database.getUserAttempts(userId).map((a) => a.questionId);
    const sqlIds = await getSolvedQuestionIdsFromSql(userId);
    const solvedIds = Array.from(new Set([...memoryIds, ...sqlIds].filter(Boolean)));
    res.json({
      success: true,
      solvedIds,
      solvedCount: solvedIds.length,
    });
  } catch (err: any) {
    console.error('Failed to fetch solved question IDs.', err);
    res.status(500).json({ error: 'Failed to fetch solved question IDs.' });
  }
});

export default router;
