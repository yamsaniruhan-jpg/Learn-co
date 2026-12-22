import { Router, Response } from 'express';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware';
import { Database, withUserLock, getDateInTimezone } from '../db';
import { findMasterQuestionById } from '../data/questionBankData';
import { CURRICULUM_DATA } from '../../src/data/curriculumData';
import { gradeQuestionAnswer, isValidSubmittedAnswer } from '../../src/utils/gradeAnswer';
import { QuestionSelectionEngine } from '../services/questionSelectionEngine';
import { resolveParameterizedQuestionById } from '../services/parameterizedQuestionGenerator';
import { invalidateUserAnalyticsCache } from '../services/adaptiveAnalyticsEngine';
import type {
  GamificationBadgeStatus,
  ChallengeMissionItem,
  UnlockableAvatar,
  UnlockableTheme,
} from '../../src/types/auth';

const router = Router();

const AVATAR_CATALOG: Array<Omit<UnlockableAvatar, 'unlocked' | 'selected'> & { minLevel: number }> = [
  {
    id: 'avatar-scholar',
    name: 'Scholar Owl',
    title: 'Default Explorer',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=LearnCoScholar',
    unlockRequirement: 'Unlocked from Day 1',
    minLevel: 1,
  },
  {
    id: 'avatar-newton',
    name: 'Calculus Prism',
    title: 'Analytical Thinker',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=CalculusPrism',
    unlockRequirement: 'Reach Level 2 (25 XP)',
    minLevel: 2,
  },
  {
    id: 'avatar-curie',
    name: 'Quantum Spark',
    title: 'Lab Pioneer',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=QuantumSpark',
    unlockRequirement: 'Reach Level 3 (100 XP)',
    minLevel: 3,
  },
  {
    id: 'avatar-turing',
    name: 'Circuit Cipher',
    title: 'Algorithm Tactician',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=CircuitCipher',
    unlockRequirement: 'Reach Level 4 (225 XP)',
    minLevel: 4,
  },
  {
    id: 'avatar-olympian',
    name: 'Olympiad Crown',
    title: 'Grandmaster Scholar',
    avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=OlympiadCrown',
    unlockRequirement: 'Reach Level 6 (625 XP)',
    minLevel: 6,
  },
];

const THEME_CATALOG: Array<Omit<UnlockableTheme, 'unlocked' | 'selected'> & { minLevel: number }> = [
  {
    id: 'theme-default',
    name: 'Royal Violet',
    description: 'Clean signature Learn-Co violet & teal academic palette',
    cssClass: 'theme-default',
    previewPrimary: '#6C5CE7',
    previewSecondary: '#00B8A9',
    unlockRequirement: 'Unlocked by default',
    minLevel: 1,
  },
  {
    id: 'theme-aurora',
    name: 'Aurora Ocean',
    description: 'Deep sapphire & glacier cyan focus theme',
    cssClass: 'theme-aurora',
    previewPrimary: '#2563EB',
    previewSecondary: '#06B6D4',
    unlockRequirement: 'Reach Level 2 (25 XP)',
    minLevel: 2,
  },
  {
    id: 'theme-emerald',
    name: 'Sage Forest',
    description: 'Calm botanical emerald & mint concentration palette',
    cssClass: 'theme-emerald',
    previewPrimary: '#059669',
    previewSecondary: '#14B8A6',
    unlockRequirement: 'Reach Level 3 (100 XP)',
    minLevel: 3,
  },
  {
    id: 'theme-solar',
    name: 'Amber Observatory',
    description: 'Warm sunset amber & indigo observatory contrast',
    cssClass: 'theme-solar',
    previewPrimary: '#D97706',
    previewSecondary: '#4F46E5',
    unlockRequirement: 'Reach Level 5 (400 XP)',
    minLevel: 5,
  },
];

function getWeekKey(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (!Number.isFinite(d.getTime())) return dateStr.slice(0, 7);
  const start = new Date(d.getTime());
  start.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return start.toISOString().split('T')[0];
}

