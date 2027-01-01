import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { MotionConfig, motion } from 'motion/react';
import type { PracticeNavigationContext } from './components/practice/PracticeView';
import type { FormulaInspectionData } from './components/common/FormulaInspectorModal';
import './styles/workspace.css';
import { useTheme } from './hooks/useTheme';
import { useWorkspaceRoute } from './hooks/useWorkspaceRoute';
import { ScreenSkeleton } from './components/ui/Skeleton';
import { PreviewSettings } from './components/layout/PreviewSettings';
import { AuthClient } from './services/authClient';
import { useAuth } from './context/AuthContext';
import { SubjectId, UserProfile, NotificationItem } from './types';
import { DAILY_PRACTICE_LIMIT } from './types/auth';
import { BrandLogo } from './components/ui/BrandLogo';
import { PWAInstallButton } from './components/pwa/PWAInstallButton';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { LevelUpModal } from './components/common/LevelUpModal';
import { StreakCelebrationOverlay } from './components/common/StreakCelebrationOverlay';
import { awardXp } from './utils/xpManager';
import { useLocalPractice } from './utils/localPractice';
import { useLocalNotifications } from './utils/localNotifications';
import { lazyNamed, lazyWithRetry } from './utils/lazyNamed';
import {
  clearGuestSessionData,
  getGuestQuotaRemaining,
  GUEST_LIMITS,
  GUEST_MODE_STORAGE_KEY,
  GUEST_QUOTA_UPDATED_EVENT,
} from './utils/guestMode';
import {
  Sparkles,
  ShieldCheck,
  Loader2,
  Sun,
  Moon,
  X,
} from 'lucide-react';

