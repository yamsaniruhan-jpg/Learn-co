import '../../styles/dashboard.css';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Zap,
  Target,
  BookOpen,
  Calendar,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Play,
  Compass,
  Trophy,
  Smartphone,
  RefreshCw,
  Bot,
  FlaskConical,
  Users,
  Mic,
  TrendingUp,
  BarChart3,
  Library,
  BookMarked,
  Award,
  HelpCircle,
  User,
  ShoppingBag,
  ShieldCheck,
  Flame,
  CloudCheck,
  Layers,
  Swords,
  GitBranch,
  Cpu,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { UserProfile, ConceptMastery, QuestionAttempt, SubjectId } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { calculateLevelFromXp } from '../../types/auth';
import { Leaderboard } from '../leaderboard/Leaderboard';
import { loadUserStreak, StreakData } from '../../utils/streakManager';
import { StreakModal } from '../common/StreakModal';
import {
  OfflineStorageManager,
  OfflineOlympiadPack,
  useNetworkStatus,
} from '../../utils/offlineStorage';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { syncClientToFirestore } from '../../services/clientFirestoreSync';
import { PlannerClient } from '../../services/plannerClient';
import { AuthClient } from '../../services/authClient';
import { AnalyticsClient } from '../../services/analyticsClient';
import { GamificationClient, GamificationSummaryResponse } from '../../services/gamificationClient';
import type { LearnerAnalyticsDashboardData } from '../../types/analytics';
import { buildGuestPlannerOverview } from '../../utils/guestMode';
import { StudyTask, StudyGoal } from '../../types/planner';
import {
  getDueReviewQueue,
  recordSM2Review,
  SM2CardState,
  SM2Quality,
} from '../../utils/spacedRepetition';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Progress } from '../ui/Progress';
import { EmptyState } from '../ui/EmptyState';
import { CardSkeleton } from '../ui/Skeleton';
import { notify } from '../ui/Toast';
import { DASHBOARD_FIGURE_PLATES, STUDIO_FIGURES } from '../../assets/figures';

interface DashboardViewProps {
  user: UserProfile;
  masteries: ConceptMastery[];
  attempts?: QuestionAttempt[];
  onNavigate: (tabId: string, context?: any) => void;
  onLaunchPractice?: () => void;
  onSelectSubject?: (subjectId: SubjectId) => void;
}

type NavGroup = 'popular' | 'study' | 'ai' | 'track' | 'all';