function buildGamificationState(userId: string) {
  const profile = Database.getProfile(userId);
  const gam = Database.getGamification(userId)!;
  const extras = Database.getGamificationExtras(userId);
  const attempts = Database.getUserAttempts(userId);
  const notes = Database.listSavedNotes(userId);
  const flashcards = Database.listSavedFlashcards(userId);

  const tz = profile?.timezone || 'UTC';
  const todayStr = getDateInTimezone(tz);
  const weekStartStr = getWeekKey(todayStr);

  const totalAttempts = attempts.length;
  const correctAttempts = attempts.filter((a) => a.isCorrect).length;
  const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;
  const distinctSubjects = new Set(attempts.filter((a) => a.isCorrect).map((a) => a.subjectId)).size;

  const todayAttempts = attempts.filter((a) => a.submittedAt.startsWith(todayStr));
  const todayCorrect = todayAttempts.filter((a) => a.isCorrect).length;

  const weekStartMs = new Date(`${weekStartStr}T00:00:00Z`).getTime();
  const weekAttempts = attempts.filter((a) => new Date(a.submittedAt).getTime() >= weekStartMs);
  const weekCorrect = weekAttempts.filter((a) => a.isCorrect).length;

  const badges: GamificationBadgeStatus[] = [
    {
      id: 'badge-first-solve',
      title: 'First Spark',
      description: 'Answer your first question correctly',
      category: 'mastery',
      tier: 'bronze',
      unlocked: correctAttempts >= 1,
      progress: Math.min(1, correctAttempts),
      target: 1,
      xpBonus: 10,
    },
    {
      id: 'badge-solver-10',
      title: 'Steady Momentum',
      description: 'Answer 10 questions accurately',
      category: 'mastery',
      tier: 'silver',
      unlocked: correctAttempts >= 10,
      progress: Math.min(10, correctAttempts),
      target: 10,
      xpBonus: 25,
    },
    {
      id: 'badge-solver-50',
      title: 'Centurion Apprentice',
      description: 'Reach 50 verified correct answers',
      category: 'mastery',
      tier: 'gold',
      unlocked: correctAttempts >= 50,
      progress: Math.min(50, correctAttempts),
      target: 50,
      xpBonus: 60,
    },
    {
      id: 'badge-precision-80',
      title: 'Precision Scholar',
      description: 'Maintain 80%+ accuracy across 10+ attempts',
      category: 'mastery',
      tier: 'gold',
      unlocked: totalAttempts >= 10 && accuracy >= 80,
      progress: totalAttempts >= 10 ? accuracy : totalAttempts,
      target: totalAttempts >= 10 ? 80 : 10,
      xpBonus: 40,
    },
    {
      id: 'badge-polymath',
      title: 'STEM Polymath',
      description: 'Solve correctly across 3+ subjects',
      category: 'mastery',
      tier: 'silver',
      unlocked: distinctSubjects >= 3,
      progress: Math.min(3, distinctSubjects),
      target: 3,
      xpBonus: 30,
    },
    {
      id: 'badge-streak-3',
      title: '3-Day Consistency',
      description: 'Reach a 3-day active study streak',
      category: 'streak',
      tier: 'bronze',
      unlocked: (gam.longestStreak || 0) >= 3,
      progress: Math.min(3, gam.longestStreak || 0),
      target: 3,
      xpBonus: 20,
    },
    {
      id: 'badge-streak-7',
      title: '7-Day Unbroken',
      description: 'Maintain a full week study streak',
      category: 'streak',
      tier: 'silver',
      unlocked: (gam.longestStreak || 0) >= 7,
      progress: Math.min(7, gam.longestStreak || 0),
      target: 7,
      xpBonus: 50,
    },
    {
      id: 'badge-survival-5',
      title: 'Iron Survivalist',
      description: 'Hit a 5-question streak in Survival Mode',
      category: 'arena',
      tier: 'silver',
      unlocked: (extras.survivalBestStreak || 0) >= 5,
      progress: Math.min(5, extras.survivalBestStreak || 0),
      target: 5,
      xpBonus: 35,
    },
    {
      id: 'badge-boss-slayer',
      title: 'Chapter Boss Conqueror',
      description: 'Defeat at least 1 Chapter Boss Battle',
      category: 'arena',
      tier: 'gold',
      unlocked: (extras.completedChapterBosses || []).length >= 1,
      progress: Math.min(1, (extras.completedChapterBosses || []).length),
      target: 1,
      xpBonus: 40,
    },
    {
      id: 'badge-note-crafter',
      title: 'Knowledge Architect',
      description: 'Save 3+ study notes or flashcards',
      category: 'notes',
      tier: 'bronze',
      unlocked: notes.length + flashcards.length >= 3,
      progress: Math.min(3, notes.length + flashcards.length),
      target: 3,
      xpBonus: 15,
    },
  ];

  const claimedSet = new Set(extras.claimedMissionKeys || []);

  const missions: ChallengeMissionItem[] = [
    {
      id: 'daily-solve-3',
      scope: 'daily',
      title: 'Daily Warmup',
      description: 'Solve 3 practice questions today',
      progress: Math.min(3, todayAttempts.length),
      target: 3,
      completed: todayAttempts.length >= 3,
      claimed: claimedSet.has(`mission:daily-solve-3:${todayStr}`),
      xpReward: 20,
      rewardKey: `mission:daily-solve-3:${todayStr}`,
    },
    {
      id: 'daily-accurate-2',
      scope: 'daily',
      title: 'Sharp Precision',
      description: 'Answer 2 questions correctly today',
      progress: Math.min(2, todayCorrect),
      target: 2,
      completed: todayCorrect >= 2,
      claimed: claimedSet.has(`mission:daily-accurate-2:${todayStr}`),
      xpReward: 25,
      rewardKey: `mission:daily-accurate-2:${todayStr}`,
    },
    {
      id: 'weekly-sprint-15',
      scope: 'weekly',
      title: 'Weekly Scholar Sprint',
      description: 'Answer 15 questions correctly this week',
      progress: Math.min(15, weekCorrect),
      target: 15,
      completed: weekCorrect >= 15,
      claimed: claimedSet.has(`mission:weekly-sprint-15:${weekStartStr}`),
      xpReward: 75,
      rewardKey: `mission:weekly-sprint-15:${weekStartStr}`,
    },
    {
      id: 'weekly-notes-2',
      scope: 'weekly',
      title: 'Study Archive Builder',
      description: 'Save 2 notes or flashcards to your personal library',
      progress: Math.min(2, notes.length + flashcards.length),
      target: 2,
      completed: notes.length + flashcards.length >= 2,
      claimed: claimedSet.has(`mission:weekly-notes-2:${weekStartStr}`),
      xpReward: 35,
      rewardKey: `mission:weekly-notes-2:${weekStartStr}`,
    },
  ];

  const level = gam.level || 1;
  const avatars: UnlockableAvatar[] = AVATAR_CATALOG.map((item) => ({
    ...item,
    unlocked: level >= item.minLevel,
    selected: (extras.selectedAvatarId || 'avatar-scholar') === item.id,
  }));

  const themes: UnlockableTheme[] = THEME_CATALOG.map((item) => ({
    ...item,
    unlocked: level >= item.minLevel,
    selected: (extras.selectedThemeId || 'theme-default') === item.id,
  }));

  const mysteryCompletedToday = (extras.mysteryCompletedDates || []).includes(todayStr);

  return {
    gamification: gam,
    extras,
    badges,
    missions,
    avatars,
    themes,
    mysteryChallenge: {
      date: todayStr,
      completedToday: mysteryCompletedToday,
      bonusXp: 40,
      title: 'Daily Mystery Challenge',
      description: '3 unexpected cross-subject questions against a 3-minute clock.',
    },
    recentRewards: Database.getUserXpTransactions(userId).slice(0, 8),
  };
}