// Authenticated workspace shell & modals (excluded from signed-out boot waterfall)
const StreakModal = lazy(() => import('./components/common/StreakModal').then(m => ({ default: m.StreakModal })));
const Navbar = lazy(() =>
  import('./components/layout/Navbar').then((m) => ({ default: m.Navbar }))
);
const Sidebar = lazy(() =>
  import('./components/layout/Sidebar').then((m) => ({ default: m.Sidebar }))
);
const RightContextPanel = lazy(() =>
  import('./components/layout/RightContextPanel').then((m) => ({ default: m.RightContextPanel }))
);
const GlobalSearchModal = lazy(() =>
  import('./components/layout/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal }))
);
const AuthModal = lazy(() =>
  import('./components/auth/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const OnboardingWizard = lazy(() =>
  import('./components/auth/OnboardingWizard').then((m) => ({ default: m.OnboardingWizard }))
);
const MobileAllTabsNav = lazy(() =>
  import('./components/layout/MobileAllTabsNav').then((m) => ({ default: m.MobileAllTabsNav }))
);
const ZenFocusCanvas = lazy(() =>
  import('./components/common/ZenFocusCanvas').then((m) => ({ default: m.ZenFocusCanvas }))
);
const FloatingGuideButton = lazy(() =>
  import('./components/common/FloatingGuideButton').then((m) => ({ default: m.FloatingGuideButton }))
);
const OmniCopilot = lazyWithRetry(() => import('./components/OmniCopilot'));
const IOSInstallBanner = lazy(() =>
  import('./components/pwa/IOSInstallBanner').then((m) => ({ default: m.IOSInstallBanner }))
);
const OfflineIndicator = lazy(() =>
  import('./components/pwa/OfflineIndicator').then((m) => ({ default: m.OfflineIndicator }))
);

// Route-level & modal views tracked by tests/lazyViews.test.ts
const DashboardView = lazyNamed(
  () => import('./components/dashboard/DashboardView'),
  'DashboardView'
);
const LearnView = lazyNamed(
  () => import('./components/learn/LearnView'),
  'LearnView'
);
const CreatorStudioView = lazyNamed(
  () => import('./components/create/CreatorStudioView'),
  'CreatorStudioView'
);
const MentorView = lazyNamed(
  () => import('./components/mentor/MentorView'),
  'MentorView'
);
const CopilotView = lazyNamed(
  () => import('./components/copilot/CopilotView'),
  'CopilotView'
);
const AmiSuiteView = lazyNamed(
  () => import('./components/ami/AmiSuiteView'),
  'AmiSuiteView'
);
const PracticeView = lazyNamed(
  () => import('./components/practice/PracticeView'),
  'PracticeView'
);
const PlannerView = lazyNamed(
  () => import('./components/planner/PlannerView'),
  'PlannerView'
);
const GamificationView = lazyNamed(
  () => import('./components/gamification/GamificationView'),
  'GamificationView'
);
const IntelligenceView = lazyNamed(
  () => import('./components/intelligence/IntelligenceView'),
  'IntelligenceView'
);
const AdminStudioView = lazyNamed(
  () => import('./components/admin/AdminStudioView'),
  'AdminStudioView'
);
const DocsViewer = lazyNamed(
  () => import('./components/docs/DocsViewer'),
  'DocsViewer'
);
const ProfileView = lazyNamed(
  () => import('./components/profile/ProfileView'),
  'ProfileView'
);
const AuthView = lazyNamed(
  () => import('./components/auth/AuthView'),
  'AuthView'
);
const LandingSite = lazy(() => import('./components/site/LandingSite'));
const Leaderboard = lazyNamed(
  () => import('./components/leaderboard/Leaderboard'),
  'Leaderboard'
);
const ConceptLibraryView = lazyNamed(
  () => import('./components/concepts/ConceptLibraryView'),
  'ConceptLibraryView'
);
const KnowledgeTreeView = lazyNamed(
  () => import('./components/concepts/KnowledgeTreeView'),
  'KnowledgeTreeView'
);
const AIToolsView = lazyNamed(
  () => import('./components/ai/AIToolsView'),
  'AIToolsView'
);
const DigitalArchiveHub = lazyNamed(
  () => import('./components/learn/DigitalArchiveHub'),
  'DigitalArchiveHub'
);
const SimulationsHubView = lazyNamed(
  () => import('./components/simulations/SimulationsHubView'),
  'SimulationsHubView'
);
const AchieversHubView = lazyNamed(
  () => import('./components/achievers/AchieversHubView'),
  'AchieversHubView'
);
const StudyStudioView = lazyNamed(
  () => import('./components/studio/StudyStudioView'),
  'StudyStudioView'
);
const UserGuideView = lazyNamed(
  () => import('./components/guide/UserGuideView'),
  'UserGuideView'
);
const GenFocusTimerView = lazyNamed(
  () => import('./components/focus/GenFocusTimerView'),
  'GenFocusTimerView'
);
const StudyRoomsView = lazyNamed(
  () => import('./components/common/StudyRoomsView'),
  'StudyRoomsView'
);
const VoiceExamView = lazyNamed(
  () => import('./components/common/VoiceExamView'),
  'VoiceExamView'
);
const ExamForecasterView = lazyNamed(
  () => import('./components/common/ExamForecasterView'),
  'ExamForecasterView'
);
const OfflineSyncView = lazyNamed(
  () => import('./components/common/OfflineSyncView'),
  'OfflineSyncView'
);
const SavedView = lazyNamed(
  () => import('./components/common/SavedView'),
  'SavedView'
);
const FormulaInspectorModal = lazyNamed(
  () => import('./components/common/FormulaInspectorModal'),
  'FormulaInspectorModal'
);
const FlashCheckModal = lazyNamed(
  () => import('./components/practice/FlashCheckModal'),
  'FlashCheckModal'
);
const WalkthroughModal = lazyNamed(
  () => import('./components/common/WalkthroughModal'),
  'WalkthroughModal'
);
const NotificationCenter = lazyNamed(
  () => import('./components/layout/NotificationCenter'),
  'NotificationCenter'
);
const Marketplace = lazyWithRetry(() => import('./components/Marketplace'));

export default function App() {
  const { user, profile, gamification, settings, isLoading, isAuthenticated } = useAuth();

  const { route, navigate: setActiveTab } = useWorkspaceRoute();
  const activeTab = route.tab;
  const { isDarkMode, toggleTheme, preference, changeTheme } = useTheme();
  const [guideOpen, setGuideOpen] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);
  const [previewSettingsOpen, setPreviewSettingsOpen] = useState(false);
  const [copilotPrompt, setCopilotPrompt] = useState('');
  const [savedSection, setSavedSection] = useState<'notes' | 'flashcards' | 'bookmarks'>('notes');

  const [resetToken, setResetToken] = useState<string | null>(() => {
    try { return new URLSearchParams(window.location.search).get('reset_token'); }
    catch { return null; }
  });
  useEffect(() => {
    if (!resetToken) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('reset_token');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch { /* keep the reset flow usable if history cannot be changed */ }
  }, [resetToken]);
  const [copilotContext, setCopilotContext] = useState<string>('');
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [isContextPanelOpen, setIsContextPanelOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('math');
  const [practiceLaunchContext, setPracticeLaunchContext] = useState<PracticeNavigationContext | null>(null);
  const [isFlashCheckOpen, setIsFlashCheckOpen] = useState<boolean>(false);
  const [isZenMode, setIsZenMode] = useState<boolean>(false);
  const [inspectedFormula, setInspectedFormula] = useState<FormulaInspectionData | null>(null);
  const [isWalkthroughOpen, setIsWalkthroughOpen] = useState(false);

  // A first visit is an interactive, unsaved preview. Account sessions, reset links
  // and the public site take precedence. No sample data enters an account.
  const isGuestMode = !isLoading && !isAuthenticated && !route.publicPage && !resetToken && !AuthClient.hasSession();
  const [guestRemaining, setGuestRemaining] = useState(() => getGuestQuotaRemaining());
  const startGuestPreview = useCallback(() => {
    setIsAuthModalOpen(false);
    setActiveTab('dashboard');
  }, [setActiveTab]);
  const exitGuestPreview = useCallback(() => {
    clearGuestSessionData();
    try { localStorage.removeItem(GUEST_MODE_STORAGE_KEY); } catch { /* ignore */ }
    setPreviewSettingsOpen(false);
    setActiveTab('overview');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [setActiveTab]);
  const openSignIn = useCallback(() => {
    setPreviewSettingsOpen(false);
    setAuthModalMode('signin');
    setIsAuthModalOpen(true);
  }, []);
  const openTour = useCallback(() => {
    setPreviewSettingsOpen(false);
    setGuideOpen(false);
    setIsWalkthroughOpen(true);
  }, []);

  useEffect(() => {
    if (isGuestMode) {
      try { localStorage.setItem(GUEST_MODE_STORAGE_KEY, 'true'); } catch { /* in-memory preview */ }
    } else if (isAuthenticated) {
      clearGuestSessionData();
      setPreviewSettingsOpen(false);
      if (route.publicPage) setActiveTab('dashboard');
    } else if (route.publicPage) {
      try { localStorage.removeItem(GUEST_MODE_STORAGE_KEY); } catch { /* ignore */ }
      setPreviewSettingsOpen(false);
    }
  }, [isAuthenticated, isGuestMode, route.publicPage, setActiveTab]);

  useEffect(() => {
    window.addEventListener('learnco:sign-in', openSignIn);
    return () => window.removeEventListener('learnco:sign-in', openSignIn);
  }, [openSignIn]);

  useEffect(() => {
    if (activeTab !== 'copilot') {
      setCopilotContext('');
      setCopilotPrompt('');
    }
    if (activeTab === 'saved') {
      setSavedSection(route.savedSection || 'notes');
    } else {
      setSavedSection('notes');
    }
    if (activeTab === 'profile') {
      if (route.profileTab && route.profileTab !== 'library') {
        setProfileInitialTab(route.profileTab);
      }
      if (route.profileSection) {
        setProfileInitialSection(route.profileSection);
      }
    }
    if (route.subjectId) setSelectedSubjectId(route.subjectId);
    setIsSearchOpen(false);
    setGuideOpen(false);
    setIsContextPanelOpen(false);
  }, [activeTab, route.subjectId, route.savedSection, route.profileTab, route.profileSection]);

  useEffect(() => {
    const syncGuestQuota = () => setGuestRemaining(getGuestQuotaRemaining());
    syncGuestQuota();
    window.addEventListener(GUEST_QUOTA_UPDATED_EVENT, syncGuestQuota);
    return () => window.removeEventListener(GUEST_QUOTA_UPDATED_EVENT, syncGuestQuota);
  }, []);

  const practiceAccountId = isAuthenticated && typeof user?.id === 'string' ? user.id : null;
  const { attempts, masteries } = useLocalPractice(practiceAccountId);
  const [accountNotices, setAccountNotices] = useLocalNotifications(practiceAccountId);
  const [guestNotices, setGuestNotices] = useState<NotificationItem[]>([{
    id: 'welcome', title: 'Welcome to LearnCo', type: 'reminder', isRead: false,
    message: 'Explore the sample workspace or take a look at the study guide to get started.',
    actionUrl: 'user-guide', timestamp: 'Today',
  }]);
  const notifications = isGuestMode ? guestNotices : accountNotices;
  const setNotifications = isGuestMode ? setGuestNotices : setAccountNotices;

  // Smart Study Reminder upon arrival (Deterministic, Zero AI cost)
  const [arrivalReminder, setArrivalReminder] = useState<{
    accountId: string;
    id: string;
    title: string;
    message: string;
    actionUrl: string;
    actionLabel: string;
  } | null>(null);

  useEffect(() => {
    if (!practiceAccountId) return;
    const reminderKey = `learnco_arrival_reminded_v2:account:${encodeURIComponent(practiceAccountId)}`;
    // Storage can throw SecurityError on privacy-restricted browsers; fail
    // open (in-memory) instead of breaking the arrival reminder flow.
    let alreadyRemindedSession: string | null = null;
    try {
      alreadyRemindedSession = sessionStorage.getItem(reminderKey);
      if (!alreadyRemindedSession) {
        sessionStorage.setItem(reminderKey, 'true');
      }
    } catch {
      alreadyRemindedSession = 'true';
    }
    if (!alreadyRemindedSession) {
      const hour = new Date().getHours();
      const currentStreak = gamification?.currentStreak ?? 0;
      const solvedToday = gamification?.dailyQuestionsSolvedToday ?? 0;
      const missedCount = attempts.filter((a) => !a.isCorrect).length;

      let title = 'Smart Study Reminder';
      let message = 'Welcome back! Ready to advance your STEM concept mastery today?';
      let actionUrl = 'practice';
      let actionLabel = 'Start Practice';

      if (solvedToday === 0 && currentStreak > 0) {
        title = `🔥 Protect Your ${currentStreak}-Day Streak!`;
        message = `You haven't practiced yet today. Try a question to build your practice habit.`;
        actionUrl = 'practice';
        actionLabel = 'Solve 1 Problem';
      } else if (missedCount > 0) {
        title = '📓 Mistake Notebook: Spaced Review Ready';
        message = `You have ${missedCount} incorrect practice attempt${missedCount > 1 ? 's' : ''} recorded on this device. Review the concepts you found difficult.`;
        actionUrl = 'intelligence';
        actionLabel = 'Review Mistakes';
      } else if (hour < 12) {
        title = '🌅 Morning High-Yield Focus Block';
        message = 'Working memory is at peak capacity. Tackle 3 diagnostic derivation questions.';
        actionUrl = 'practice';
        actionLabel = 'Practice Arena';
      } else if (hour >= 18) {
        title = '🎙️ Evening Oral Defense Examination';
        message = 'Test your verbal STEM articulation with 1 of 100 free pre-generated oral exam questions.';
        actionUrl = 'voice-exam';
        actionLabel = 'Oral Defense Exam';
      } else {
        title = '🔬 3D STEM Virtual Simulations';
        message = 'Experiment with interactive 3D multivariable calculus surfaces or oscillator phase plots.';
        actionUrl = 'simulations';
        actionLabel = 'Explore 3D Labs';
      }

      setArrivalReminder({
        accountId: practiceAccountId,
        id: `arrival-remind-${Date.now()}`,
        title,
        message,
        actionUrl,
        actionLabel,
      });

      // Also prepend to Notification Center so the user has persistent access
      setNotifications((prev) => [
        {
          id: `notif-arrival-${Date.now()}`,
          type: 'reminder',
          title,
          message,
          timestamp: 'Just now',
          isRead: false,
          actionUrl,
        },
        ...prev,
      ]);
    }
  }, [practiceAccountId, attempts, gamification?.currentStreak, gamification?.dailyQuestionsSolvedToday, setNotifications]);

  const [profileInitialTab, setProfileInitialTab] = useState<'analytics' | 'settings' | 'mistakes' | 'xp_trail'>('analytics');
  const [profileInitialSection, setProfileInitialSection] = useState<'account' | 'appearance' | 'learning' | 'notifications' | 'privacy'>('account');

  useEffect(() => {
    if (!arrivalReminder) return;
    const timer = window.setTimeout(() => setArrivalReminder(null), 6500);
    return () => window.clearTimeout(timer);
  }, [arrivalReminder]);

  const openSettings = useCallback(() => {
    if (!isAuthenticated) { setPreviewSettingsOpen(true); return; }
    setProfileInitialTab('settings');
    setProfileInitialSection('account');
    setActiveTab('profile', { subtab: 'settings', settingsSection: 'account' });
  }, [isAuthenticated, setActiveTab]);
  const openProfile = useCallback(() => {
    if (!isAuthenticated) { setPreviewSettingsOpen(true); return; }
    setProfileInitialTab('analytics');
    setActiveTab('profile', { subtab: 'analytics' });
  }, [isAuthenticated, setActiveTab]);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  const openSearch = useCallback(() => setIsSearchOpen(true), []);
  const openNotifications = useCallback(() => setIsNotificationOpen(true), []);
  const toggleContextPanel = useCallback(() => setIsContextPanelOpen((prev) => !prev), []);
  const openFlashCheck = useCallback(() => setIsFlashCheckOpen(true), []);
  const toggleZenMode = useCallback(() => setIsZenMode((prev) => !prev), []);
  const openStreak = useCallback(() => setStreakOpen(true), []);

  const handleSelectNotification = useCallback((item: NotificationItem) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
    );
    if (item.actionUrl) {
      setActiveTab(item.actionUrl);
      setIsNotificationOpen(false);
    }
  }, [setActiveTab, setNotifications]);

  const handleMarkAllNotificationsAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, [setNotifications]);

  // Global keyboard shortcut for Search (⌘K / Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Global listener for interactive formula inspection, flash check, and zen mode
  useEffect(() => {
    const handleInspect = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.latex) {
        setInspectedFormula({ latex: detail.latex });
      }
    };
    const handleFlashCheck = () => setIsFlashCheckOpen(true);
    const handleZenToggle = () => setIsZenMode((prev) => !prev);
    const handleOfflinePackLaunch = () => setActiveTab('practice');

    window.addEventListener('learnco-inspect-formula', handleInspect);
    window.addEventListener('learnco-open-flash-check', handleFlashCheck);
    window.addEventListener('learnco-toggle-zen-mode', handleZenToggle);
    window.addEventListener('learnco-launch-offline-olympiad-pack', handleOfflinePackLaunch);

    return () => {
      window.removeEventListener('learnco-inspect-formula', handleInspect);
      window.removeEventListener('learnco-open-flash-check', handleFlashCheck);
      window.removeEventListener('learnco-toggle-zen-mode', handleZenToggle);
      window.removeEventListener('learnco-launch-offline-olympiad-pack', handleOfflinePackLaunch);
    };
  }, []);

  const handleOpenCopilotWithContext = useCallback((context: string) => {
    setCopilotContext(context);
    setActiveTab('copilot');
  }, [setActiveTab]);

  const handleNavigateWithContext = useCallback((tabId: string, context?: any) => {
    if (context?.subjectId) {
      setSelectedSubjectId(context.subjectId);
    }
    if (
      tabId === 'practice' &&
      context &&
      (context.subjectId ||
        context.topicId ||
        context.subtopicId ||
        context.conceptId ||
        context.chapterId ||
        context.mode ||
        context.title)
    ) {
      setPracticeLaunchContext({
        subjectId: context.subjectId,
        topicId: context.topicId,
        subtopicId: context.subtopicId,
        conceptId: context.conceptId,
        chapterId: context.chapterId,
        mode: context.mode,
        title: context.title,
      });
    }
    if (tabId === 'copilot' && (context?.prompt || context?.initialPrompt)) {
      setCopilotPrompt(context.prompt || context.initialPrompt);
    }
    if (tabId === 'saved' && context?.section) {
      setSavedSection(context.section);
      setActiveTab('saved', { section: context.section });
      return;
    }
    if (tabId === 'profile' && context?.subtab) {
      setProfileInitialTab(context.subtab);
      if (context.settingsSection) setProfileInitialSection(context.settingsSection);
      setActiveTab('profile', { subtab: context.subtab, settingsSection: context.settingsSection });
      return;
    }
    if (tabId === 'ami' && context?.amiTab) {
      setActiveTab('ami', { amiTab: context.amiTab });
      return;
    }
    if (tabId === 'achievers' && context?.achieversTab) {
      setActiveTab('achievers', { achieversTab: context.achieversTab });
      return;
    }
    if (tabId === 'ai-tools' && context?.aiTool) {
      setActiveTab('ai-tools', { aiTool: context.aiTool });
      return;
    }
    if (tabId === 'flash-check') { setIsFlashCheckOpen(true); return; }
    setActiveTab(tabId, tabId === 'learn' ? context : undefined);
  }, [setActiveTab]);

  const handleConsumePracticeContext = useCallback(() => {
    setPracticeLaunchContext(null);
  }, []);

  const isAdmin = user?.role === 'admin' || profile?.role === 'admin';
  const averageMasteryPercent =
    attempts.length > 0 && masteries.length > 0
      ? Math.round(masteries.reduce((sum, m) => sum + m.masteryScore, 0) / masteries.length)
      : 0;

  // Convert auth profile to legacy UserProfile view format
  const effectiveLegacyUser: UserProfile = {
    id: user?.id || (isGuestMode ? 'guest_scholar_id' : 'guest-learner'),
    userId: user?.id || profile?.userId || (isGuestMode ? 'guest_scholar_id' : 'guest-learner'),
    fullName:
      profile?.displayName ||
      profile?.fullName ||
      (user?.email ? user.email.split('@')[0] : isGuestMode ? 'Alex' : 'Guest'),
    email: user?.email || profile?.email || (isGuestMode ? 'guest@learnco.ai' : 'guest@learn.co'),
    avatarUrl: profile?.avatarUrl || (isGuestMode ? '/illustrations/alex.webp' : ''),
    role: (isAdmin ? 'admin' : profile?.role || user?.role || 'student') as any,
    joinedDate: profile?.joinedDate || new Date().toISOString().split('T')[0],
    xp: gamification?.xp ?? 0,
    level: gamification?.level ?? 1,
    currentStreak: gamification?.currentStreak ?? 0,
    longestStreak: gamification?.longestStreak ?? 0,
    dailyAllowanceLimit: !isAuthenticated && isGuestMode ? GUEST_LIMITS.practiceQuestions : DAILY_PRACTICE_LIMIT,
    dailyQuestionsSolvedToday:
      !isAuthenticated && isGuestMode
        ? guestRemaining.state.practiceQuestionsUsed
        : gamification?.dailyQuestionsSolvedToday || 0,
    targetExam: profile?.targetExam || 'Advanced STEM Diagnostics',
    targetScore: profile?.targetScore || 'Top 1% Percentile',
    examDate: profile?.examDate || '',
    subjects: profile?.subjects || ['physics', 'math', 'chemistry', 'cs'],
    studyTimeMinutesThisWeek: profile?.studyTimeMinutesThisWeek ?? 0,
  };

  const allowanceRemaining = isGuestMode ? guestRemaining.practiceRemaining
    : Math.max(0, DAILY_PRACTICE_LIMIT - (gamification?.dailyQuestionsSolvedToday ?? 0));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-dvh gap-4 bg-canvas" role="status" aria-label="Opening LearnCo">
        <BrandLogo size="lg" /><Loader2 className="size-5 text-brand-text animate-spin" />
      </div>
    );
  }

  // If user arrives from a password reset link: show focused reset screen immediately
  if (resetToken) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex flex-col font-sans selection:bg-action dark:selection:bg-action selection:text-white dark:selection:text-white">
        <header className="w-full border-b border-line bg-surface px-4 sm:px-6 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              onClick={toggleTheme}
              className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-ink-soft dark:text-ink-muted hover:bg-canvas dark:hover:bg-subtle transition-colors cursor-pointer"
              aria-label="Toggle theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>
        <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 py-10">
          <Suspense
            fallback={
              <div className="p-8 rounded-xl bg-surface border border-line flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-brand-text animate-spin" />
              </div>
            }
          >
            <AuthView
              initialResetToken={resetToken}
              onExitReset={() => setResetToken(null)}
              onNavigateToTab={() => setActiveTab('dashboard')}
            />
          </Suspense>
        </main>
      </div>
    );
  }

  // If user is not signed in and not in guest mode: Editorial Landing Site + Direct Sign In / Create Account Modal + Embedded Auth Portal
  if (!isAuthenticated && !isGuestMode) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-canvas text-ink flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-brand-text animate-spin" />
          </div>
        }
      >
        <LandingSite
          isDarkMode={isDarkMode}
          onToggleTheme={toggleTheme}
          pwaInstallSlot={<PWAInstallButton />}
          onOpenAuth={(mode = 'signin') => {
            setAuthModalMode(mode === 'signup' ? 'signup' : 'signin');
            setIsAuthModalOpen(true);
          }}
          onExploreGuest={startGuestPreview}
          authSlot={
            <Suspense
              fallback={
                <div className="p-8 rounded-xl bg-surface border border-line flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-brand-text animate-spin" />
                </div>
              }
            >
              <AuthView
                initialResetToken={resetToken}
                onExitReset={() => setResetToken(null)}
                onNavigateToTab={() => setActiveTab('dashboard')}
                onExploreGuest={startGuestPreview}
              />
            </Suspense>
          }
        />
        {isAuthModalOpen && (
          <Suspense fallback={null}>
            <AuthModal
              isOpen={isAuthModalOpen}
              initialMode={authModalMode}
              onClose={() => setIsAuthModalOpen(false)}
              onExploreGuest={startGuestPreview}
            />
          </Suspense>
        )}
      </Suspense>
    );
  }

  // If new user needs onboarding
  if (
    isAuthenticated &&
    profile &&
    (profile.onboardingStatus === 'NOT_STARTED' || profile.onboardingStatus === 'IN_PROGRESS')
  ) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-canvas flex items-center justify-center" role="status" aria-label="Loading study environment">
            <Loader2 className="w-8 h-8 text-brand-text animate-spin" />
          </div>
        }
      >
        <OnboardingWizard />
      </Suspense>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="workspace">
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main-content')?.focus({ preventScroll: false });
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-3 focus:rounded-xl focus:bg-action focus:text-white"
      >
        Skip to main content
      </a>
      <Suspense fallback={<div className="study-rail" />}>
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} dailyAllowanceRemaining={allowanceRemaining}
          onSettings={openSettings} onSignIn={openSignIn} onOpenGuide={openGuide} />
      </Suspense>
      <div className="workspace-stage">
        <Suspense fallback={<div className="workspace-header h-[var(--topbar)]" />}>
          <Navbar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onOpenSearch={openSearch}
            onOpenNotifications={openNotifications}
            unreadNotificationsCount={notifications.filter((n) => !n.isRead).length}
            onToggleContextPanel={toggleContextPanel}
            isDarkMode={isDarkMode}
            onToggleTheme={toggleTheme}
            onOpenProfile={openProfile}
            onSettings={openSettings}
            onOpenAuthModal={openSignIn}
            onExitGuest={exitGuestPreview}
            onOpenFlashCheck={openFlashCheck}
            onToggleZenMode={toggleZenMode}
            isZenMode={isZenMode}
            onOpenStreak={openStreak}
            onOpenGuide={openGuide}
            onOpenTour={openTour}
          />
        </Suspense>
        <Suspense fallback={<ScreenSkeleton />}>
          <ZenFocusCanvas isActive={isZenMode} onExit={() => setIsZenMode(false)}>
          <main id="main-content" tabIndex={-1} className="workspace-main" data-page={activeTab}>
            <ErrorBoundary key={`${activeTab}:${practiceAccountId ?? 'guest'}`} fallbackTitle="This page couldn’t load"
              fallbackMessage="Your workspace is still available. Try reloading this page.">
            <Suspense fallback={<ScreenSkeleton label="Opening workspace…" />}>
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10, scale: 0.994 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                className="route-content"
                style={{ transformOrigin: 'top center', willChange: 'opacity, transform' }}
              >
              {activeTab === 'dashboard' && (
                <DashboardView
                  user={effectiveLegacyUser}
                  masteries={masteries}
                  attempts={attempts}
                  onNavigate={handleNavigateWithContext}
                  onSelectSubject={(subjectId) => {
                    setSelectedSubjectId(subjectId);
                    setActiveTab('learn', { subjectId });
                  }}
                />
              )}

              {activeTab === 'concepts' && (
                <ConceptLibraryView
                  onOpenCopilotWithContext={handleOpenCopilotWithContext}
                  onNavigateToPractice={() => setActiveTab('practice')}
                />
              )}

              {activeTab === 'knowledge-tree' && (
                <KnowledgeTreeView
                  onStartPractice={(ctx) => {
                    setPracticeLaunchContext(ctx);
                    setActiveTab('practice');
                  }}
                  onStartBossBattle={(subjectId, chapterId, title) => {
                    setPracticeLaunchContext({
                      subjectId,
                      chapterId,
                      mode: 'boss_battle',
                      title: `${title} Boss Battle`,
                    });
                    setActiveTab('practice');
                  }}
                />
              )}

              {activeTab === 'ai-tools' && (
                <AIToolsView
                  initialTool={route.aiTool}
                  onChangeTool={(aiTool) => setActiveTab('ai-tools', { aiTool })}
                  onNavigateToTab={handleNavigateWithContext}
                  onOpenAuthModal={() => {
                    setAuthModalMode('signin');
                    setIsAuthModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'learn' && (
                <LearnView
                  key={`${route.subjectId}:${route.conceptId}`}
                  initialSubjectId={route.subjectId || selectedSubjectId}
                  initialConceptId={route.conceptId}
                  onChangeSubject={(subjectId) => {
                    setSelectedSubjectId(subjectId);
                    setActiveTab('learn', { subjectId });
                  }}
                  onCompleteConcept={() => {}}
                  onOpenCopilotWithContext={handleOpenCopilotWithContext}
                  onOpenKnowledgeTree={() => setActiveTab('knowledge-tree')}
                />
              )}

              {activeTab === 'practice' && (
                <PracticeView
                  key={practiceAccountId || 'signed-out'}
                  onOpenCopilotWithContext={handleOpenCopilotWithContext}
                  initialPracticeContext={practiceLaunchContext}
                  onConsumePracticeContext={handleConsumePracticeContext}
                />
              )}

              {activeTab === 'focus' && (
                <GenFocusTimerView
                  onNavigateToTab={handleNavigateWithContext}
                  onToggleZenMode={() => setIsZenMode((prev) => !prev)}
                  onAwardXp={(xp, reason) => awardXp(xp, reason)}
                />
              )}

              {activeTab === 'create' && (
                <CreatorStudioView key={practiceAccountId || 'signed-out'} onNavigateToPractice={() => setActiveTab('practice')} />
              )}

              {activeTab === 'mentor' && (
                <MentorView
                  user={effectiveLegacyUser}
                  masteries={masteries}
                  attempts={attempts}
                  onStartRevision={() => setActiveTab('practice')}
                  onNavigateToCopilot={(prompt) => {
                    setCopilotContext(prompt || '');
                    setActiveTab('copilot');
                  }}
                />
              )}

              {activeTab === 'copilot' && (
                <CopilotView
                  user={effectiveLegacyUser}
                  initialContext={copilotContext}
                  initialPrompt={copilotPrompt}
                  onNavigateToTab={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'ami' && (
                <AmiSuiteView
                  initialSubTab={route.amiTab}
                  onChangeSubTab={(amiTab) => setActiveTab('ami', { amiTab })}
                  onNavigateToTab={handleNavigateWithContext}
                />
              )}

              {activeTab === 'simulations' && (
                <SimulationsHubView onNavigateToTab={(tab) => setActiveTab(tab)} />
              )}

              {activeTab === 'achievers' && (
                <AchieversHubView
                  initialSubTab={route.achieversTab}
                  onChangeSubTab={(achieversTab) => setActiveTab('achievers', { achieversTab })}
                  onNavigateToTab={handleNavigateWithContext}
                />
              )}

              {activeTab === 'study-studio' && (
                <StudyStudioView
                  initialSubTab={route.studyStudioTab}
                  onChangeSubTab={(studyStudioTab) => setActiveTab('study-studio', { studyStudioTab })}
                  onOpenAuthModal={openSignIn}
                />
              )}

              {activeTab === 'planner' && <PlannerView />}

              {activeTab === 'marketplace' && <Marketplace key={practiceAccountId} />}

              {activeTab === 'leaderboard' && (
                <div className="max-w-5xl mx-auto animate-in fade-in duration-200">
                  <Leaderboard
                    onNavigateToPrivacySettings={() => {
                      setProfileInitialTab('settings');
                      setProfileInitialSection('privacy');
                      setActiveTab('profile', { subtab: 'settings', settingsSection: 'privacy' });
                    }}
                  />
                </div>
              )}

              {activeTab === 'gamification' && <GamificationView />}

              {activeTab === 'intelligence' && (
                <IntelligenceView
                  user={effectiveLegacyUser}
                  masteries={masteries}
                  attempts={attempts}
                  onNavigateTab={handleNavigateWithContext}
                />
              )}

              {activeTab === 'admin' &&
                (isAdmin ? (
                  <AdminStudioView />
                ) : (
                  <div className="max-w-xl mx-auto mt-12 p-8 rounded-xl bg-surface border border-line text-center space-y-4">
                    <div className="w-12 h-12 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] text-[#9E1C24] dark:text-[#FCA5A5] flex items-center justify-center mx-auto">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <h2 className="text-lg font-black text-ink">
                      Administrator Access Required
                    </h2>
                    <p className="text-xs text-ink-soft font-medium">
                      Admin Studio is restricted to verified administrators. Return to your learning dashboard to continue studying.
                    </p>
                    <button
                      onClick={() => setActiveTab('dashboard')}
                      className="px-5 py-2.5 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-bold cursor-pointer"
                    >
                      Back to Dashboard
                    </button>
                  </div>
                ))}

              {activeTab === 'digital-archive' && (
                <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-200">
                  <DigitalArchiveHub selectedSubject="math" />
                </div>
              )}

              {activeTab === 'docs' && <DocsViewer />}

              {activeTab === 'study-rooms' && <StudyRoomsView onNavigateToTab={(tab) => setActiveTab(tab)} />}
              {activeTab === 'voice-exam' && <VoiceExamView onNavigateToTab={(tab) => setActiveTab(tab)} />}
              {activeTab === 'forecaster' && <ExamForecasterView onNavigateToTab={(tab) => setActiveTab(tab)} />}
              {activeTab === 'offline-sync' && <OfflineSyncView onNavigateToTab={(tab) => setActiveTab(tab)} />}
              {activeTab === 'saved' && <SavedView key={savedSection} initialSection={savedSection} onNavigate={handleNavigateWithContext} />}

              {(activeTab === 'user-guide' || activeTab === 'guide') && (
                <UserGuideView onNavigateToTab={handleNavigateWithContext} />
              )}

              {activeTab === 'profile' && (
                <ProfileView
                  key={`${profileInitialTab}:${profileInitialSection}`}
                  onOpenCopilotWithContext={handleOpenCopilotWithContext}
                  initialTab={profileInitialTab}
                  initialSettingsSection={profileInitialSection}
                />
              )}

              {(activeTab === 'auth' ||
                activeTab === 'signin' ||
                activeTab === 'signup' ||
                activeTab === 'signout') && (
                <AuthView
                  initialMode={
                    activeTab === 'signup'
                      ? 'signup'
                      : activeTab === 'signout'
                      ? 'session'
                      : 'signin'
                  }
                  onNavigateToTab={(tab) => setActiveTab(tab)}
                />
              )}
              </motion.div>
            </Suspense>
          </ErrorBoundary>
        </main>
        </ZenFocusCanvas>
        </Suspense>

        {/* Right Collapsible Socratic Companion Panel */}
        {isContextPanelOpen && (
          <Suspense fallback={null}>
            <RightContextPanel
              isOpen={isContextPanelOpen}
              onClose={() => setIsContextPanelOpen(false)}
              activeSubject={selectedSubjectId}
              averageMastery={averageMasteryPercent}
              activeStreak={gamification?.currentStreak ?? 0}
              onAskCopilot={(prompt) => {
                setCopilotPrompt(prompt);
                setActiveTab('copilot');
                setIsContextPanelOpen(false);
              }}
            />
          </Suspense>
        )}
      </div>

      {previewSettingsOpen && isGuestMode && <PreviewSettings preference={preference} onChange={changeTheme}
        onSignIn={openSignIn} onTour={openTour} onClose={() => setPreviewSettingsOpen(false)} onExit={exitGuestPreview} />}
      {streakOpen && <Suspense fallback={null}>
        <StreakModal isOpen onClose={() => setStreakOpen(false)} />
      </Suspense>}
      {arrivalReminder?.accountId === practiceAccountId && !isWalkthroughOpen && (
        <div role="status" className="panel elev-3 fixed bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:bottom-20 right-4 md:right-6 z-40 max-w-[calc(100vw-32px)] w-80 p-4 text-sm flex gap-2 items-start animate-in">
          <button className="text-left" onClick={() => { setActiveTab(arrivalReminder.actionUrl); setArrivalReminder(null); }}>
            <strong>{arrivalReminder.title}</strong><p className="text-ink-soft text-xs my-1">{arrivalReminder.message}</p>
            <span className="text-link">{arrivalReminder.actionLabel}</span>
          </button>
          <button className="icon-button -mt-2 -mr-2" onClick={() => setArrivalReminder(null)} aria-label="Dismiss smart reminder"><X size={16}/></button>
        </div>
      )}

      {/* Global Command Search Modal (⌘K) */}
      {isSearchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal
            isOpen={isSearchOpen}
            onClose={() => setIsSearchOpen(false)}
            onNavigate={handleNavigateWithContext}

          />
        </Suspense>
      )}

      {/* Notification Center Drawer */}
      {isNotificationOpen && (
        <Suspense fallback={null}>
          <NotificationCenter
            isOpen={isNotificationOpen}
            onClose={() => setIsNotificationOpen(false)}
            notifications={notifications}
            onSelectNotification={handleSelectNotification}
            onMarkAllAsRead={handleMarkAllNotificationsAsRead}

          />
        </Suspense>
      )}

      {/* Auth Modal (Sign In / Sign Up) */}
      {isAuthModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={isAuthModalOpen}
            initialMode={authModalMode}
            onClose={() => setIsAuthModalOpen(false)}
          />
        </Suspense>
      )}

      {!isZenMode && <Suspense fallback={null}>
        <MobileAllTabsNav activeTab={activeTab} setActiveTab={setActiveTab} dailyAllowanceRemaining={allowanceRemaining} />
      </Suspense>}

      {/* Spaced-Repetition Micro-Quiz Modal (60s Flash Check) */}
      {isFlashCheckOpen && (
        <Suspense fallback={null}>
          <FlashCheckModal
            isOpen={isFlashCheckOpen}
            onClose={() => setIsFlashCheckOpen(false)}
            onComplete={(xpEarned) => {
              awardXp(xpEarned, 'Completed 60s Flash Check');
              setNotifications((prev) => [
                {
                  id: `notif-fc-${Date.now()}`,
                  type: 'achievement',
                  title: `⚡ Flash Check Completed (+${xpEarned} XP)`,
                  message: 'Sample flash check completed. Activity points are stored on this device; review intervals were not updated.',
                  timestamp: 'Just now',
                  isRead: false,
                  actionUrl: 'practice',
                },
                ...prev,
              ]);
            }}
            onAskCopilot={(prompt) => {
              setCopilotContext(prompt);
              setActiveTab('copilot');
              setIsFlashCheckOpen(false);
            }}
          />
        </Suspense>
      )}

      {/* Interactive Formula Inspector Tooltip & Invariant Modal */}
      {inspectedFormula && (
        <Suspense fallback={null}>
          <FormulaInspectorModal
            formulaData={inspectedFormula}
            onClose={() => setInspectedFormula(null)}
            onAskCopilot={(prompt) => {
              setCopilotContext(prompt);
              setActiveTab('copilot');
              setInspectedFormula(null);
            }}
          />
        </Suspense>
      )}

      {/* First-Time Onboarding Walkthrough Tour */}
      {isWalkthroughOpen && (
        <Suspense fallback={null}>
          <WalkthroughModal
            isOpen={isWalkthroughOpen}
            onClose={() => {
              setIsWalkthroughOpen(false);
              try { localStorage.setItem('learnco_walkthrough_seen', 'true'); } catch { /* storage unavailable */ }
            }}
            onNavigate={(tab) => {
              setActiveTab(tab);
              setIsWalkthroughOpen(false);
              try { localStorage.setItem('learnco_walkthrough_seen', 'true'); } catch { /* storage unavailable */ }
            }}
          />
        </Suspense>
      )}

      {/* Floating contextual Guide tab (also opens from Help or the account menu). */}
      {!isZenMode && (
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <FloatingGuideButton
              activeTab={activeTab}
              isOpen={guideOpen}
              onOpen={() => setGuideOpen(true)}
              onNavigate={handleNavigateWithContext}
              onClose={() => setGuideOpen(false)}
              onTakeTour={openTour}
            />
          </Suspense>
        </ErrorBoundary>
      )}
      {activeTab !== 'copilot' && !isZenMode && (
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <OmniCopilot />
          </Suspense>
        </ErrorBoundary>
      )}
      <ErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          {activeTab === 'offline-sync' && <IOSInstallBanner />}
        </Suspense>
      </ErrorBoundary>
      <ErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <OfflineIndicator onOpenOfflineSync={() => setActiveTab('offline-sync')} />
        </Suspense>
      </ErrorBoundary>
      <LevelUpModal />
      <StreakCelebrationOverlay />
    </div>
    </MotionConfig>
  );
}
