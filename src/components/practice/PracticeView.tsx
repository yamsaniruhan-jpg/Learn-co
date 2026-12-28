import React, { useState, useEffect, useRef } from 'react';
import {
  SubjectId,
  ExamTrackId,
  SubjectCurriculum,
  PracticeSessionConfig,
  QuestionBankItem,
  PracticeRecommendation,
  WeakTopicSignal,
} from '../../types/curriculum';
import { LearningClient } from '../../services/learningClient';
import { DAILY_PRACTICE_LIMIT } from '../../types/auth';
import { AuthClient } from '../../services/authClient';
import { useAuth } from '../../context/AuthContext';
import { PracticeArena } from './PracticeArena';
import { ConfidenceSummary } from './ConfidenceSummary';
import { useLocalPractice } from '../../utils/localPractice';
import { OfflineStorageManager } from '../../utils/offlineStorage';
import {
  creatorPracticeTransferKey,
  readCreatorPracticeTransfer,
  clearGuestCreatorPracticeTransfer,
} from '../../utils/creatorPracticeTransfer';
import {
  GUEST_LIMITS,
  GUEST_QUOTA_UPDATED_EVENT,
  getGuestQuotaRemaining,
} from '../../utils/guestMode';
import { PracticeResultsView } from './PracticeResultsView';
import { PracticeConfigModal } from '../learn/PracticeConfigModal';
import { RecommendedPracticeView } from './RecommendedPracticeView';
import { WeakTopicsView } from './WeakTopicsView';
import { PracticeHistoryView } from './PracticeHistoryView';
import { OlympiadContestView } from './OlympiadContestView';
import { ICTCodeRunnerLab } from './ICTCodeRunnerLab';
import { SurvivalModeView } from './SurvivalModeView';
import { FormattedMathText } from '../common/FormattedMathText';
import { formatCurriculumTopicTitle } from '../../utils/curriculumTitles';
import {
  Target,
  Zap,
  Sparkles,
  ShieldAlert,
  History,
  BookOpen,
  Filter,
  Search,
  ChevronRight,
  Bot,
  ShieldCheck,
  Award,
  Trophy,
  Code2,
  AlertCircle,
  RefreshCw,
  Flame,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { ScreenSkeleton } from '../ui/Skeleton';

export interface PracticeNavigationContext {
  subjectId?: SubjectId;
  topicId?: string;
  subtopicId?: string;
  conceptId?: string;
  chapterId?: string;
  mode?: PracticeSessionConfig['mode'];
  title?: string;
}

interface PracticeViewProps {
  onOpenCopilotWithContext: (context: string) => void;
  initialPracticeContext?: PracticeNavigationContext | null;
  onConsumePracticeContext?: () => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  onOpenCopilotWithContext,
  initialPracticeContext,
  onConsumePracticeContext,
}) => {
  const { gamification, refreshUserData, user, isAuthenticated } = useAuth();
  const { attempts: localAttempts } = useLocalPractice(user?.id || null);
  const [activeTab, setActiveTab] = useState<
    'hub' | 'contest' | 'survival' | 'ict_runner' | 'recommendations' | 'weak_topics' | 'history' | 'bank'
  >('hub');
  
  // Practice Session State
  const [activePracticeSession, setActivePracticeSession] = useState<{
    config: PracticeSessionConfig;
    questions: QuestionBankItem[];
  } | null>(null);

  const [sessionResults, setSessionResults] = useState<any | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState<boolean>(false);
  const [modalSubject, setModalSubject] = useState<SubjectId>('math');
  const [modalTopic, setModalTopic] = useState<string | undefined>(undefined);
  const [modalSubtopic, setModalSubtopic] = useState<string | undefined>(undefined);
  const [modalConcept, setModalConcept] = useState<string | undefined>(undefined);
  const [modalTitle, setModalTitle] = useState<string>('Calibrated 5-Question Ladder');

  // Consume navigation context (e.g. from Intelligence / Knowledge Tree / Boss Battle / Dashboard)
  useEffect(() => {
    if (initialPracticeContext) {
      if (initialPracticeContext.mode === 'survival') {
        setActivePracticeSession(null);
        setSessionResults(null);
        setActiveTab('survival');
        onConsumePracticeContext?.();
        return;
      }
      if (initialPracticeContext.mode === 'boss_battle' && initialPracticeContext.chapterId) {
        onConsumePracticeContext?.();
        void handleLaunchSession({
          sessionTitle: initialPracticeContext.title || 'Chapter Boss Battle',
          subjectId: initialPracticeContext.subjectId || 'math',
          chapterId: initialPracticeContext.chapterId,
          difficultyMode: 'hard',
          questionCount: 5,
          timed: true,
          timeLimitSeconds: 450,
          mode: 'boss_battle',
        }, true);
        return;
      }
      const subj = initialPracticeContext.subjectId || 'math';
      setModalSubject(subj);
      setModalTopic(initialPracticeContext.topicId);
      setModalSubtopic(initialPracticeContext.subtopicId);
      setModalConcept(initialPracticeContext.conceptId);
      setModalTitle(
        initialPracticeContext.title ||
          (initialPracticeContext.topicId
            ? `Targeted Drill: ${formatCurriculumTopicTitle(initialPracticeContext.topicId)}`
            : `${subj.toUpperCase()} Calibrated 5-Question Ladder`)
      );
      setActivePracticeSession(null);
      setSessionResults(null);
      setIsConfigModalOpen(true);
      onConsumePracticeContext?.();
    }
  }, [initialPracticeContext, onConsumePracticeContext]);

  // Creator Studio transfer session state
  const [creatorImportSession, setCreatorImportSession] = useState<{
    resourceTitle: string;
    questions: QuestionBankItem[];
    resourceId?: string;
    accountId: string;
  } | null>(null);

  const [guestPracticeRemaining, setGuestPracticeRemaining] = useState<number>(
    () => getGuestQuotaRemaining().practiceRemaining
  );
  const [lastFailedConfig, setLastFailedConfig] = useState<PracticeSessionConfig | null>(null);
  const [drillNeedsGuestRetry, setDrillNeedsGuestRetry] = useState<boolean>(false);

  useEffect(() => {
    const syncGuest = () => setGuestPracticeRemaining(getGuestQuotaRemaining().practiceRemaining);
    syncGuest();
    window.addEventListener(GUEST_QUOTA_UPDATED_EVENT, syncGuest);
    return () => window.removeEventListener(GUEST_QUOTA_UPDATED_EVENT, syncGuest);
  }, [user?.id, isAuthenticated]);

  useEffect(() => {
    const checkCreatorSession = () => {
      const accountId = typeof user?.id === 'string' ? user.id : null;
      const parsed = readCreatorPracticeTransfer(accountId);
      setCreatorImportSession(
        parsed
          ? {
              resourceTitle: parsed.resourceTitle || 'Creator Studio Custom Resource',
              questions: parsed.questions,
              resourceId: parsed.resourceId,
              accountId: accountId || 'guest',
            }
          : null
      );
    };

    checkCreatorSession();
    window.addEventListener('focus', checkCreatorSession);
    return () => window.removeEventListener('focus', checkCreatorSession);
  }, [user?.id]);

  // Async data
  const [recommendations, setRecommendations] = useState<PracticeRecommendation[]>([]);
  const [weakTopics, setWeakTopics] = useState<WeakTopicSignal[]>([]);
  const [curriculumSubjects, setCurriculumSubjects] = useState<SubjectCurriculum[]>([]);
  const [drillSubjectId, setDrillSubjectId] = useState<SubjectId>('math');
  const [drillExamTrack, setDrillExamTrack] = useState<ExamTrackId>('all');
  const [drillTopicId, setDrillTopicId] = useState<string>('');
  const [drillSubtopicId, setDrillSubtopicId] = useState<string>('');
  const [drillCount, setDrillCount] = useState<number>(10);
  const [drillDifficulty, setDrillDifficulty] = useState<'calibrated_ladder' | 'easy' | 'medium' | 'hard'>('calibrated_ladder');
  const [drillError, setDrillError] = useState<string | null>(null);
  const [launchingDrill, setLaunchingDrill] = useState<boolean>(false);
  const [bankQuestions, setBankQuestions] = useState<QuestionBankItem[]>([]);
  const [bankSubjectFilter, setBankSubjectFilter] = useState<string>('all');
  const [bankSearchQuery, setBankSearchQuery] = useState<string>('');
  const [isLoadingBank, setIsLoadingBank] = useState<boolean>(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [isLoadingHub, setIsLoadingHub] = useState<boolean>(true);
  const [hubError, setHubError] = useState<string | null>(null);

  const dailyQuotaRemaining =
    isAuthenticated && user
      ? Math.max(0, DAILY_PRACTICE_LIMIT - (gamification?.dailyQuestionsSolvedToday || 0))
      : guestPracticeRemaining;

  const loadHubData = async () => {
    setIsLoadingHub(true);
    setHubError(null);
    try {
      const [recs, weak, subjects] = await Promise.all([
        LearningClient.getRecommendations(),
        LearningClient.getWeakTopics(),
        LearningClient.getCurriculum('all'),
      ]);
      setRecommendations(recs);
      setWeakTopics(weak);
      if (Array.isArray(subjects) && subjects.length > 0) {
        setCurriculumSubjects(subjects);
      }
    } catch (err: any) {
      console.error('Failed to load practice hub data:', err);
      setHubError(err?.message || 'Could not load practice modules right now.');
    } finally {
      setIsLoadingHub(false);
    }
  };

  // Load recommendations, weak topics, and curriculum hierarchy for Guided Drill Builder.
  // Re-run when the signed-in account changes so switching accounts never
  // leaves another user's recommendations on screen.
  useEffect(() => {
    void loadHubData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Load Question Bank when Bank tab selected
  useEffect(() => {
    if (activeTab === 'bank') {
      void loadBank();
    }
  }, [activeTab, bankSubjectFilter, bankSearchQuery]);

  const loadBank = async () => {
    setIsLoadingBank(true);
    setBankError(null);
    try {
      const data = await LearningClient.getQuestionBank({
        subjectId: bankSubjectFilter !== 'all' ? (bankSubjectFilter as SubjectId) : undefined,
        searchQuery: bankSearchQuery || undefined,
        limit: 30,
      });
      setBankQuestions(data.questions);
    } catch (err: any) {
      console.error('Failed to load bank:', err);
      setBankError(err?.message || 'Failed to load question bank.');
    } finally {
      setIsLoadingBank(false);
    }
  };

  const seenQuestionIdsRef = useRef<Set<string>>(new Set());

  // Cross-device solved ID sync from backend / Cloud SQL
  useEffect(() => {
    let active = true;
    LearningClient.syncSolvedQuestionIds()
      .then((ids) => {
        if (!active) return;
        for (const id of ids) {
          if (id) seenQuestionIdsRef.current.add(id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Offline Olympiad Pack launch listener & handoff consumer
  useEffect(() => {
    const startPackSession = (packQuestions: QuestionBankItem[]) => {
      if (!packQuestions || packQuestions.length === 0) return;
      setSessionResults(null);
      setActivePracticeSession({
        config: {
          sessionTitle: 'Offline Olympiad Study Pack',
          examTrack: 'stem_olympiad',
          questionCount: packQuestions.length,
          timed: false,
          mode: 'standard',
        },
        questions: packQuestions,
      });
    };

    const pendingPack = OfflineStorageManager.consumeOfflinePackLaunch();
    if (pendingPack) {
      startPackSession(pendingPack.questions);
    }

    const handleOfflineLaunch = (ev: Event) => {
      const pack = (ev as CustomEvent<{ questions?: QuestionBankItem[] }>).detail || OfflineStorageManager.getOlympiadPack();
      if (pack?.questions?.length) {
        OfflineStorageManager.consumeOfflinePackLaunch();
        startPackSession(pack.questions);
      }
    };

    window.addEventListener('learnco-launch-offline-olympiad-pack', handleOfflineLaunch);
    return () => window.removeEventListener('learnco-launch-offline-olympiad-pack', handleOfflineLaunch);
  }, []);

  useEffect(() => {
    for (const att of localAttempts) {
      if (att.questionId) seenQuestionIdsRef.current.add(att.questionId);
    }
  }, [localAttempts]);

  const handleLaunchSession = async (config: PracticeSessionConfig, allowGuestFallback = false) => {
    if (launchingDrill) return;
    setIsConfigModalOpen(false);
    setDrillError(null);
    setLaunchingDrill(true);
    try {
      const mergedExcluded = Array.from(
        new Set([
          ...seenQuestionIdsRef.current,
          ...(config.excludeQuestionIds ?? []),
        ])
      ).slice(-1200);
      const session = await LearningClient.startPracticeSession(
        {
          ...config,
          excludeQuestionIds: mergedExcluded,
        },
        { allowGuestFallback }
      );
      if (session && session.questions && session.questions.length > 0) {
        session.questions.forEach((q) => seenQuestionIdsRef.current.add(q.id));
        setLastFailedConfig(null);
        setDrillNeedsGuestRetry(false);
        setActivePracticeSession({
          config: { ...config, questionCount: session.questions.length },
          questions: session.questions,
        });
        setSessionResults(null);
      } else {
        setDrillError('No questions matched that selection. Try resetting filters.');
      }
    } catch (err: any) {
      const msg = err?.message || 'Unable to generate sub-questions right now.';
      const canGuestRetry = !allowGuestFallback && (!AuthClient.hasSession() || /auth|401|retry|sign in/i.test(msg));
      setLastFailedConfig(config);
      setDrillNeedsGuestRetry(canGuestRetry);
      setDrillError(msg);
    } finally {
      setLaunchingDrill(false);
    }
  };

  // Derived Guided Drill Builder selections: Subject -> Topic -> Subtopic -> Create Sub-Questions
  const activeDrillSubject =
    curriculumSubjects.find((s) => s.id === drillSubjectId) || curriculumSubjects[0];
  const trackMatchingChapters = activeDrillSubject
    ? activeDrillSubject.chapters.filter(
        (ch) =>
          drillExamTrack === 'all' ||
          ch.examTracks.includes(drillExamTrack) ||
          ch.examTracks.includes('all')
      )
    : [];
  const effectiveDrillChapters =
    trackMatchingChapters.length > 0 ? trackMatchingChapters : activeDrillSubject?.chapters || [];
  const availableDrillTopics = effectiveDrillChapters.flatMap((ch) =>
    ch.topics.map((t) => ({ ...t, chapterTitle: ch.title }))
  );
  const activeDrillTopic =
    availableDrillTopics.find((t) => t.id === drillTopicId) || availableDrillTopics[0];
  const availableDrillSubtopics = activeDrillTopic?.subtopics || [];
  const activeDrillSubtopic =
    availableDrillSubtopics.find((st) => st.id === drillSubtopicId) || availableDrillSubtopics[0];

  useEffect(() => {
    if (availableDrillTopics.length > 0 && !availableDrillTopics.some((t) => t.id === drillTopicId)) {
      setDrillTopicId(availableDrillTopics[0].id);
    }
  }, [drillSubjectId, drillExamTrack, curriculumSubjects]);

  useEffect(() => {
    if (availableDrillSubtopics.length > 0 && !availableDrillSubtopics.some((st) => st.id === drillSubtopicId)) {
      setDrillSubtopicId(availableDrillSubtopics[0].id);
    }
  }, [activeDrillTopic?.id]);

  const handleStartQuickSubject = (subjectId: SubjectId) => {
    setModalSubject(subjectId);
    setModalTopic(undefined);
    setModalSubtopic(undefined);
    setModalConcept(undefined);
    setModalTitle(`${subjectId.toUpperCase()} Calibrated 5-Question Ladder`);
    setIsConfigModalOpen(true);
  };

  const handleLaunchRecommendation = (rec: PracticeRecommendation) => {
    handleLaunchSession({
      sessionTitle: rec.title,
      subjectId: rec.subjectId,
      topicId: rec.topicId,
      conceptId: rec.conceptId,
      difficultyMode: 'calibrated_ladder',
      questionCount: 5,
      timed: false,
      mode: 'standard',
    });
  };

  const handleStartWeakTopicDrill = (topicId: string, subjectId: SubjectId, topicTitle: string) => {
    handleLaunchSession({
      sessionTitle: `Remediation Drill: ${topicTitle}`,
      subjectId,
      topicId,
      difficultyMode: 'calibrated_ladder',
      questionCount: 5,
      timed: false,
      mode: 'weak_topics_remediation',
    });
  };

  const handleFinishPractice = (results: any) => {
    setActivePracticeSession(null);
    setSessionResults(results);
    refreshUserData();
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* 1. Active Practice Arena */}
      {activePracticeSession && (
        <PracticeArena
          questions={activePracticeSession.questions}
          config={activePracticeSession.config}
          onFinishSession={handleFinishPractice}
          onExit={() => setActivePracticeSession(null)}
        />
      )}

      {/* 2. Session Scorecard */}
      {!activePracticeSession && sessionResults && (
        <PracticeResultsView
          results={sessionResults}
          onRestart={() => handleLaunchSession(sessionResults.config || { questionCount: 5 })}
          onReturnToCurriculum={() => setSessionResults(null)}
        />
      )}

      {/* 3. Main Practice Hub */}
      {!activePracticeSession && !sessionResults && (
        <div className="space-y-6">
          {/* Header Banner */}
          <Card variant="elevated" padding="lg" className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary" size="sm">
                  Practice
                </Badge>
                <span className="flex items-center gap-1 text-xs text-[#4CAF8E] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Non-repeating calibrated sets</span>
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-ink font-display tracking-tight">
                Practice
              </h1>
              <p className="text-xs sm:text-sm text-ink-soft max-w-2xl leading-relaxed">
                Pick a subject, topic, and subtopic for adaptive drills, timed Olympiad contests, or coding labs.
              </p>

              {/* Quick Actions */}
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="xp"
                  size="md"
                  onClick={() => window.dispatchEvent(new CustomEvent('learnco-open-flash-check'))}
                  leftIcon={<Zap className="w-4 h-4 fill-current" />}
                >
                  60s Flash Check (+15 XP)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => window.dispatchEvent(new CustomEvent('learnco-toggle-zen-mode'))}
                >
                  Zen Study Mode
                </Button>
              </div>
            </div>

            {/* Daily Practice Limit Live Quota */}
            <div className="p-4 rounded-2xl bg-subtle border border-line shrink-0 text-center min-w-[176px]">
              <div className="text-caption uppercase tracking-wider text-ink-soft dark:text-ink-muted font-bold mb-1">
                {isAuthenticated && user ? 'Daily Quota' : 'Guest Practice Limit'}
              </div>
              <div className="text-2xl font-black text-ink dark:text-white tabular-nums">
                <span className="text-brand-text">
                  {isAuthenticated && user ? dailyQuotaRemaining : guestPracticeRemaining}
                </span>{' '}
                / {isAuthenticated && user ? DAILY_PRACTICE_LIMIT : GUEST_LIMITS.practiceQuestions}
              </div>
              <div className="text-caption text-ink-soft dark:text-ink-muted mt-0.5">
                {isAuthenticated && user ? 'Questions left today' : 'Guest questions left (not saved)'}
              </div>
            </div>
          </Card>

          {/* Creator Studio Imported Resource Banner */}
          {creatorImportSession && creatorImportSession.accountId === (user?.id || 'guest') && (
            <div className="p-5 rounded-2xl bg-subtle border border-brand flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 elev-1 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-action text-white shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-caption font-bold uppercase bg-tint dark:bg-hover text-brand-text">
                      {user?.id ? 'Creator Studio Import' : 'Creator Guest Preview'}
                    </span>
                    <h3 className="text-sm font-bold text-ink dark:text-white">
                      {creatorImportSession.resourceTitle}
                    </h3>
                  </div>
                  <p className="text-xs text-ink-soft mt-0.5 tabular-nums">
                    {creatorImportSession.questions.length} problems transferred and ready to solve in Practice Arena.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (user?.id) {
                      localStorage.removeItem(creatorPracticeTransferKey(creatorImportSession.accountId));
                    } else {
                      clearGuestCreatorPracticeTransfer();
                    }
                    setCreatorImportSession(null);
                  }}
                  className="flex-1 sm:flex-none px-3.5 py-2 text-xs font-bold rounded-xl text-ink-soft hover:bg-tint dark:hover:bg-hover transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePracticeSession({
                      config: {
                        subjectId: creatorImportSession.questions[0]?.subjectId || 'math',
                        questionTypes: ['single_choice'],
                        difficultyMode: 'easy',
                        timed: false,
                        questionCount: creatorImportSession.questions.length,
                      },
                      questions: creatorImportSession.questions,
                    });
                    if (user?.id) {
                      localStorage.removeItem(creatorPracticeTransferKey(creatorImportSession.accountId));
                    } else {
                      clearGuestCreatorPracticeTransfer();
                    }
                    setCreatorImportSession(null);
                  }}
                  className="flex-1 sm:flex-none px-5 py-2 text-xs font-bold rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Start Practice Now</span>
                </button>
              </div>
            </div>
          )}

          {/* Sub Navigation Bar */}
          <div role="tablist" aria-label="Practice modes" className="flex border-b border-line gap-1 overflow-x-auto pb-1">
            {[
              { id: 'hub', label: 'Practice Hub & Ladders', icon: Target },
              { id: 'contest', label: 'Olympiad Mock Contest', icon: Trophy },
              { id: 'survival', label: 'Survival Mode', icon: Flame },
              { id: 'ict_runner', label: 'ICT Code Runner', icon: Code2 },
              { id: 'recommendations', label: `Recommended (${recommendations.length})`, icon: Sparkles },
              { id: 'weak_topics', label: `Weak Topics (${weakTopics.length})`, icon: ShieldAlert },
              { id: 'history', label: 'Attempt History', icon: History },
              { id: 'bank', label: 'Question Bank Explorer', icon: BookOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap tabular-nums ${
                    isActive
                      ? 'bg-action text-white'
                      : 'text-ink-soft dark:text-ink-muted hover:bg-subtle'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: PRACTICE HUB & QUICK LADDERS */}
          {activeTab === 'hub' && (
            <div className="space-y-6">
              {isLoadingHub ? (
                <ScreenSkeleton label="Loading practice modules and recommendations..." />
              ) : hubError ? (
                <EmptyState
                  variant="error"
                  icon={<AlertCircle className="w-6 h-6" />}
                  title="Practice hub unavailable"
                  description={hubError}
                  action={
                    <Button type="button" variant="primary" size="md" onClick={loadHubData} leftIcon={<RefreshCw className="w-4 h-4" />}>
                      Retry
                    </Button>
                  }
                />
              ) : (
                <>
              <ConfidenceSummary attempts={localAttempts} />

              {/* Guided 4-Step Subtopic Drill Workflow: Subject -> Topic -> Subtopic -> Create Sub-Questions */}
              {curriculumSubjects.length > 0 && (
                <div className="rounded-2xl bg-surface border border-line p-5 sm:p-6 elev-1 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-3">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-caption font-bold uppercase tracking-wider text-brand-text">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Guided Subtopic Generator · 100+ Multi-Model Problems per Topic</span>
                      </div>
                      <h2 className="text-base sm:text-lg font-black text-ink dark:text-white mt-0.5 font-display inline-flex flex-wrap items-center gap-1.5">
                        <span>Select subject</span>
                        <ChevronRight className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                        <span>Topic</span>
                        <ChevronRight className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                        <span>Subtopic</span>
                        <ChevronRight className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                        <span>Generate questions</span>
                      </h2>
                    </div>
                    <select
                      aria-label="Exam track filter"
                      value={drillExamTrack}
                      onChange={(e) => setDrillExamTrack(e.target.value as ExamTrackId)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-line bg-canvas dark:bg-subtle text-xs font-semibold text-ink dark:text-[#E2E0F0] cursor-pointer"
                    >
                      <option value="all">All Exams (Universal)</option>
                      <option value="jee_advanced">JEE Advanced</option>
                      <option value="jee_main">JEE Main</option>
                      <option value="ap_stem">AP Calculus &amp; AP STEM</option>
                      <option value="ict_hackathon">ICT Coding Test</option>
                      <option value="iapt_exams">IPhO · IChO · IBO</option>
                      <option value="nsejs">NSEJS · IJSO</option>
                    </select>
                  </div>

                  {drillError && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-rose-50 dark:bg-[#361116] border border-rose-200 dark:border-[#8F2833] flex flex-wrap items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-200 font-semibold"
                    >
                      <span>{drillError}</span>
                      {lastFailedConfig && (
                        <button
                          type="button"
                          onClick={() => handleLaunchSession(lastFailedConfig, drillNeedsGuestRetry)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-action hover:bg-action-hover text-white font-extrabold text-xs inline-flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>
                            {drillNeedsGuestRetry
                              ? 'Retry & Generate in Guest Mode'
                              : 'Retry'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Step 1: Subject */}
                    <div className="space-y-1.5">
                      <label htmlFor="practice-drill-subject" className="text-caption font-bold uppercase tracking-wider text-ink-soft dark:text-ink-muted">
                        1. Subject
                      </label>
                      <select
                        id="practice-drill-subject"
                        aria-label="Select Subject"
                        value={activeDrillSubject?.id || drillSubjectId}
                        onChange={(e) => setDrillSubjectId(e.target.value as SubjectId)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line bg-canvas dark:bg-subtle text-xs font-bold text-ink dark:text-white cursor-pointer"
                      >
                        {curriculumSubjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.chapters.reduce((acc, c) => acc + c.topics.length, 0)} Topics)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Step 2: Topic */}
                    <div className="space-y-1.5">
                      <label htmlFor="practice-drill-topic" className="text-caption font-bold uppercase tracking-wider text-ink-soft dark:text-ink-muted">
                        2. Topic
                      </label>
                      <select
                        id="practice-drill-topic"
                        aria-label="Select Topic"
                        value={activeDrillTopic?.id || ''}
                        onChange={(e) => setDrillTopicId(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line bg-canvas dark:bg-subtle text-xs font-bold text-ink dark:text-white cursor-pointer"
                      >
                        {availableDrillTopics.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title} (100+ problems)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Step 3: Subtopic */}
                    <div className="space-y-1.5">
                      <label htmlFor="practice-drill-subtopic" className="text-caption font-bold uppercase tracking-wider text-ink-soft dark:text-ink-muted">
                        3. Subtopic
                      </label>
                      <select
                        id="practice-drill-subtopic"
                        aria-label="Select Subtopic"
                        value={activeDrillSubtopic?.id || ''}
                        onChange={(e) => setDrillSubtopicId(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line bg-canvas dark:bg-subtle text-xs font-bold text-ink dark:text-white cursor-pointer"
                      >
                        {availableDrillSubtopics.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.title} ({st.concepts.length} concept{st.concepts.length === 1 ? '' : 's'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Step 4: Concepts preview + Count + Difficulty + Create Sub-Questions CTA */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
                    <div className="space-y-1.5 min-w-0">
                      {activeDrillSubtopic && activeDrillSubtopic.concepts.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-caption font-semibold text-ink-soft dark:text-ink-muted">
                            Concepts covered:
                          </span>
                          {activeDrillSubtopic.concepts.map((c) => (
                            <span
                              key={c.id}
                              className="px-2 py-0.5 rounded-lg bg-canvas dark:bg-[#1C1A2E] text-brand-text dark:text-[#C5BAFF] text-caption font-semibold border border-tint-strong"
                            >
                              {c.title}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label="Question count"
                        value={drillCount}
                        onChange={(e) => setDrillCount(Number(e.target.value))}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-line bg-canvas dark:bg-subtle text-xs font-bold text-ink dark:text-[#E2E0F0] cursor-pointer"
                      >
                        {[5, 10, 15, 20].map((cnt) => (
                          <option key={cnt} value={cnt}>
                            {cnt} Sub-Questions
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Difficulty mode"
                        value={drillDifficulty}
                        onChange={(e) => setDrillDifficulty(e.target.value as any)}
                        className="min-h-[44px] px-3 py-2 rounded-xl border border-line bg-canvas dark:bg-subtle text-xs font-bold text-ink dark:text-[#E2E0F0] cursor-pointer"
                      >
                        <option value="calibrated_ladder">Multi-Model Ladder</option>
                        <option value="easy">Easy Foundation</option>
                        <option value="medium">Standard Exam</option>
                        <option value="hard">Advanced Olympiad</option>
                      </select>

                      <button
                        type="button"
                        disabled={launchingDrill || !activeDrillTopic}
                        onClick={() => {
                          if (!activeDrillSubject || !activeDrillTopic) return;
                          handleLaunchSession({
                            sessionTitle: activeDrillSubtopic
                              ? `${activeDrillTopic.title} · ${activeDrillSubtopic.title}`
                              : activeDrillTopic.title,
                            subjectId: activeDrillSubject.id,
                            examTrack: drillExamTrack !== 'all' ? drillExamTrack : undefined,
                            chapterId: activeDrillTopic.chapterId,
                            topicId: activeDrillTopic.id,
                            subtopicId: activeDrillSubtopic?.id,
                            difficultyMode: drillDifficulty,
                            questionCount: drillCount,
                            timed: false,
                            mode: 'standard',
                          });
                        }}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover border border-action disabled:bg-[#9494A3] text-white text-xs font-extrabold flex items-center gap-2 transition cursor-pointer"
                      >
                        <Zap className="w-4 h-4 fill-current text-brand-text dark:text-white" />
                        <span>{launchingDrill ? 'Creating...' : '4. Create Sub-Questions'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Olympiad, ICT & Survival Mode Dedicated Launch Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('contest')}
                  className="min-h-[44px] p-5 rounded-2xl bg-surface border border-line hover:border-brand text-left elev-1 flex items-center justify-between gap-4 transition-all cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="text-caption font-bold uppercase tracking-wider text-brand-text">
                      Exam Simulator &middot; Sealed Keys
                    </div>
                    <div className="text-base font-black text-ink dark:text-white font-display">
                      Launch Olympiad Mock Contest
                    </div>
                    <p className="text-xs text-ink-soft">
                      30 / 60 / 120 min timed papers with question palette, mark-for-review, and medal standing.
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-tint dark:bg-hover border border-line flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5 text-brand-text" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('survival')}
                  className="min-h-[44px] p-5 rounded-2xl bg-surface border border-line hover:border-rose-500 text-left elev-1 flex items-center justify-between gap-4 transition-all cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="text-caption font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Sudden Death &middot; Escalating Tier
                    </div>
                    <div className="text-base font-black text-ink dark:text-white font-display">
                      Enter Survival Mode
                    </div>
                    <p className="text-xs text-ink-soft">
                      Consecutive escalating questions with 1 life. Streak ends on first mistake and awards bonus XP.
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('ict_runner')}
                  className="min-h-[44px] p-5 rounded-2xl bg-surface border border-line hover:border-[#34B88A] dark:hover:border-[#1E6F54] text-left elev-1 flex items-center justify-between gap-4 transition-all cursor-pointer"
                >
                  <div className="space-y-1">
                    <div className="text-caption font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      ICT Coding Lab &middot; Isolated Sandbox
                    </div>
                    <div className="text-base font-black text-ink dark:text-white font-display">
                      Open ICT Code Runner
                    </div>
                    <p className="text-xs text-ink-soft">
                      Write JavaScript solutions for Kadane DP, Binary Search, Knapsack &amp; Dijkstra offline.
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] flex items-center justify-center shrink-0">
                    <Code2 className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
                  </div>
                </button>
              </div>

              {/* Subject 5-Question Ladder Starters */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-ink dark:text-white uppercase tracking-wider">
                    Launch Calibrated 5-Question Ladders by Subject
                  </h3>
                  <span className="text-xs text-ink-muted">Easy to medium to hard progression</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
                  {[
                    { id: 'math', name: 'Mathematics', desc: 'Calculus, Linear Algebra, Series' },
                    { id: 'cs', name: 'CS & AI', desc: 'Algorithms, Gradient Descent, PyTorch' },
                    { id: 'physics', name: 'Physics', desc: 'Mechanics, Energy, Electromagnetism' },
                    { id: 'chemistry', name: 'Chemistry', desc: 'Organic Mechanisms, Thermodynamics' },
                    { id: 'biology', name: 'Biology', desc: 'Genetics, Transcription, Respiration' },
                    { id: 'english', name: 'English', desc: 'Rhetoric, Syntactic Parallelism, Tropes' },
                    { id: 'data_science', name: 'Data Science', desc: 'Inference, Lasso/Ridge, ROC-AUC' },
                  ].map((subj) => (
                    <button
                      key={subj.id}
                      onClick={() => handleStartQuickSubject(subj.id as SubjectId)}
                      className="p-4 rounded-2xl bg-surface border border-line text-left hover:border-brand elev-1 flex flex-col justify-between space-y-3 transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-bold text-ink dark:text-white mb-1">
                          {subj.name}
                        </div>
                        <div className="text-caption text-ink-soft line-clamp-2">
                          {subj.desc}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-line text-caption text-brand-text font-bold">
                        <span>Start 5-Q Ladder</span>
                        <Zap className="w-3.5 h-3.5 fill-current text-amber-500" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recommended Practice Section */}
              {recommendations.length > 0 && (
                <RecommendedPracticeView
                  recommendations={recommendations}
                  onLaunchRecommendation={handleLaunchRecommendation}
                />
              )}

              {/* Weak Topics Quick Widget */}
              {weakTopics.length > 0 && (
                <div className="p-5 rounded-2xl bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 font-bold text-xs tabular-nums">
                      <ShieldAlert className="w-4 h-4" />
                      <span>{weakTopics.length} Knowledge Decay Anomalies Detected</span>
                    </div>
                    <button
                      onClick={() => setActiveTab('weak_topics')}
                      className="text-xs text-rose-700 dark:text-rose-300 font-bold hover:underline cursor-pointer"
                    >
                      View Weak Topics &gt;
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {weakTopics.slice(0, 2).map((w) => (
                      <div
                        key={w.topicId}
                        className="p-3 rounded-xl bg-surface border border-[#E86D72] dark:border-[#8F2833] flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-ink dark:text-white">{w.topicTitle}</div>
                          <div className="text-caption text-rose-600 dark:text-rose-400 font-bold tabular-nums">Accuracy: {w.accuracyRate}%</div>
                        </div>
                        <button
                          onClick={() => handleStartWeakTopicDrill(w.topicId, w.subjectId, w.topicTitle)}
                          className="min-h-[44px] px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold cursor-pointer"
                        >
                          Remediate
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          )}

          {/* TAB: OLYMPIAD MOCK CONTEST */}
          {activeTab === 'contest' && <OlympiadContestView />}

          {/* TAB: SURVIVAL MODE */}
          {activeTab === 'survival' && <SurvivalModeView onExit={() => setActiveTab('hub')} />}

          {/* TAB: ICT CODE RUNNER */}
          {activeTab === 'ict_runner' && <ICTCodeRunnerLab />}

          {/* TAB 2: RECOMMENDATIONS */}
          {activeTab === 'recommendations' && (
            <RecommendedPracticeView
              recommendations={recommendations}
              onLaunchRecommendation={handleLaunchRecommendation}
            />
          )}

          {/* TAB 3: WEAK TOPICS */}
          {activeTab === 'weak_topics' && (
            <WeakTopicsView
              weakTopics={weakTopics}
              onStartTargetedDrill={handleStartWeakTopicDrill}
            />
          )}

          {/* TAB 4: ATTEMPT HISTORY */}
          {activeTab === 'history' && <PracticeHistoryView />}

          {/* TAB 5: QUESTION BANK EXPLORER */}
          {activeTab === 'bank' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface p-4 rounded-2xl border border-line">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-ink-soft dark:text-ink-muted" aria-hidden="true" />
                  <select
                    aria-label="Filter question bank by subject"
                    value={bankSubjectFilter}
                    onChange={(e) => setBankSubjectFilter(e.target.value)}
                    className="text-xs font-bold bg-subtle dark:bg-canvas border border-line rounded-xl px-2.5 py-1.5 text-ink dark:text-white cursor-pointer"
                  >
                    <option value="all">All Subjects</option>
                    <option value="math">Mathematics</option>
                    <option value="cs">Computer Science & AI</option>
                    <option value="physics">Physics</option>
                    <option value="chemistry">Chemistry</option>
                    <option value="biology">Biology</option>
                    <option value="english">English</option>
                    <option value="data_science">Data Science</option>
                  </select>
                </div>

                <div className="relative flex-1 max-w-sm sm:ml-auto">
                  <Search className="w-4 h-4 text-ink-soft dark:text-ink-muted absolute left-3 top-1/2 transform -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Search question bank"
                    placeholder="Search question bank..."
                    value={bankSearchQuery}
                    onChange={(e) => setBankSearchQuery(e.target.value)}
                    className="w-full text-xs pl-9 pr-3 py-1.5 bg-subtle dark:bg-canvas border border-line rounded-xl text-ink dark:text-white placeholder-[#5F5A88] focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {isLoadingBank ? (
                  <ScreenSkeleton label="Loading question bank..." />
                ) : bankError ? (
                  <EmptyState
                    variant="error"
                    icon={<AlertCircle className="w-6 h-6" />}
                    title="Could not load question bank"
                    description={bankError}
                    action={
                      <Button type="button" variant="primary" size="md" onClick={loadBank} leftIcon={<RefreshCw className="w-4 h-4" />}>
                        Retry
                      </Button>
                    }
                  />
                ) : bankQuestions.length > 0 ? (
                  bankQuestions.map((q) => (
                    <div
                      key={q.id}
                      className="bg-surface border border-line rounded-2xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="primary" size="sm">
                            {q.subjectId.toUpperCase()}
                          </Badge>
                          <span className="text-xs font-semibold text-ink dark:text-white">
                            {q.topicId}
                          </span>
                          <Badge variant="outline" size="sm">
                            {q.difficulty.replace('_', ' ')}
                          </Badge>
                        </div>

                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setActivePracticeSession({
                              config: {
                                sessionTitle: `Problem: ${q.topicId}`,
                                subjectId: q.subjectId,
                                questionCount: 1,
                                timed: false,
                              },
                              questions: [q],
                            });
                          }}
                          leftIcon={<Zap className="w-3.5 h-3.5 fill-current text-[#FFB84D]" />}
                          className="min-h-[44px]"
                        >
                          Solve Problem
                        </Button>
                      </div>

                      <div className="text-sm text-ink leading-relaxed">
                        <FormattedMathText text={q.questionText} />
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    icon={<Search className="w-6 h-6" />}
                    title="No matching questions"
                    description="Try clearing the search query or switching to All Subjects."
                    actionLabel="Reset filters"
                    onAction={() => {
                      setBankSubjectFilter('all');
                      setBankSearchQuery('');
                    }}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Practice Configuration Modal */}
      <PracticeConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        onStart={handleLaunchSession}
        initialSubjectId={modalSubject}
        initialTopicId={modalTopic}
        initialSubtopicId={modalSubtopic}
        initialConceptId={modalConcept}
        initialTitle={modalTitle}
        dailyQuotaRemaining={dailyQuotaRemaining}
      />
    </div>
  );
};