// Active mystery/survival challenges tracked server-side per user session
const activeMysteryChallenges = new Map<string, { userId: string; dateStr: string; questionIds: string[]; createdAtMs: number }>();
const MAX_MYSTERY_CHALLENGES = 500;
const MYSTERY_TTL_MS = 2 * 60 * 60 * 1000;

function pruneMysteryChallenges() {
  const cutoff = Date.now() - MYSTERY_TTL_MS;
  for (const [id, entry] of activeMysteryChallenges.entries()) {
    if (entry.createdAtMs < cutoff) {
      activeMysteryChallenges.delete(id);
    }
  }
  while (activeMysteryChallenges.size >= MAX_MYSTERY_CHALLENGES) {
    const oldest = activeMysteryChallenges.keys().next().value;
    if (!oldest) break;
    activeMysteryChallenges.delete(oldest);
  }
}

// GET /api/gamification/summary
router.get('/summary', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const summary = buildGamificationState(req.userId!);
    res.json({ success: true, ...summary });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load gamification summary.' });
  }
});

// POST /api/gamification/claim-mission
router.post('/claim-mission', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const missionId = String(req.body?.missionId || '').trim();
    if (!missionId) {
      res.status(400).json({ error: 'missionId is required.' });
      return;
    }

    const result = await withUserLock(userId, async () => {
      const state = buildGamificationState(userId);
      const mission = state.missions.find((m) => m.id === missionId);
      if (!mission) {
        return { status: 404, body: { error: 'Mission not found.' } };
      }
      if (!mission.completed) {
        return { status: 400, body: { error: 'Complete the mission objective before claiming its reward.' } };
      }
      if (mission.claimed) {
        return { status: 409, body: { error: 'Mission reward already claimed.', code: 'ALREADY_CLAIMED' } };
      }

      const extras = Database.getGamificationExtras(userId);
      if (!extras.claimedMissionKeys.includes(mission.rewardKey)) {
        extras.claimedMissionKeys.push(mission.rewardKey);
        Database.saveGamificationExtras(extras);
      }

      const award = Database.awardVerifiedActivityXp({
        userId,
        amount: mission.xpReward,
        rewardKey: mission.rewardKey,
        reason: 'MISSION_REWARD',
        metadata: { missionId: mission.id, title: mission.title },
      });

      invalidateUserAnalyticsCache(userId);
      mission.claimed = true;
      state.gamification = Database.getGamification(userId)!;
      state.extras = extras;
      state.recentRewards = Database.getUserXpTransactions(userId).slice(0, 8);
      return {
        status: 200,
        body: {
          success: true,
          awarded: award.awarded,
          xp: award.xp,
          level: award.level,
          summary: state,
        },
      };
    });

    res.status(result.status).json(result.body);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to claim mission.' });
  }
});

