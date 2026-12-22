import { Router, Response } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware';
import aiRateLimiter from '../middleware/aiRateLimit';
import {
  advanceGlobalRaidRound,
  allocateStat,
  awardActivityBadge,
  awardMiniGameReward,
  buyShopItem,
  changeRpgClass,
  checkExerciseForm,
  claimDailyChest,
  completeCodingLesson,
  debugCodeSnippet,
  generateAiFlashcards,
  generateAiGoals,
  generateCodeSnippet,
  generateCustomTopicTest,
  generateWeeklyExam,
  generateWorkoutPlan,
  getAchieversState,
  handleGlobalSiegeLoss,
  logWorkoutSession,
  mutateFlashcard,
  mutateGlobalBounty,
  mutateGoal,
  mutateSchedule,
  proposeWeeklyTopic,
  resolveAchieversMistake,
  runNamedMentorChat,
  runSandboxCode,
  scanTextbookPage,
  strikeBoss,
  strikeGlobalRaid,
  submitCustomTopicTest,
  submitWeeklyExam,
  toggleLowEnergy,
  useConsumable,
  voteWeeklyTopic,
} from '../services/achieversService';

const router = Router();

function sendAchieversError(res: Response, err: any, fallbackMessage: string) {
  const status =
    err?.statusCode === 403 || err?.statusCode === 429 || err?.statusCode === 402 || err?.statusCode === 503
      ? err.statusCode
      : 400;
  res.status(status).json({
    success: false,
    error: err?.message || fallbackMessage,
    ...(err?.code ? { code: err.code } : {}),
  });
}

router.get('/state', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data = await getAchieversState(req.userId!);
    res.json({ success: true, ...data });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to load Achievers state.' });
  }
});

router.post('/class', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await changeRpgClass(req.userId!, req.body?.rpgClass);
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to switch RPG class.' });
  }
});

router.post('/allocate-stat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await allocateStat(req.userId!, req.body?.stat);
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to allocate stat.' });
  }
});

router.post('/daily-chest', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await claimDailyChest(req.userId!);
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Daily chest already claimed.' });
  }
});

router.post('/boss-strike', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await strikeBoss(req.userId!, req.body || {});
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Boss strike failed.' });
  }
});

router.post('/shop/buy', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await buyShopItem(req.userId!, req.body?.itemId);
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Purchase failed.' });
  }
});

router.post('/consumable/use', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await useConsumable(req.userId!, req.body?.consumableId);
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Consumable activation failed.' });
  }
});

router.post('/goals', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await mutateGoal(req.userId!, req.body?.action, req.body || {});
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Goal update failed.' });
  }
});

router.post('/schedule', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await mutateSchedule(req.userId!, req.body?.action, req.body || {});
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Schedule update failed.' });
  }
});

router.post('/flashcards', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.body?.quality !== undefined && typeof req.body.quality !== 'number') {
      res.status(400).json({ success: false, error: 'Flashcard quality rating must be a number between 0 and 5.' });
      return;
    }
    const profile = await mutateFlashcard(req.userId!, req.body?.action, req.body || {});
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Flashcard update failed.' });
  }
});

router.post('/workout-log', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await logWorkoutSession(req.userId!, req.body || {});
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Workout log failed.' });
  }
});

router.post('/toggle-low-energy', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await toggleLowEnergy(req.userId!, Boolean(req.body?.isLowEnergy));
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Toggle failed.' });
  }
});

router.post('/coding-lesson', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await completeCodingLesson(
      req.userId!,
      String(req.body?.lessonId || ''),
      req.body?.checkpointIndex
    );
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Lesson completion failed.' });
  }
});

router.post('/minigame-reward', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await awardMiniGameReward(req.userId!, req.body || {});
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Mini-game reward failed.' });
  }
});

router.post('/badge', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await awardActivityBadge(req.userId!, String(req.body?.badgeId || ''));
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Badge award failed.' });
  }
});

router.post('/mistakes/resolve', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await resolveAchieversMistake(req.userId!, String(req.body?.mistakeId || ''));
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Resolve mistake failed.' });
  }
});

router.post('/global/strike', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await strikeGlobalRaid(req.userId!, req.body?.damage);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Global raid strike failed.' });
  }
});

router.post('/global/next-round', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await advanceGlobalRaidRound(req.userId!);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Next raid round failed.' });
  }
});