interface QuickDestination {
  id: string;
  routeTab?: string;
  context?: Record<string, any>;
  label: string;
  brief: string;
  group: Exclude<NavGroup, 'popular' | 'all'>;
  popular?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

const DESTINATIONS: QuickDestination[] = [
  { id: 'learn', label: 'Learn', brief: 'Study', group: 'study', popular: true, icon: BookOpen },
  { id: 'knowledge-tree', label: 'Knowledge Tree', brief: 'Skill Path', group: 'study', popular: true, icon: GitBranch },
  { id: 'practice', label: 'Practice', brief: 'Drills', group: 'study', popular: true, icon: Target },
  { id: 'survival', routeTab: 'practice', context: { mode: 'survival' }, label: 'Survival', brief: 'Gauntlet', group: 'study', icon: Flame },
  { id: 'ai-tools', label: 'AI Tools', brief: '6 Studios', group: 'ai', popular: true, icon: Cpu },
  { id: 'copilot', label: 'Doubts', brief: 'Tutor', group: 'ai', popular: true, icon: Bot },
  { id: 'ami', label: 'AMI AI', brief: 'Live Suite', group: 'ai', popular: true, icon: Sparkles },
  { id: 'create', label: 'Create', brief: 'Quizzes', group: 'ai', icon: Sparkles },
  { id: 'planner', label: 'Plan', brief: 'Schedule', group: 'track', popular: true, icon: Calendar },
  { id: 'focus', label: 'Focus', brief: 'Timer', group: 'study', icon: Clock },
  { id: 'mentor', label: 'Mentor', brief: 'Coach', group: 'track', icon: Compass },
  { id: 'achievers', label: 'Achievers', brief: 'RPG Hub', group: 'track', icon: Swords },
  { id: 'leaderboard', label: 'Ranks', brief: 'Standings', group: 'track', icon: Trophy },
  { id: 'simulations', label: 'Labs', brief: 'Science', group: 'ai', icon: FlaskConical },
  { id: 'study-rooms', label: 'Rooms', brief: 'Collab', group: 'study', icon: Users },
  { id: 'voice-exam', label: 'Voice', brief: 'Oral', group: 'ai', icon: Mic },
  { id: 'marketplace', label: 'Courses', brief: 'Modules', group: 'study', icon: ShoppingBag },
  { id: 'intelligence', label: 'Mistakes', brief: 'Errors', group: 'track', icon: BarChart3 },
  { id: 'forecaster', label: 'Forecast', brief: 'Readiness', group: 'track', icon: TrendingUp },
  { id: 'concepts', label: 'Graph', brief: 'Map', group: 'study', icon: Library },
  { id: 'digital-archive', label: 'Archive', brief: 'Books', group: 'study', icon: BookMarked },
  { id: 'saved', label: 'Saved', brief: 'Library', group: 'study', icon: BookMarked },
  { id: 'gamification', label: 'Badges', brief: 'Rewards', group: 'track', icon: Award },
  { id: 'offline-sync', label: 'Offline', brief: 'Sync', group: 'track', icon: RefreshCw },
  { id: 'user-guide', label: 'Guide', brief: 'Help', group: 'study', icon: HelpCircle },
  { id: 'profile', label: 'Profile', brief: 'Settings', group: 'track', icon: User },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  masteries,
  attempts = [],
  onNavigate,
  onLaunchPractice = () => onNavigate('practice'),
}) => {
  const authContext = useAuth();
  const gamification = authContext?.gamification;
  const authUser = authContext?.user;
  const authProfile = authContext?.profile ?? null;
  const isAuthenticated = Boolean(authContext?.isAuthenticated);

  const isGuestPreview = user.id === 'guest_scholar_id';
  const [streakData, setStreakData] = useState<StreakData>(() =>
    loadUserStreak(user.id || 'default_user')
  );
  const [showStreakModal, setShowStreakModal] = useState(false);

  const { isOnline, pendingOfflineCount, lastSyncedAt, triggerSync } = useNetworkStatus();
  const [packDownloading, setPackDownloading] = useState(false);
  const [olympiadPack, setOlympiadPack] = useState<OfflineOlympiadPack | null>(() =>
    OfflineStorageManager.getOlympiadPack()
  );
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);
  const { isInstalled } = usePWAInstall();

  const [upcomingTasks, setUpcomingTasks] = useState<StudyTask[]>([]);
  const [activeGoals, setActiveGoals] = useState<StudyGoal[]>([]);
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);
  const [isOverviewLoading, setIsOverviewLoading] = useState<boolean>(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [sm2Tick, setSm2Tick] = useState(0);
  const [navGroup, setNavGroup] = useState<NavGroup>('popular');
  const [analyticsDash, setAnalyticsDash] = useState<LearnerAnalyticsDashboardData | null>(null);
  const [gamSummary, setGamSummary] = useState<GamificationSummaryResponse | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState<boolean>(false);

  useEffect(() => {
    const handleUpdate = () => {
      setStreakData(loadUserStreak(user.id || 'default_user'));
    };
    handleUpdate();
    window.addEventListener('learnco_streak_updated', handleUpdate);
    return () => window.removeEventListener('learnco_streak_updated', handleUpdate);
  }, [user.id]);

  useEffect(() => {
    const refreshPack = () => setOlympiadPack(OfflineStorageManager.getOlympiadPack());
    window.addEventListener('learnco_olympiad_pack_updated', refreshPack);
    return () => window.removeEventListener('learnco_olympiad_pack_updated', refreshPack);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!AuthClient.hasSession()) {
      setAnalyticsDash(null);
      setGamSummary(null);
      return;
    }
    setTelemetryLoading(true);
    Promise.allSettled([AnalyticsClient.getDashboard(), GamificationClient.getSummary()])
      .then(([dashRes, gamRes]) => {
        if (cancelled) return;
        if (dashRes.status === 'fulfilled') setAnalyticsDash(dashRes.value);
        if (gamRes.status === 'fulfilled') setGamSummary(gamRes.value);
      })
      .finally(() => {
        if (!cancelled) setTelemetryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user.id, isAuthenticated]);

  const loadPlannerOverview = useCallback(async () => {
    setIsOverviewLoading(true);
    setOverviewError(null);
    if (!AuthClient.hasSession()) {
      const guestOverview = buildGuestPlannerOverview();
      const pending = guestOverview.tasks
        .filter((t) => t.status !== 'COMPLETED' && t.status !== 'SKIPPED')
        .slice(0, 4);
      setUpcomingTasks(pending);
      setActiveGoals((guestOverview.goals || []).filter((g) => g.status === 'ACTIVE').slice(0, 2));
      setIsOverviewLoading(false);
      return;
    }
    try {
      const res = await PlannerClient.getOverview();
      const pending = (res.tasks || [])
        .filter((t) => t.status !== 'COMPLETED' && t.status !== 'SKIPPED')
        .slice(0, 4);
      setUpcomingTasks(pending);
      setActiveGoals((res.goals || []).filter((g) => g.status === 'ACTIVE').slice(0, 2));
    } catch (err: any) {
      setOverviewError(err?.message || 'Could not load today’s schedule.');
      setUpcomingTasks([]);
      setActiveGoals([]);
    } finally {
      setIsOverviewLoading(false);
    }
  }, []);

  const handleCompleteTask = async (task: StudyTask, e: React.MouseEvent) => {
    e.stopPropagation();
    if (completingTaskId) return;
    setCompletingTaskId(task.id);
    try {
      if (AuthClient.hasSession()) {
        await PlannerClient.updateTaskStatus(task.id, 'COMPLETED');
      }
      setUpcomingTasks((prev) => prev.filter((t) => t.id !== task.id));
      notify(`Completed "${task.title}"`, 'success');
    } catch {
      notify('Could not update task status right now.', 'error');
    } finally {
      setCompletingTaskId(null);
    }
  };

  useEffect(() => {
    void loadPlannerOverview();
  }, [loadPlannerOverview, user.id]);

  // Robust Unified XP & Streak calculations (never fabricate a non-zero baseline)
  const uAny = user as unknown as Record<string, any>;
  const totalUserXp = Math.max(
    Number(uAny?.xp ?? 0),
    Number(gamification?.xp ?? 0),
    Number(authProfile?.xp ?? 0),
    Number(gamSummary?.gamification?.xp ?? 0)
  );
  const xpProgress = calculateLevelFromXp(totalUserXp);
  const solvedToday = Math.max(
    gamification?.dailyQuestionsSolvedToday ?? 0,
    Number(uAny?.dailyQuestionsSolvedToday ?? 0)
  );
  const dailyGoalTarget = 10;
  const dailyGoalPercent = Math.min(100, Math.round((solvedToday / dailyGoalTarget) * 100));

  const currentStreakDays = isGuestPreview ? 0 : Math.max(
    gamification?.currentStreak ?? 0,
    streakData.currentStreak ?? 0,
    Number(uAny?.currentStreak ?? 0),
    Number(authProfile?.currentStreak ?? 0)
  );
  const longestStreakDays = isGuestPreview ? 0 : Math.max(
    Number(uAny?.longestStreak ?? 0),
    Number(streakData.longestStreak ?? 0),
    currentStreakDays
  );

  // Real study telemetry derived strictly from authenticated analytics or actual local attempts
  const totalStudyMinutes =
    analyticsDash?.userStatistics?.totalStudyTimeMinutes ??
    authProfile?.studyTimeMinutesThisWeek ??
    user.studyTimeMinutesThisWeek ??
    0;

  const overallAccuracyValue: number | null = useMemo(() => {
    if (analyticsDash && analyticsDash.overallAccuracy !== null && analyticsDash.overallAccuracy !== undefined) {
      return Math.round(analyticsDash.overallAccuracy);
    }
    if (attempts.length > 0) {
      const correct = attempts.filter((a) => a.isCorrect).length;
      return Math.round((correct / attempts.length) * 100);
    }
    return null;
  }, [analyticsDash, attempts]);

  const courseCompletionPercent = useMemo(() => {
    if (analyticsDash?.masterySummary) {
      const total = Math.max(1, analyticsDash.masterySummary.totalTracked || 0);
      return Math.min(100, Math.round((analyticsDash.masterySummary.masteredCount / total) * 100));
    }
    if (masteries.length > 0) {
      const mastered = masteries.filter((m) => m.masteryScore >= 80).length;
      return Math.round((mastered / masteries.length) * 100);
    }
    return 0;
  }, [analyticsDash, masteries]);

  const weeklyChartData = useMemo(() => {
    if (analyticsDash?.progressTrends?.weekly && analyticsDash.progressTrends.weekly.length > 0) {
      return analyticsDash.progressTrends.weekly.map((pt) => ({
        name: pt.label,
        solved: pt.questionsSolved,
        accuracy: pt.accuracy ?? 0,
      }));
    }
    if (attempts.length === 0) return [];
    const byDay = new Map<string, { solved: number; correct: number }>();
    for (const att of attempts) {
      const dayKey = (att.timestamp || '').slice(0, 10) || 'Recent';
      const entry = byDay.get(dayKey) || { solved: 0, correct: 0 };
      entry.solved += 1;
      if (att.isCorrect) entry.correct += 1;
      byDay.set(dayKey, entry);
    }
    return [...byDay.entries()].slice(-7).map(([day, val]) => ({
      name: day.slice(5) || day,
      solved: val.solved,
      accuracy: Math.round((val.correct / val.solved) * 100),
    }));
  }, [analyticsDash, attempts]);

  const weakTopicCards = useMemo(() => {
    if (analyticsDash?.masteryList && analyticsDash.masteryList.length > 0) {
      return analyticsDash.masteryList
        .filter((m) => m.isWeakArea || (m.attemptsCount > 0 && m.masteryScore < 65))
        .slice(0, 4);
    }
    return masteries
      .filter((m) => m.masteryScore < 65)
      .slice(0, 4)
      .map((m) => ({
        conceptId: m.conceptId,
        conceptTitle: m.conceptId.replace(/[-_]/g, ' '),
        subjectId: m.subjectId,
        masteryScore: m.masteryScore,
        accuracy: null as number | null,
      }));
  }, [analyticsDash, masteries]);

  const recentActivityItems = useMemo(() => {
    const serverRecent = analyticsDash?.userStatistics?.recentActivity || [];
    if (serverRecent.length > 0) {
      return serverRecent.slice(0, 4).map((act, idx) => ({
        id: `${act.date}-${idx}`,
        title: `${act.date}: ${act.questionsSolved} question${act.questionsSolved === 1 ? '' : 's'} solved`,
        xpEarned: act.xpEarned,
      }));
    }
    return attempts.slice(0, 4).map((a) => ({
      id: a.id,
      title: `${a.subjectId.toUpperCase()} — ${a.isCorrect ? 'Solved' : 'Reviewed'}`,
      xpEarned: a.isCorrect ? 5 : 0,
    }));
  }, [analyticsDash, attempts]);

  const unlockedBadgesList = useMemo(
    () => (gamSummary?.badges || []).filter((b) => b.unlocked).slice(0, 4),
    [gamSummary]
  );

  const upcomingChallenges = useMemo(
    () => (gamSummary?.missions || []).filter((m) => !m.claimed).slice(0, 3),
    [gamSummary]
  );

  const { dueCards: scheduledDueCards, totalDueCount: scheduledDueCount } = useMemo(
    () => getDueReviewQueue(user.id || 'default_user', masteries, attempts, new Date(), 3),
    [user.id, masteries, attempts, sm2Tick]
  );
  // A starter queue is a suggestion, not a due review. Only call reviews "due" when
  // the learner has actually studied something.
  const hasReviewHistory = masteries.length > 0 || attempts.length > 0;
  const dueCards = hasReviewHistory ? scheduledDueCards : [];
  const totalDueCount = hasReviewHistory ? scheduledDueCount : 0;

  const nextLesson = useMemo(() => {
    if (upcomingTasks.length > 0) {
      const t = upcomingTasks[0];
      return {
        label: t.subjectId.toUpperCase(),
        title: t.title,
        subtitle: `${t.estimatedDurationMinutes} min scheduled session`,
        tab: 'planner' as const,
        context: undefined,
      };
    }
    if (dueCards.length > 0) {
      const c = dueCards[0];
      return {
        label: c.subjectId.toUpperCase(),
        title: c.conceptTitle,
        subtitle: 'Due for active recall review',
        tab: 'practice' as const,
        context: { subjectId: c.subjectId, conceptId: c.conceptId },
      };
    }
    return {
      label: 'MATH',
      title: 'Limits, Continuity & Extrema',
      subtitle: 'Recommended next chapter in Learn',
      tab: 'learn' as const,
      context: { subjectId: 'math' },
    };
  }, [upcomingTasks, dueCards]);

  const handleSM2Grade = (card: SM2CardState, quality: SM2Quality) => {
    recordSM2Review(user.id || 'default_user', card, quality);
    setSm2Tick((t) => t + 1);
  };

  const allDestinations = useMemo(() => {
    if (user.role === 'admin') {
      return [
        ...DESTINATIONS,
        {
          id: 'admin',
          label: 'Admin',
          brief: 'Metrics',
          group: 'track' as const,
          icon: ShieldCheck,
        },
      ];
    }
    return DESTINATIONS;
  }, [user.role]);

  const visibleDestinations = useMemo(() => {
    if (navGroup === 'all') return allDestinations;
    if (navGroup === 'popular') return allDestinations.filter((d) => d.popular);
    return allDestinations.filter((d) => d.group === navGroup);
  }, [allDestinations, navGroup]);

  const handleSyncPackAndCloud = async () => {
    setPackDownloading(true);
    setSyncStatusMsg(null);
    try {
      const pack = await OfflineStorageManager.downloadOlympiadPack();
      setOlympiadPack(pack);
      const syncedCount = isOnline ? await triggerSync() : 0;

      if (isOnline && isAuthenticated && authUser) {
        try {
          await syncClientToFirestore(authUser, authProfile, gamification ?? null);
          OfflineStorageManager.markCloudSynced();
        } catch {
          // Local storage remains available offline
        }
      } else if (isOnline && syncedCount > 0) {
        OfflineStorageManager.markCloudSynced();
      }

      setSyncStatusMsg(
        !isOnline
          ? `Offline: saved ${pack.questions.length} questions.`
          : syncedCount > 0
          ? `Synced ${syncedCount} attempt${syncedCount === 1 ? '' : 's'} & cached ${pack.questions.length} Qs.`
          : `Study pack ready (${pack.questions.length} Qs cached).`
      );
    } catch {
      setSyncStatusMsg('Sync failed — check browser storage settings.');
    } finally {
      setPackDownloading(false);
    }
  };

  const firstName = (user.fullName || 'Learner').split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const todayLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const subjectLabels: Record<string, string> = {
    math: 'Mathematics', physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology',
    cs: 'Computer science', english: 'English', data_science: 'Data science',
  };
  const courseCards = (user.subjects?.length ? user.subjects : ['math', 'physics', 'chemistry', 'cs'])
    .slice(0, 4)
    .map((subjectId) => {
      const tracked = masteries.filter((m) => m.subjectId === subjectId);
      const avg = tracked.length
        ? Math.round(tracked.reduce((sum, m) => sum + m.masteryScore, 0) / tracked.length)
        : 0;
      return { subjectId, avg, tracked: tracked.length };
    });
  const aiSuggestion = weakTopicCards[0]
    ? {
        title: `Strengthen ${weakTopicCards[0].conceptTitle}`,
        body: `Mastery here is ${Math.round(weakTopicCards[0].masteryScore)}%. A short, targeted drill moves it faster than re-reading the chapter.`,
        actionLabel: 'Start 5-question drill',
        action: () => onNavigate('practice', { subjectId: weakTopicCards[0].subjectId, conceptId: weakTopicCards[0].conceptId }),
      }
    : dueCards.length > 0
      ? {
          title: `${totalDueCount} review${totalDueCount === 1 ? '' : 's'} due today`,
          body: `Spaced review is the most efficient thing you can do right now. Start with ${dueCards[0].conceptTitle}.`,
          actionLabel: 'Review now',
          action: () => onNavigate('practice', { subjectId: dueCards[0].subjectId, conceptId: dueCards[0].conceptId }),
        }
      : upcomingTasks[0]
        ? {
            title: 'Your next session is ready',
            body: `${upcomingTasks[0].title} (${upcomingTasks[0].estimatedDurationMinutes} min) is scheduled. Open it while the context is fresh.`,
            actionLabel: 'Open study plan',
            action: () => onNavigate('planner'),
          }
        : {
            title: 'Start with one concept',
            body: 'Pick a subject and complete a single lesson. LearnCo will build the next steps around what you actually know.',
            actionLabel: 'Browse lessons',
            action: () => onNavigate('learn'),
          };
  const dailyGoalComplete = solvedToday >= dailyGoalTarget;
  const primarySubject = (user.subjects && user.subjects[0]) || 'math';

  const formatTaskScheduleLabel = (dateStr?: string, timeStr?: string) => {
    if (!dateStr) return timeStr || 'Flexible';
    const todayIso = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowIso = tomorrow.toISOString().slice(0, 10);
    const dayTag = dateStr === todayIso ? 'Today' : dateStr === tomorrowIso ? 'Tomorrow' : new Date(`${dateStr}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return timeStr ? `${dayTag} · ${timeStr}` : dayTag;
  };

  const formatDeadlineDays = (deadline?: string) => {
    if (!deadline) return null;
    const ms = new Date(`${deadline}T23:59:59`).getTime() - Date.now();
    const days = Math.ceil(ms / 86_400_000);
    if (days < 0) return 'Overdue';
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    return `${days}d left`;
  };

  const recommendedContent = [
    weakTopicCards[0]
      ? {
          id: 'rec-weak',
          tag: subjectLabels[weakTopicCards[0].subjectId] || weakTopicCards[0].subjectId,
          title: `Master ${weakTopicCards[0].conceptTitle}`,
          meta: `${Math.round(weakTopicCards[0].masteryScore)}% mastery · Targeted drill`,
          cta: 'Drill now',
          icon: Target,
          onClick: () => onNavigate('practice', { subjectId: weakTopicCards[0].subjectId, conceptId: weakTopicCards[0].conceptId }),
        }
      : {
          id: 'rec-tree',
          tag: subjectLabels[primarySubject] || 'STEM',
          title: `${subjectLabels[primarySubject] || 'Core'} Skill Tree`,
          meta: 'Unlock structured concept nodes',
          cta: 'Open tree',
          icon: GitBranch,
          onClick: () => onNavigate('knowledge-tree'),
        },
    dueCards[0]
      ? {
          id: 'rec-srs',
          tag: 'Active recall',
          title: dueCards[0].conceptTitle,
          meta: `${totalDueCount} due review${totalDueCount === 1 ? '' : 's'} queued`,
          cta: 'Review',
          icon: RefreshCw,
          onClick: () => onNavigate('practice', { subjectId: dueCards[0].subjectId, conceptId: dueCards[0].conceptId }),
        }
      : {
          id: 'rec-create',
          tag: 'AI Studio',
          title: 'Generate Flashcards & Notes',
          meta: 'Turn PDFs or topics into study packs',
          cta: 'Open studio',
          icon: Sparkles,
          onClick: () => onNavigate('create'),
        },
    {
      id: 'rec-lab',
      tag: 'Interactive',
      title: 'STEM Lab & Simulations',
      meta: 'Explore physics, calculus & circuits visually',
      cta: 'Launch lab',
      icon: FlaskConical,
      onClick: () => onNavigate('simulations'),
    },
  ];

  return (
    <div className="dash">
      <header className="dash-head">
        <div className="dash-head-copy">
          <div className="dash-eyebrow">
            <span className="dash-date">{todayLabel}{user.targetExam ? ` · ${user.targetExam}` : ''}</span>
            <span className="dash-level-pill" title={`${xpProgress.progressPercent}% to Level ${xpProgress.level + 1}`}>
              Lv {xpProgress.level} · {xpProgress.progressPercent}%
            </span>
          </div>
          <h1>{greeting}, {firstName}.</h1>
          <p>
            {isAuthenticated
              ? 'Here’s what deserves your attention today — and a clear next step.'
              : 'You’re exploring a guest preview. Your practice and progress stay on this device and are never saved to an account.'}
          </p>
        </div>
        <div className="dash-head-actions">
          <Button variant="outline" size="md" onClick={() => onNavigate('copilot')} leftIcon={<Bot className="w-4 h-4" />}>
            Ask AI tutor
          </Button>
          <Button size="md" onClick={() => onNavigate(nextLesson.tab, nextLesson.context)} rightIcon={<ArrowRight className="w-4 h-4" />}>
            Continue learning
          </Button>
        </div>
      </header>

      <section className="dash-hero" aria-label="Continue learning and today’s focus">
        <article className="panel continue-card">
          <div className="continue-media">
            <img src="/illustrations/orbit.webp" alt="" width="848" height="312" fetchPriority="high" decoding="async" />
            <span className="continue-badge"><Play className="w-3 h-3" fill="currentColor" /> Continue learning</span>
          </div>
          <div className="continue-body">
            <span className="micro text-ink-muted">{nextLesson.label} · Up next</span>
            <h2>{nextLesson.title}</h2>
            <p>{nextLesson.subtitle}</p>
            <div className="continue-meta">
              <span><Clock size={14} /> {upcomingTasks[0]?.estimatedDurationMinutes ?? 12} min</span>
              <span><Zap size={14} /> +{upcomingTasks[0] ? 20 : 15} XP</span>
              <span><Flame size={14} className={currentStreakDays > 0 ? 'streak-flame-live' : ''} /> {currentStreakDays}-day streak</span>
            </div>
            {isOverviewLoading ? (
              <CardSkeleton lines={2} className="mt-3" />
            ) : overviewError ? (
              <div role="alert" className="continue-error">
                <AlertCircle size={16} /> {overviewError}
                <button type="button" className="text-link" onClick={loadPlannerOverview}>Retry</button>
              </div>
            ) : (
              <div className="continue-actions">
                <Button size="md" onClick={() => onNavigate(nextLesson.tab, nextLesson.context)} rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Resume session
                </Button>
                <Button variant="ghost" size="md" onClick={onLaunchPractice} leftIcon={<Target className="w-4 h-4" />}>
                  Practice 5 questions
                </Button>
              </div>
            )}
          </div>
        </article>

        <div className="dash-side">
          <article className="panel goal-card">
            <div className="goal-copy">
              <span className="micro text-ink-muted">Daily Goal</span>
              <strong>{solvedToday}/{dailyGoalTarget} Qs</strong>
              <p>{dailyGoalComplete ? 'Goal complete. Anything else is a bonus.' : solvedToday === 0 ? 'Answer one question to start today’s streak.' : 'Small steps, every day.'}</p>
            </div>
            <div
              className="goal-ring"
              style={{ background: `conic-gradient(var(--action) ${dailyGoalPercent * 3.6}deg, var(--progress-track) 0deg)` }}
              role="img"
              aria-label={`Daily goal ${dailyGoalPercent}% complete`}
            >
              <span>{dailyGoalPercent}<small>%</small></span>
            </div>
            <Progress value={dailyGoalPercent} aria-label="Daily goal progress" size="xs" className="goal-bar" />
            <div className="goal-foot">
              <button type="button" onClick={() => setShowStreakModal(true)}>
                <Flame size={15} className={currentStreakDays > 0 ? 'streak-flame-live' : ''} /> {currentStreakDays}-day streak
              </button>
              <button type="button" onClick={() => onNavigate('gamification')}>
                <Zap size={15} /> {totalUserXp.toLocaleString()} XP
              </button>
            </div>
          </article>

          <article className="panel ai-card">
            <div className="ai-card-head">
              <span className="soft-icon"><Sparkles size={18} /></span>
              <div>
                <strong>AI suggestion</strong>
                <span>Based on your recent practice</span>
              </div>
            </div>
            <h3>{aiSuggestion.title}</h3>
            <p>{aiSuggestion.body}</p>
            <div className="ai-card-actions">
              <Button size="sm" variant="secondary" onClick={aiSuggestion.action} rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                {aiSuggestion.actionLabel}
              </Button>
              <button type="button" className="text-link" onClick={() => onNavigate('copilot')}>
                Ask why <Bot size={14} />
              </button>
            </div>
          </article>
        </div>
      </section>

      <section className="metric-strip" aria-label="Learning metrics">
        {[
          {
            label: 'Study time',
            value: totalStudyMinutes >= 60 ? `${Math.floor(totalStudyMinutes / 60)}h ${totalStudyMinutes % 60}m` : `${totalStudyMinutes}m`,
            note: 'This week',
            icon: Clock,
            tab: 'intelligence',
          },
          {
            label: 'Accuracy',
            value: overallAccuracyValue !== null ? `${overallAccuracyValue}%` : '—',
            note: analyticsDash ? `${analyticsDash.totalAttemptsCount} verified attempts` : `${attempts.length} local attempts`,
            icon: Target,
            tab: 'intelligence',
          },
          {
            label: 'Course completion',
            value: `${courseCompletionPercent}%`,
            note: `${masteries.length} concepts tracked`,
            icon: BarChart3,
            tab: 'intelligence',
          },
          {
            label: 'Mistakes to clear',
            value: String(analyticsDash?.mistakeSummary?.unresolvedCount ?? attempts.filter((a) => !a.isCorrect).length),
            note: 'Review queue',
            icon: Library,
            tab: 'intelligence',
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <button key={metric.label} type="button" className="panel metric-tile" onClick={() => onNavigate(metric.tab)}>
              <span className="metric-top"><Icon size={16} /><em>{metric.label}</em></span>
              <strong>{metric.value}</strong>
              <span className="metric-note">{metric.note}</span>
            </button>
          );
        })}
      </section>

      <div className="dash-columns">
        <section className="panel today-card" aria-labelledby="today-plan-title">
          <div className="section-head">
            <div>
              <h2 id="today-plan-title">Upcoming tasks &amp; deadlines</h2>
              <p>Your next scheduled sessions, priorities, and target milestones.</p>
            </div>
            <button type="button" className="text-link" onClick={() => onNavigate('planner')}>
              Open planner <ArrowRight size={14} />
            </button>
          </div>

          {activeGoals.length > 0 && (
            <div className="goal-deadlines">
              {activeGoals.map((goal) => {
                const daysTag = formatDeadlineDays(goal.deadline);
                return (
                  <button
                    key={goal.id}
                    type="button"
                    className="goal-deadline-chip"
                    onClick={() => onNavigate('planner')}
                  >
                    <div className="goal-deadline-top">
                      <strong><Target size={13} /> {goal.title}</strong>
                      {daysTag && (
                        <Badge variant={daysTag === 'Overdue' || daysTag === 'Due today' ? 'warning' : 'primary'} size="sm">
                          {daysTag}
                        </Badge>
                      )}
                    </div>
                    <div className="goal-deadline-meta">
                      <Progress value={goal.progressPercent} size="xs" aria-label={`${goal.title} progress`} />
                      <span className="tabular-nums">{Math.round(goal.progressPercent)}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {isOverviewLoading ? (
            <CardSkeleton lines={3} className="border-0 shadow-none p-0 mt-3" />
          ) : overviewError ? (
            <EmptyState
              variant="error"
              icon={<AlertCircle className="w-5 h-5" />}
              title="Schedule unavailable"
              description={overviewError}
              action={<Button variant="outline" size="sm" onClick={loadPlannerOverview} leftIcon={<RefreshCw className="w-4 h-4" />}>Retry</Button>}
              className="py-6"
            />
          ) : upcomingTasks.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-5 h-5" />}
              title="Nothing due right now"
              description="Your schedule is clear. Set a focus block or generate a new study plan."
              actionLabel="Plan a session"
              onAction={() => onNavigate('planner')}
              className="py-6"
            />
          ) : (
            <ul className="task-list">
              {upcomingTasks.map((task) => (
                <li key={task.id} className="task-row">
                  <button
                    type="button"
                    className="task-check-btn"
                    onClick={(e) => void handleCompleteTask(task, e)}
                    disabled={completingTaskId === task.id}
                    aria-label={`Mark ${task.title} complete`}
                    title="Mark task completed"
                  >
                    <span className="task-check" aria-hidden="true" />
                  </button>
                  <button type="button" className="task-open-btn" onClick={() => onNavigate('planner')}>
                    <span className="task-copy">
                      <strong>{task.title}</strong>
                      <em>{subjectLabels[task.subjectId] || task.subjectId} · {formatTaskScheduleLabel(task.scheduledDate, task.scheduledStartTime)} · {task.estimatedDurationMinutes} min</em>
                    </span>
                    <Badge variant={task.priority === 'CRITICAL' || task.priority === 'HIGH' ? 'warning' : 'default'} size="sm">
                      {task.priority === 'CRITICAL' ? 'Due priority' : task.taskType?.replace(/_/g, ' ').toLowerCase() || 'study'}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="today-footer">
            <div>
              <strong><Clock size={15} /> Focus session</strong>
              <span>Protect a quiet block in your week.</span>
            </div>
            <Button size="sm" variant="outline" onClick={() => onNavigate('focus')}>Start focusing</Button>
          </div>
        </section>

        <section className="panel courses-card" aria-labelledby="courses-title">
          <div className="section-head">
            <div>
              <h2 id="courses-title">Your courses</h2>
              <p>Progress is calculated from verified practice.</p>
            </div>
            <button type="button" className="text-link" onClick={() => onNavigate('learn')}>
              All courses <ArrowRight size={14} />
            </button>
          </div>
          <div className="course-rows">
            {courseCards.map((course) => (
              <button key={course.subjectId} type="button" className="course-row" onClick={() => onNavigate('learn', { subjectId: course.subjectId })}>
                <span className={`course-icon subj-${course.subjectId}`} aria-hidden="true">{subjectLabels[course.subjectId]?.slice(0, 2).toUpperCase()}</span>
                <div className="course-copy">
                  <strong>{subjectLabels[course.subjectId] || course.subjectId}</strong>
                  <em>{course.tracked ? `${course.tracked} concept${course.tracked === 1 ? '' : 's'} tracked` : 'Not started yet'}</em>
                  <Progress value={course.avg} size="xs" aria-label={`${subjectLabels[course.subjectId]} mastery`} />
                </div>
                <span className="course-score">{course.avg}%</span>
              </button>
            ))}
          </div>
          <button type="button" className="courses-add" onClick={() => onNavigate('marketplace')}>
            <ShoppingBag size={16} /> Explore more courses <ArrowRight size={14} />
          </button>
        </section>
      </div>

      <section className="panel recommended-strip" aria-labelledby="recommended-title">
        <div className="section-head">
          <div>
            <h2 id="recommended-title"><Sparkles size={17} /> Recommended for you</h2>
            <p>Tailored next modules and study modes based on your mastery profile.</p>
          </div>
        </div>
        <div className="recommended-grid">
          {recommendedContent.map((item) => {
            const RecIcon = item.icon;
            return (
              <button key={item.id} type="button" className="recommended-item" onClick={item.onClick}>
                <span className="soft-icon"><RecIcon className="w-4 h-4" /></span>
                <span className="recommended-copy">
                  <em>{item.tag}</em>
                  <strong>{item.title}</strong>
                  <span>{item.meta}</span>
                </span>
                <span className="recommended-cta">{item.cta} <ArrowRight size={13} /></span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel performance-card" aria-labelledby="performance-title">
        <div className="section-head">
          <div>
            <h2 id="performance-title">Progress &amp; focus areas</h2>
            <p>Real activity from your sessions, accuracy ledger and concept mastery.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => onNavigate('intelligence')} rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
            Full analytics
          </Button>
        </div>
        <div className="performance-grid">
          <div className="performance-chart">
            <div className="performance-label">
              <strong>Questions solved</strong>
              <span>Last 7 days</span>
            </div>
            {telemetryLoading && weeklyChartData.length === 0 ? (
              <CardSkeleton lines={2} className="border-0 shadow-none p-0" />
            ) : weeklyChartData.length === 0 ? (
              <div className="chart-empty">
                <BarChart3 size={20} />
                <p>No activity yet. Your first practice session will start this chart.</p>
                <Button size="sm" variant="outline" onClick={onLaunchPractice}>Start practicing</Button>
              </div>
            ) : (
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyChartData} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'var(--color-bg-subtle)' }}
                      contentStyle={{
                        backgroundColor: 'var(--color-bg-surface)',
                        borderColor: 'var(--color-border)',
                        borderRadius: 10,
                        color: 'var(--color-text-primary)',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="solved" name="Solved" fill="var(--color-primary)" radius={[6, 6, 0, 0]} maxBarSize={38} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="performance-side">
            <div className="focus-block">
              <div className="performance-label">
                <strong>Focus areas</strong>
                <button type="button" className="text-link" onClick={() => onNavigate('intelligence')}>Revision radar</button>
              </div>
              {weakTopicCards.length === 0 ? (
                <p className="empty-line">No weak concepts detected yet. Keep practising across subjects.</p>
              ) : (
                <ul className="focus-list">
                  {weakTopicCards.slice(0, 3).map((topic) => (
                    <li key={topic.conceptId}>
                      <span>
                        <strong>{topic.conceptTitle}</strong>
                        <em>{subjectLabels[topic.subjectId] || topic.subjectId} · {Math.round(topic.masteryScore)}% mastery</em>
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => onNavigate('practice', { subjectId: topic.subjectId, conceptId: topic.conceptId })}>
                        Drill
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="recent-block">
              <div className="performance-label"><strong>Recent activity</strong></div>
              {recentActivityItems.length === 0 ? (
                <p className="empty-line">No completed lessons or drills recorded yet.</p>
              ) : (
                <ul>
                  {recentActivityItems.map((item) => (
                    <li key={item.id}>
                      <CheckCircle2 size={15} />
                      <span>{item.title}</span>
                      {item.xpEarned ? <em>+{item.xpEarned} XP</em> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="panel hub-card" aria-labelledby="hub-title">
        <div className="section-head hub-head">
          <div>
            <h2 id="hub-title">Workspace Hub</h2>
            <p>Jump straight into any study tool.</p>
          </div>
          <div role="tablist" aria-label="Filter workspace tools" className="hub-tabs">
            {([
              { id: 'popular', label: 'Core' },
              { id: 'study', label: 'Study' },
              { id: 'ai', label: 'AI' },
              { id: 'track', label: 'Progress' },
              { id: 'all', label: `All (${allDestinations.length})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={navGroup === tab.id}
                onClick={() => setNavGroup(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div className="hub-grid">
          {visibleDestinations.map((dest) => {
            const Icon = dest.icon;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => dest.context ? onNavigate(dest.routeTab || dest.id, dest.context) : onNavigate(dest.routeTab || dest.id)}
                className="hub-item"
              >
                <span className="hub-icon"><Icon className="w-4.5 h-4.5" /></span>
                <span>
                  <strong>{dest.label}</strong>
                  <em>{dest.brief}</em>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="dash-columns dash-columns-even">
        <section className="panel review-card" aria-labelledby="review-title">
          <div className="section-head">
            <div>
              <h2 id="review-title">Spaced Review</h2>
              <p>{`${totalDueCount} ${totalDueCount === 1 ? 'card' : 'cards'} due for active recall.`}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('practice')}>Practice</Button>
          </div>
          {dueCards.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-5 h-5" />}
              title="Reviews caught up"
              description="Nothing is due right now. Come back after your next lesson."
              actionLabel="Open flashcards"
              onAction={() => onNavigate('saved')}
              className="py-6"
            />
          ) : (
            <ul className="review-list">
              {dueCards.map((card) => (
                <li key={card.conceptId}>
                  <div className="review-top">
                    <span>
                      <em>{subjectLabels[card.subjectId] || card.subjectId}</em>
                      <strong>{card.conceptTitle}</strong>
                    </span>
                    <Button size="sm" onClick={() => onNavigate('practice', { subjectId: card.subjectId, conceptId: card.conceptId })}>Drill</Button>
                  </div>
                  <div className="review-grades" aria-label={`Rate recall for ${card.conceptTitle}`}>
                    {([
                      { label: 'Again', quality: 0 },
                      { label: 'Hard', quality: 2 },
                      { label: 'Good', quality: 4 },
                      { label: 'Easy', quality: 5 },
                    ] as Array<{ label: string; quality: SM2Quality }>).map((option) => (
                      <button key={option.label} type="button" onClick={() => handleSM2Grade(card, option.quality)}>
                        {option.label}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="dash-stack">
          <section className="panel mini-panel">
            <div className="section-head">
              <h2>Challenges</h2>
              <button type="button" className="text-link" onClick={() => onNavigate('gamification')}>Open</button>
            </div>
            {upcomingChallenges.length === 0 ? (
              <div className="mini-empty">
                <p>Take on today’s mystery challenge or a survival run.</p>
                <div>
                  <Button size="sm" variant="outline" onClick={() => onNavigate('gamification')}>Mystery challenge</Button>
                  <Button size="sm" variant="ghost" onClick={() => onNavigate('practice', { mode: 'survival' })}>Survival</Button>
                </div>
              </div>
            ) : (
              <ul className="challenge-list">
                {upcomingChallenges.map((mission) => (
                  <li key={mission.id}>
                    <div>
                      <strong>{mission.title}</strong>
                      <em>{mission.progress}/{mission.target} completed</em>
                      <Progress value={(mission.progress / Math.max(1, mission.target)) * 100} size="xs" aria-label={`${mission.title} progress`} />
                    </div>
                    <span className="challenge-xp">+{mission.xpReward} XP</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel mini-panel">
            <div className="section-head">
              <h2>Achievements</h2>
              <button type="button" className="text-link" onClick={() => onNavigate('gamification')}>All badges</button>
            </div>
            {unlockedBadgesList.length === 0 ? (
              <div className="mini-empty">
                <img src="/illustrations/trophy.webp" alt="" width="52" height="52" loading="lazy" />
                <p>Your first practice session unlocks a badge.</p>
                <Button size="sm" variant="outline" onClick={onLaunchPractice}>Start now</Button>
              </div>
            ) : (
              <div className="badge-list">
                {unlockedBadgesList.map((badge) => (
                  <div key={badge.id}>
                    <span className="badge-icon"><Award size={16} /></span>
                    <span><strong>{badge.title}</strong><em>{badge.description}</em></span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <div className="dash-columns dash-columns-even">
        <section className="panel leaderboard-panel">
          <div className="section-head">
            <h2><Trophy size={17} /> Cohort standings</h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('leaderboard')}>View ranks</Button>
          </div>
          <Leaderboard compact limit={4} showPodium={false} showSearch={false} showPrivacyNotice={false} onSelectScholar={() => onNavigate('leaderboard')} />
        </section>

        <section className="panel offline-panel">
          <div className="section-head">
            <h2><Smartphone size={17} /> Offline &amp; app</h2>
            <Badge variant="success" size="sm"><CloudCheck className="w-3 h-3 mr-1" />{olympiadPack ? `${olympiadPack.questions.length} Qs` : 'Ready'}</Badge>
          </div>
          <p className="offline-meta">
            {pendingOfflineCount} queued · {lastSyncedAt ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : isOnline ? 'Online' : 'Offline'}
          </p>
          <div className="offline-actions">
            {!isInstalled && <PWAInstallButton label="Add to Home Screen" />}
            <Button type="button" variant="outline" size="sm" disabled={packDownloading} onClick={() => void handleSyncPackAndCloud()} leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${packDownloading ? 'animate-spin' : ''}`} />}>
              {packDownloading ? 'Syncing…' : olympiadPack ? 'Sync pack' : 'Cache questions'}
            </Button>
          </div>
          {syncStatusMsg && <p role="status" className="sync-status">{syncStatusMsg}</p>}
        </section>
      </div>

      <section className="studio-strip" aria-label="Featured studio environments">
        <div className="section-head">
          <div><h2>Explore the studio</h2><p>Interactive labs, quiet focus spaces and the full STEM workspace.</p></div>
        </div>
        <div className="studio-grid">
          {DASHBOARD_FIGURE_PLATES.map((fig) => (
            <button key={fig.id} type="button" onClick={() => onNavigate(fig.targetTab)}>
              <img src={fig.src} alt={fig.alt} referrerPolicy="no-referrer" loading="lazy" decoding="async" />
              <span>
                <strong>{fig.title}</strong>
                <em>{fig.subtitle}</em>
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
        </div>
      </section>

      {showStreakModal && <StreakModal isOpen={showStreakModal} onClose={() => setShowStreakModal(false)} />}
    </div>
  );
};