// POST /api/gamification/select-avatar
router.post('/select-avatar', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const avatarId = String(req.body?.avatarId || '').trim();
    const state = buildGamificationState(userId);
    const target = state.avatars.find((a) => a.id === avatarId);
    if (!target) {
      res.status(404).json({ error: 'Avatar not found.' });
      return;
    }
    if (!target.unlocked) {
      res.status(403).json({ error: `Avatar locked. ${target.unlockRequirement}.` });
      return;
    }

    const extras = Database.getGamificationExtras(userId);
    extras.selectedAvatarId = target.id;
    Database.saveGamificationExtras(extras);
    const updatedProfile = Database.updateProfile(userId, {
      avatarUrl: target.avatarUrl,
      selectedAvatarId: target.id,
    });

    res.json({ success: true, profile: updatedProfile, selectedAvatarId: target.id });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to update avatar.' });
  }
});

// POST /api/gamification/select-theme
router.post('/select-theme', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const themeId = String(req.body?.themeId || '').trim();
    const state = buildGamificationState(userId);
    const target = state.themes.find((t) => t.id === themeId);
    if (!target) {
      res.status(404).json({ error: 'Theme not found.' });
      return;
    }
    if (!target.unlocked) {
      res.status(403).json({ error: `Theme locked. ${target.unlockRequirement}.` });
      return;
    }

    const extras = Database.getGamificationExtras(userId);
    extras.selectedThemeId = target.id;
    Database.saveGamificationExtras(extras);
    const updatedProfile = Database.updateProfile(userId, { selectedThemeId: target.id });

    res.json({ success: true, profile: updatedProfile, selectedThemeId: target.id });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to update theme.' });
  }
});