router.post('/global/loss', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await handleGlobalSiegeLoss(req.userId!, Number(req.body?.roundNumber || 1));
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Siege penalty failed.' });
  }
});

router.post('/bounties', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await mutateGlobalBounty(req.userId!, req.body?.action, req.body || {});
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Bounty action failed.' });
  }
});

router.post('/weekly/vote', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await voteWeeklyTopic(req.userId!, String(req.body?.topicId || ''));
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Vote failed.' });
  }
});

router.post('/weekly/propose', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await proposeWeeklyTopic(req.userId!, String(req.body?.title || ''));
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Topic proposal failed.');
  }
});

router.post('/weekly/generate-exam', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await generateWeeklyExam(req.userId!, req.body?.customTopic);
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Weekly exam generation failed.');
  }
});

router.post('/weekly/submit-exam', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const answers = req.body?.answers;
    if (answers !== undefined && (!answers || typeof answers !== 'object' || Array.isArray(answers))) {
      res.status(400).json({ success: false, error: 'Exam answers must be a key-value map.' });
      return;
    }
    const result = await submitWeeklyExam(req.userId!, answers || {});
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Exam grading failed.' });
  }
});

router.post('/mentor-chat', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await runNamedMentorChat({
      userId: req.userId!,
      mentorId: String(req.body?.mentorId || 'mike'),
      message: String(req.body?.message || ''),
      history: req.body?.history,
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Mentor chat failed.');
  }
});

router.post('/workout-plan', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await generateWorkoutPlan({
      userId: req.userId!,
      energyLevel: String(req.body?.energyLevel || 'normal'),
      sorenessNote: req.body?.sorenessNote,
      goalFocus: req.body?.goalFocus,
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Workout plan generation failed.');
  }
});

router.post('/form-check', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await checkExerciseForm({
      userId: req.userId!,
      imageBase64: String(req.body?.imageBase64 || ''),
      exercise: String(req.body?.exercise || 'Squat'),
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Form check failed.');
  }
});

router.post('/ai-goals', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await generateAiGoals({
      userId: req.userId!,
      focusTopic: String(req.body?.focusTopic || 'STEM & Conditioning'),
      timeframe: req.body?.timeframe || 'daily',
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'AI goal generation failed.');
  }
});

router.post('/code-generate', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await generateCodeSnippet({
      userId: req.userId!,
      language: String(req.body?.language || 'Python'),
      prompt: String(req.body?.prompt || ''),
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Code generation failed.');
  }
});

router.post('/code-debug', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await debugCodeSnippet({
      userId: req.userId!,
      language: String(req.body?.language || 'Python'),
      code: String(req.body?.code || ''),
      stderr: String(req.body?.stderr || ''),
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Code debugging failed.');
  }
});

router.post('/code-run', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await runSandboxCode({
      userId: req.userId!,
      language: String(req.body?.language || 'Python'),
      code: String(req.body?.code || ''),
      stdin: req.body?.stdin,
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    const status = err?.statusCode === 503 ? 503 : 400;
    res.status(status).json({
      success: false,
      error: err?.message || 'Code execution failed.',
      ...(err?.code ? { code: err.code } : {}),
    });
  }
});

router.post('/scan-textbook', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await scanTextbookPage({
      userId: req.userId!,
      imageBase64: req.body?.imageBase64,
      noteText: req.body?.noteText,
      subject: req.body?.subject,
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Textbook scan failed.');
  }
});

router.post('/custom-test', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await generateCustomTopicTest({
      userId: req.userId!,
      topic: String(req.body?.topic || 'Physics & Calculus'),
      difficulty: req.body?.difficulty,
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    sendAchieversError(res, err, 'Custom test generation failed.');
  }
});

router.post('/custom-test/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const answers = req.body?.answers;
    if (answers !== undefined && (!answers || typeof answers !== 'object' || Array.isArray(answers))) {
      res.status(400).json({ success: false, error: 'Test answers must be a key-value map.' });
      return;
    }
    const result = await submitCustomTopicTest(
      req.userId!,
      String(req.body?.testId || ''),
      answers || {}
    );
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Custom test grading failed.' });
  }
});

router.post('/flashcards-generate', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await generateAiFlashcards({
      userId: req.userId!,
      topic: String(req.body?.topic || 'STEM Foundations'),
    });
    res.json({ success: true, profile });
  } catch (err: any) {
    sendAchieversError(res, err, 'AI flashcard generation failed.');
  }
});

export default router;