// POST /api/gamification/mystery-challenge/start
router.post('/mystery-challenge/start', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const profile = Database.getProfile(userId);
    const todayStr = getDateInTimezone(profile?.timezone || 'UTC');
    const extras = Database.getGamificationExtras(userId);

    if ((extras.mysteryCompletedDates || []).includes(todayStr)) {
      res.status(409).json({ error: 'Today\'s Mystery Challenge has already been completed!', code: 'MYSTERY_COMPLETED' });
      return;
    }

    const questions = QuestionSelectionEngine.selectPracticeSession(userId, {
      questionCount: 3,
      difficultyMode: 'calibrated_ladder',
      timed: true,
      timeLimitSeconds: 180,
    });

    pruneMysteryChallenges();
    const challengeId = `mys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    activeMysteryChallenges.set(challengeId, {
      userId,
      dateStr: todayStr,
      questionIds: questions.map((q) => q.id),
      createdAtMs: Date.now(),
    });

    const sanitized = questions.map(({ correctAnswer: _ca, explanation: _ex, stepByStepSolution: _st, ...rest }) => rest);
    res.json({
      success: true,
      challengeId,
      date: todayStr,
      timeLimitSeconds: 180,
      questions: sanitized,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to launch Mystery Challenge.' });
  }
});

// POST /api/gamification/mystery-challenge/submit
router.post('/mystery-challenge/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const challengeId = String(req.body?.challengeId || '').trim();
    const answers = (req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {}) as Record<string, any>;

    if (!challengeId) {
      res.status(400).json({ error: 'challengeId is required.' });
      return;
    }

    const result = await withUserLock(userId, async () => {
      const record = activeMysteryChallenges.get(challengeId);
      if (!record || record.userId !== userId) {
        return { status: 404, body: { error: 'Mystery Challenge session not found or expired.' } };
      }
      activeMysteryChallenges.delete(challengeId);

      let correctCount = 0;
      const reviews: any[] = [];

      for (const qId of record.questionIds) {
        const bankQ =
          findMasterQuestionById(qId) ||
          resolveParameterizedQuestionById(qId);
        if (!bankQ) continue;
        const userAns = answers[qId];
        const valid = isValidSubmittedAnswer(userAns);
        const isCorrect = valid ? gradeQuestionAnswer(bankQ, userAns) : false;
        if (isCorrect) correctCount++;
        reviews.push({
          questionId: bankQ.id,
          questionText: bankQ.questionText,
          correctAnswer: bankQ.correctAnswer,
          userAnswer: valid ? userAns : null,
          isCorrect,
          explanation: bankQ.explanation,
        });
      }

      const passed = correctCount >= 2;
      const bonusXp = passed ? 40 : correctCount * 10;
      let award = { awarded: 0, xp: Database.getGamification(userId)?.xp || 0, level: Database.getGamification(userId)?.level || 1 };

      if (bonusXp > 0) {
        const extras = Database.getGamificationExtras(userId);
        if (!extras.mysteryCompletedDates.includes(record.dateStr)) {
          extras.mysteryCompletedDates.push(record.dateStr);
          Database.saveGamificationExtras(extras);
        }
        award = Database.awardVerifiedActivityXp({
          userId,
          amount: bonusXp,
          rewardKey: `mystery:${record.dateStr}`,
          reason: 'MYSTERY_CHALLENGE',
          metadata: { correctCount, total: record.questionIds.length },
        });
      }

      invalidateUserAnalyticsCache(userId);
      return {
        status: 200,
        body: {
          success: true,
          passed,
          correctCount,
          totalQuestions: record.questionIds.length,
          xpAwarded: award.awarded,
          xp: award.xp,
          level: award.level,
          reviews,
        },
      };
    });

    res.status(result.status).json(result.body);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to grade Mystery Challenge.' });
  }
});

// POST /api/gamification/survival/start
router.post('/survival/start', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const subjectId = req.body?.subjectId && req.body.subjectId !== 'all' ? req.body.subjectId : undefined;
    const questions = QuestionSelectionEngine.selectPracticeSession(userId, {
      subjectId,
      questionCount: 15,
      difficultyMode: 'calibrated_ladder',
      timed: false,
      mode: 'survival',
    });
    res.json({
      success: true,
      runId: `surv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      questions,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to start Survival Mode.' });
  }
});

// POST /api/gamification/survival/complete
router.post('/survival/complete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const runId = String(req.body?.runId || '').trim();
    const submittedAnswers = Array.isArray(req.body?.submissions) ? req.body.submissions : [];

    if (!runId || runId.length > 100) {
      res.status(400).json({ error: 'Valid runId is required.' });
      return;
    }

    const result = await withUserLock(userId, async () => {
      // Server-verify every question answered in the survival run
      let verifiedStreak = 0;
      for (const item of submittedAnswers.slice(0, 50)) {
        if (!item || typeof item !== 'object' || typeof item.questionId !== 'string') break;
        const qId = item.questionId;
        const bankQ =
          findMasterQuestionById(qId) ||
          resolveParameterizedQuestionById(qId);
        if (!bankQ || !isValidSubmittedAnswer(item.selectedAnswer)) break;
        if (!gradeQuestionAnswer(bankQ, item.selectedAnswer)) break;
        verifiedStreak += 1;
      }

      const extras = Database.getGamificationExtras(userId);
      const isNewBest = verifiedStreak > (extras.survivalBestStreak || 0);
      if (isNewBest) {
        extras.survivalBestStreak = verifiedStreak;
        Database.saveGamificationExtras(extras);
      }

      const bonusXp = verifiedStreak >= 3 ? Math.min(80, verifiedStreak * 5) : 0;
      let award = { awarded: 0, xp: Database.getGamification(userId)?.xp || 0, level: Database.getGamification(userId)?.level || 1 };
      if (bonusXp > 0) {
        award = Database.awardVerifiedActivityXp({
          userId,
          amount: bonusXp,
          rewardKey: `survival:${runId}`,
          reason: 'SURVIVAL_BONUS',
          metadata: { verifiedStreak },
        });
      }

      invalidateUserAnalyticsCache(userId);
      return {
        success: true,
        verifiedStreak,
        bestStreak: extras.survivalBestStreak,
        isNewBest,
        xpAwarded: award.awarded,
        xp: award.xp,
        level: award.level,
      };
    });

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to record survival run.' });
  }
});

// POST /api/gamification/boss/complete
router.post('/boss/complete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const chapterId = String(req.body?.chapterId || '').trim();
    const submissions = Array.isArray(req.body?.submissions) ? req.body.submissions : [];

    const chapterExists = CURRICULUM_DATA.some((sub) => sub.chapters.some((ch) => ch.id === chapterId));
    if (!chapterExists) {
      res.status(404).json({ error: 'Curriculum chapter not found.' });
      return;
    }

    const result = await withUserLock(userId, async () => {
      let total = 0;
      let correct = 0;

      for (const item of submissions.slice(0, 20)) {
        const qId = String(item?.questionId || '');
        const bankQ =
          findMasterQuestionById(qId) ||
          resolveParameterizedQuestionById(qId);
        if (!bankQ) continue;
        total += 1;
        if (isValidSubmittedAnswer(item?.selectedAnswer) && gradeQuestionAnswer(bankQ, item.selectedAnswer)) {
          correct += 1;
        }
      }

      const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
      const defeated = total >= 3 && accuracy >= 70;
      let award = { awarded: 0, xp: Database.getGamification(userId)?.xp || 0, level: Database.getGamification(userId)?.level || 1 };

      if (defeated) {
        const extras = Database.getGamificationExtras(userId);
        if (!extras.completedChapterBosses.includes(chapterId)) {
          extras.completedChapterBosses.push(chapterId);
          Database.saveGamificationExtras(extras);
        }
        award = Database.awardVerifiedActivityXp({
          userId,
          amount: 50,
          rewardKey: `boss-defeat:${chapterId}`,
          reason: 'BOSS_DEFEAT',
          metadata: { chapterId, accuracy },
        });
      }

      invalidateUserAnalyticsCache(userId);
      return {
        success: true,
        chapterId,
        defeated,
        correct,
        total,
        accuracy,
        xpAwarded: award.awarded,
        xp: award.xp,
        level: award.level,
      };
    });

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to evaluate Chapter Boss Battle.' });
  }
});

export default router;
