import React, { useState, useEffect, useRef } from 'react';
import { QuestionBankItem, PracticeSessionConfig } from '../../types/curriculum';
import { calculateLevelFromXp } from '../../types/auth';
import { AuthClient } from '../../services/authClient';
import { LearningClient } from '../../services/learningClient';
import { useAuth } from '../../context/AuthContext';
import { sounds } from '../../utils/sound';
import { recordDailyActivity } from '../../utils/streakManager';
import { OfflineStorageManager } from '../../utils/offlineStorage';
import { syncLocalXpOnly } from '../../utils/xpManager';
import { gradeQuestionAnswer } from '../../utils/gradeAnswer';
import { practiceStorageKey } from '../../utils/localPractice';
import { readStoredArray } from '../../utils/storageSafety';
import { buildApiHeaders } from '../../utils/csrf';
import { GamificationClient } from '../../services/gamificationClient';
import { emitRewardToast } from '../common/LevelUpModal';
import {
  canConsumeGuestQuota,
  consumeGuestQuota,
  getGuestQuotaRemaining,
  GUEST_LIMITS,
} from '../../utils/guestMode';
import confetti from 'canvas-confetti';
import { FormattedMathText } from '../common/FormattedMathText';
import {
  formatCurriculumTopicTitle,
  formatPrimaryAcceptedAnswer,
} from '../../utils/curriculumTitles';
import {
  Clock,
  Sparkles,
  Award,
  Flame,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  RotateCcw,
  BookOpen,
  Send,
  Bot,
  Zap,
  Pause,
  Play,
  BookmarkPlus,
  ArrowUp,
  ArrowDown,
  GripVertical,
} from 'lucide-react';

interface PracticeArenaProps {
  questions: QuestionBankItem[];
  config: PracticeSessionConfig;
  onFinishSession: (results: {
    totalQuestions: number;
    correctCount: number;
    totalXpEarned: number;
    timeSpentSeconds: number;
    questionReviews: Array<{
      question: QuestionBankItem;
      userAnswer: any;
      isCorrect: boolean;
      xpAwarded?: number;
      timeSpent: number;
      hintsUsed: number;
    }>;
  }) => void;
  onExit: () => void;
}

export const PracticeArena: React.FC<PracticeArenaProps> = ({
  questions,
  config,
  onFinishSession,
  onExit,
}) => {
  const { updateGamificationState } = useAuth();
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, any>>({});
  const [confidence, setConfidence] = useState<Record<string, 'unsure' | 'somewhat' | 'confident'>>({});
  const [numericalInput, setNumericalInput] = useState<string>('');
  const [multiSelectAnswers, setMultiSelectAnswers] = useState<string[]>([]);
  const [fillBlanks, setFillBlanks] = useState<string[]>([]);
  const [matchSelections, setMatchSelections] = useState<Record<string, string>>({});
  const [dragOrder, setDragOrder] = useState<string[]>([]);
  const [dragSrcIdx, setDragSrcIdx] = useState<number | null>(null);
  
  const [isSubmitted, setIsSubmitted] = useState<Record<string, boolean>>({});
  const [submissionFeedback, setSubmissionFeedback] = useState<Record<string, any>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [hintsRevealed, setHintsRevealed] = useState<Record<string, number>>({});
  const [aiHints, setAiHints] = useState<Record<string, string[]>>({});
  const [isLoadingAiHint, setIsLoadingAiHint] = useState<boolean>(false);
  
  const [timeSpentPerQuestion, setTimeSpentPerQuestion] = useState<Record<string, number>>({});
  const [totalTimerSeconds, setTotalTimerSeconds] = useState<number>(0);
  const [isTimerPaused, setIsTimerPaused] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [totalXpAwarded, setTotalXpAwarded] = useState<number>(0);
  const [hasAutoFinishedTimed, setHasAutoFinishedTimed] = useState<boolean>(false);

  const isTimedMode = Boolean(config.timed);
  const effectiveTimeLimitSeconds = isTimedMode
    ? Math.max(30, config.timeLimitSeconds || questions.length * 90)
    : undefined;
  const remainingSeconds = effectiveTimeLimitSeconds !== undefined
    ? Math.max(0, effectiveTimeLimitSeconds - totalTimerSeconds)
    : undefined;

  const currentQuestion = questions[currentIndex];
  const questionId = currentQuestion?.id || `q-${currentIndex}`;

  // Wall-clock timer: elapsed time is derived from Date.now() segment
  // anchors (folded on question change / pause), synced on a 250ms ticker
  // AND on visibilitychange/focus. Background-tab setInterval throttling
  // can therefore no longer freeze the timed-exam clock or per-question times.
  const accumulatedMsRef = useRef(0);
  const segmentStartRef = useRef<number | null>(Date.now());
  const perQuestionAccumMsRef = useRef<Record<string, number>>({});
  const activeTimingQuestionRef = useRef(questionId);

  const foldTimerSegment = (now: number) => {
    const segmentStart = segmentStartRef.current;
    if (segmentStart === null) return;
    const segmentMs = Math.max(0, now - segmentStart);
    accumulatedMsRef.current += segmentMs;
    const activeQ = activeTimingQuestionRef.current;
    perQuestionAccumMsRef.current[activeQ] =
      (perQuestionAccumMsRef.current[activeQ] || 0) + segmentMs;
    segmentStartRef.current = now;
  };

  const syncTimerFromWallClock = () => {
    const now = Date.now();
    const segmentStart = segmentStartRef.current;
    const segmentMs = segmentStart === null ? 0 : Math.max(0, now - segmentStart);
    const totalSeconds = Math.floor((accumulatedMsRef.current + segmentMs) / 1000);
    setTotalTimerSeconds((prev) => (prev === totalSeconds ? prev : totalSeconds));
    const activeQ = activeTimingQuestionRef.current;
    const activeSeconds = Math.floor(
      ((perQuestionAccumMsRef.current[activeQ] || 0) + segmentMs) / 1000
    );
    setTimeSpentPerQuestion((prev) => {
      if (prev[activeQ] === activeSeconds && Object.keys(prev).length === Object.keys(perQuestionAccumMsRef.current).length) {
        return prev;
      }
      const next: Record<string, number> = {};
      for (const [qid, ms] of Object.entries(perQuestionAccumMsRef.current)) {
        next[qid] = Math.floor(ms / 1000);
      }
      next[activeQ] = activeSeconds;
      return next;
    });
  };

  // Fold the finished segment into the outgoing question's bucket on switch.
  useEffect(() => {
    if (activeTimingQuestionRef.current !== questionId) {
      foldTimerSegment(Date.now());
      activeTimingQuestionRef.current = questionId;
      if (!isTimerPaused && segmentStartRef.current === null) {
        segmentStartRef.current = Date.now();
      }
    }
    syncTimerFromWallClock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId]);

  // Pause folds the segment; resume starts a fresh wall-clock segment.
  useEffect(() => {
    if (isTimerPaused) {
      foldTimerSegment(Date.now());
      segmentStartRef.current = null;
    } else {
      segmentStartRef.current = Date.now();
      syncTimerFromWallClock();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTimerPaused]);

  useEffect(() => {
    if (isTimerPaused) return;
    const sync = () => syncTimerFromWallClock();
    const interval = setInterval(sync, 250);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', sync);
    sync();
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTimerPaused]);

  // Sync state when moving between questions
  useEffect(() => {
    if (!currentQuestion) return;
    if (currentQuestion.questionType === 'numerical') {
      setNumericalInput(selectedAnswers[currentQuestion.id]?.toString() || '');
    } else if (currentQuestion.questionType === 'multiple_choice') {
      setMultiSelectAnswers(
        Array.isArray(selectedAnswers[currentQuestion.id])
          ? selectedAnswers[currentQuestion.id]
          : []
      );
    } else if (currentQuestion.questionType === 'fill_in_blank') {
      const blankCount = Math.max(
        1,
        currentQuestion.blanks?.length ||
          (Array.isArray(currentQuestion.correctAnswer) ? currentQuestion.correctAnswer.length : 1)
      );
      const existing = selectedAnswers[currentQuestion.id];
      if (Array.isArray(existing)) {
        setFillBlanks(Array.from({ length: blankCount }, (_, i) => existing[i] || ''));
      } else if (typeof existing === 'string') {
        setFillBlanks([existing]);
      } else {
        setFillBlanks(Array(blankCount).fill(''));
      }
    } else if (currentQuestion.questionType === 'match_following') {
      const existing = selectedAnswers[currentQuestion.id];
      const nextMap: Record<string, string> = {};
      if (Array.isArray(existing)) {
        for (const pair of existing) {
          const [l, r] = String(pair).split('=>');
          if (l && r) nextMap[l.trim()] = r.trim();
        }
      }
      setMatchSelections(nextMap);
    } else if (currentQuestion.questionType === 'drag_drop') {
      const existing = selectedAnswers[currentQuestion.id];
      if (Array.isArray(existing) && existing.length > 0) {
        setDragOrder(existing);
      } else {
        const items = [...(currentQuestion.dragItems || [])];
        if (items.length > 1) {
          // Deterministic rotated order so initial state isn't already solved
          items.push(items.shift()!);
        }
        setDragOrder(items);
        if (items.length > 0) {
          setSelectedAnswers((prev) => ({ ...prev, [currentQuestion.id]: items }));
        }
      }
    }
  }, [currentIndex, currentQuestion]);

  if (!currentQuestion) {
    return (
      <div className="p-8 text-center bg-surface rounded-2xl border border-line">
        <p className="text-ink-soft dark:text-ink-muted">No questions available in this session.</p>
        <button onClick={onExit} className="mt-4 px-4 py-2 bg-action hover:bg-action-hover text-white rounded-xl text-xs font-semibold cursor-pointer">
          Return
        </button>
      </div>
    );
  }

  const handleSelectOption = (option: string) => {
    if (isSubmitted[questionId]) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleToggleMultiOption = (option: string) => {
    if (isSubmitted[questionId]) return;
    let next: string[];
    if (multiSelectAnswers.includes(option)) {
      next = multiSelectAnswers.filter((x) => x !== option);
    } else {
      next = [...multiSelectAnswers, option];
    }
    setMultiSelectAnswers(next);
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: next }));
  };

  const handleNumericalChange = (val: string) => {
    if (isSubmitted[questionId]) return;
    setNumericalInput(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setSelectedAnswers((prev) => ({ ...prev, [questionId]: '' }));
      return;
    }
    const parsed = Number(trimmed);
    const isExactNumber = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed);
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: isExactNumber && Number.isFinite(parsed) ? parsed : trimmed,
    }));
  };

  const handleBlankChange = (blankIndex: number, value: string) => {
    if (isSubmitted[questionId]) return;
    const next = [...fillBlanks];
    next[blankIndex] = value;
    setFillBlanks(next);
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: next.length === 1 ? next[0] : next,
    }));
  };

  const handleMatchSelect = (leftItem: string, rightItem: string) => {
    if (isSubmitted[questionId]) return;
    const nextMap = { ...matchSelections };
    if (rightItem) nextMap[leftItem] = rightItem;
    else delete nextMap[leftItem];
    setMatchSelections(nextMap);
    const encoded = (currentQuestion.matchPairs || [])
      .map((p) => (nextMap[p.left] ? `${p.left}=>${nextMap[p.left]}` : ''))
      .filter(Boolean);
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: encoded }));
  };

  const moveDragItem = (fromIdx: number, toIdx: number) => {
    if (isSubmitted[questionId] || toIdx < 0 || toIdx >= dragOrder.length || fromIdx === toIdx) return;
    const next = [...dragOrder];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDragOrder(next);
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: next }));
  };

  const revealNextHint = () => {
    const current = hintsRevealed[questionId] || 0;
    if (currentQuestion.hints && current < currentQuestion.hints.length) {
      setHintsRevealed((prev) => ({ ...prev, [questionId]: current + 1 }));
    }
  };

  const requestAiSocraticHint = async () => {
    setIsLoadingAiHint(true);
    try {
      const hint = await LearningClient.requestSocraticHint(
        currentQuestion.questionText,
        currentQuestion.topicId,
        hintsRevealed[questionId] || 0
      );
      setAiHints((prev) => ({
        ...prev,
        [questionId]: [...(prev[questionId] || []), hint],
      }));
    } finally {
      setIsLoadingAiHint(false);
    }
  };

  const persistLocalAttemptAndMastery = (
    accountId: string,
    q: QuestionBankItem,
    rawAnswer: any,
    isCorrect: boolean,
    timeSpent: number,
    hintsCount: number,
    xpAwarded: number,
    verification: 'bank' | 'unverified' | 'provisional'
  ) => {
    try {
      const savedAttempts = readStoredArray<any>(practiceStorageKey(accountId, 'attempts'));
      const nextAttempts = [
        {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          questionId: q.id,
          conceptId: q.conceptId || q.topicId,
          subjectId: q.subjectId,
          topicId: q.topicId,
          questionText: q.questionText,
          userAnswer: Array.isArray(rawAnswer) ? rawAnswer.join(', ') : String(rawAnswer),
          selectedAnswer: Array.isArray(rawAnswer) ? rawAnswer.join(', ') : String(rawAnswer),
          correctAnswer: Array.isArray(q.correctAnswer)
            ? q.correctAnswer.join(', ')
            : String(q.correctAnswer),
          correctAnswerText: Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : String(q.correctAnswer),
          explanation: q.explanation,
          isCorrect,
          xpAwarded,
          verification,
          ...(confidence[q.id] ? { confidence: confidence[q.id] } : {}),
          timeSpentSeconds: timeSpent,
          solvingTimeSeconds: timeSpent,
          hintsRevealed: hintsCount,
          hintsRevealedCount: hintsCount,
          timestamp: new Date().toISOString(),
          submittedAt: new Date().toISOString(),
        },
        ...savedAttempts,
      ].slice(0, 200);
      localStorage.setItem(practiceStorageKey(accountId, 'attempts'), JSON.stringify(nextAttempts));

      const savedMasteries = readStoredArray<any>(practiceStorageKey(accountId, 'masteries'));
      const cid = q.conceptId || q.topicId || `${q.subjectId}-concept`;
      const existingIdx = savedMasteries.findIndex((m: any) => m.conceptId === cid);
      if (existingIdx >= 0) {
        const cur = savedMasteries[existingIdx];
        const attemptsCount = (cur.attemptsCount || 0) + 1;
        const correctCount = (cur.correctCount || 0) + (isCorrect ? 1 : 0);
        const accuracy = Math.round((correctCount / attemptsCount) * 100);
        savedMasteries[existingIdx] = {
          ...cur,
          attemptsCount,
          correctCount,
          accuracy,
          masteryScore: Math.max(0, Math.min(100, Math.round(accuracy * 0.7 + 30))),
          retentionStrength: isCorrect
            ? Math.min(100, (cur.retentionStrength || 70) + 8)
            : Math.max(30, (cur.retentionStrength || 70) - 10),
          isWeakArea: accuracy < 65,
          lastPracticedAt: new Date().toISOString(),
        };
      } else {
        savedMasteries.push({
          conceptId: cid,
          conceptTitle: q.topicId || cid,
          subjectId: q.subjectId,
          attemptsCount: 1,
          correctCount: isCorrect ? 1 : 0,
          accuracy: isCorrect ? 100 : 0,
          masteryScore: isCorrect ? 85 : 35,
          retentionStrength: isCorrect ? 90 : 50,
          difficultyResilience: isCorrect ? 80 : 40,
          recencyFactor: 100,
          isWeakArea: !isCorrect,
          lastPracticedAt: new Date().toISOString(),
        });
      }
      localStorage.setItem(practiceStorageKey(accountId, 'masteries'), JSON.stringify(savedMasteries));
      window.dispatchEvent(new CustomEvent('learnco_attempts_updated', { detail: { accountId } }));
    } catch (_) {}
  };

  const handleSubmitAttempt = async () => {
    const rawAnswer = selectedAnswers[questionId];
    if (rawAnswer === undefined || rawAnswer === '' || (Array.isArray(rawAnswer) && rawAnswer.length === 0)) {
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      // Provisional feedback uses the same grading rules as the server bank.
      const isCorrect = gradeQuestionAnswer(currentQuestion, rawAnswer);

      const effectiveUserId = AuthClient.getCurrentUser()?.id || 'guest';
      const sessionId = AuthClient.getSessionId();
      const attemptId = `att-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
      const timeSpent = timeSpentPerQuestion[questionId] || 15;
      const hintsCount = hintsRevealed[questionId] || 0;

      if (!sessionId) {
        if (!canConsumeGuestQuota('practiceQuestions', 1)) {
          setSubmitError(
            `Guest practice limit reached (${GUEST_LIMITS.practiceQuestions}/${GUEST_LIMITS.practiceQuestions} questions used). Sign in to unlock 25/day + saved XP.`
          );
          return;
        }
        consumeGuestQuota('practiceQuestions', 1);
        const rem = getGuestQuotaRemaining().practiceRemaining;
        setIsSubmitted((prev) => ({ ...prev, [questionId]: true }));
        setSubmissionFeedback((prev) => ({
          ...prev,
          [questionId]: {
            isCorrect,
            xpEarned: 0,
            verification: 'guest',
            dailyQuotaRemaining: rem,
            isGuestPreview: true,
          },
        }));
        if (isCorrect) {
          sounds.playSuccess();
        } else {
          sounds.playFailure();
        }
        return;
      }

      try {
        const submitRes = await fetch('/api/practice/submit-attempt', {
          method: 'POST',
          credentials: 'include',
          headers: buildApiHeaders(),
          body: JSON.stringify({
            attemptId,
            questionId: currentQuestion.id,
            selectedAnswer: rawAnswer,
            isCorrect,
            timeSpentSeconds: timeSpent,
            conceptId: currentQuestion.conceptId,
            topicId: currentQuestion.topicId,
            subjectId: currentQuestion.subjectId,
            hintsUsedCount: hintsCount,
          }),
        });

        const data = await submitRes.json().catch(() => ({}));
        // Do not apply a delayed result to a newly signed-in account.
        if (AuthClient.getSessionId() !== sessionId || AuthClient.getCurrentUser()?.id !== effectiveUserId) {
          setSubmitError('Your session changed while this attempt was being submitted. Check your practice history.');
          return;
        }

        if (!submitRes.ok) {
          // Do not fake success on client/auth/quota errors (400, 401, 403, 429)
          if (submitRes.status < 500) {
            setSubmitError(data.error || `Submission rejected (${submitRes.status}).`);
            return;
          }
          throw new Error(data.error || `Server error (${submitRes.status})`);
        }

        // A proxy or malformed success is not proof that this attempt was saved.
        // Queue the same stable ID for an idempotent retry rather than inventing XP.
        if (data.success !== true || data.attempt?.id !== attemptId ||
            typeof data.isCorrect !== 'boolean' ||
            (data.verification !== 'bank' && data.verification !== 'unverified') ||
            typeof data.xpEarned !== 'number' || !Number.isFinite(data.xpEarned) || data.xpEarned < 0 ||
            typeof data.newTotalXp !== 'number' || !Number.isFinite(data.newTotalXp) || data.newTotalXp < 0) {
          throw new Error('Invalid server acknowledgement');
        }
        const serverCorrect = data.isCorrect as boolean;
        const xpEarned = data.xpEarned as number;

        const updatedStreak = recordDailyActivity(effectiveUserId, {
          questionsSolved: 1,
          xpEarned,
          minutesStudied: Math.ceil(timeSpent / 60),
        });

        persistLocalAttemptAndMastery(effectiveUserId, currentQuestion, rawAnswer, serverCorrect, timeSpent, hintsCount, xpEarned, data.verification === 'bank' ? 'bank' : 'unverified');

        const displayXp = typeof data.newTotalXp === 'number'
          ? syncLocalXpOnly(data.newTotalXp, effectiveUserId)
          : undefined;
        updateGamificationState({
          ...(displayXp !== undefined ? { xp: displayXp, level: calculateLevelFromXp(displayXp).level } : {}),
          ...(typeof data.dailyQuestionsSolvedToday === 'number'
            ? { dailyQuestionsSolvedToday: data.dailyQuestionsSolvedToday }
            : {}),
          currentStreak: data.currentStreak || updatedStreak.currentStreak,
        });

        try {
          window.dispatchEvent(new Event('learnco_streak_updated'));
        } catch (_) {}

        setIsSubmitted((prev) => ({ ...prev, [questionId]: true }));
        setSubmissionFeedback((prev) => ({
          ...prev,
          [questionId]: {
            isCorrect: serverCorrect,
            xpEarned,
            verification: data.verification,
            dailyQuotaRemaining: data.dailyQuotaRemaining,
            newStreak: data.currentStreak || updatedStreak.currentStreak,
          },
        }));

        if (serverCorrect) {
          sounds.playSuccess();
          setTotalXpAwarded((prev) => prev + xpEarned);
          confetti({
            particleCount: 40,
            spread: 60,
            origin: { y: 0.7 },
          });
        } else {
          sounds.playFailure();
        }
      } catch (_networkErr) {
        // Offline / unreachable server fallback: queue attempt for later sync
        if (effectiveUserId === 'guest' || AuthClient.getSessionId() !== sessionId || AuthClient.getCurrentUser()?.id !== effectiveUserId) {
          setSubmitError('Your session changed before this attempt could be saved. Please sign in and try again.');
          return;
        }
        try {
          OfflineStorageManager.saveOfflineAttempt({
            id: attemptId,
            userId: effectiveUserId,
            conceptId: currentQuestion.conceptId,
            hintsUsedCount: hintsCount,
            questionId: currentQuestion.id,
            subjectId: currentQuestion.subjectId,
            topic: currentQuestion.topicId,
            userAnswer: rawAnswer,
            isCorrect,
            timeSpentSeconds: timeSpent,
          });
        } catch {
          setSubmitError('Could not save this attempt on your device. Please try again.');
          return;
        }

        // Offline correctness is provisional; XP is awarded only on server sync.
        const fallbackXp = 0;
        const updatedStreak = recordDailyActivity(effectiveUserId, {
          questionsSolved: 1,
          xpEarned: fallbackXp,
          minutesStudied: Math.ceil(timeSpent / 60),
        });

        persistLocalAttemptAndMastery(effectiveUserId, currentQuestion, rawAnswer, isCorrect, timeSpent, hintsCount, fallbackXp, 'provisional');

        try {
          window.dispatchEvent(new Event('learnco_streak_updated'));
        } catch (_) {}

        setIsSubmitted((prev) => ({ ...prev, [questionId]: true }));
        setSubmissionFeedback((prev) => ({
          ...prev,
          [questionId]: {
            isCorrect,
            xpEarned: fallbackXp,
            dailyQuotaRemaining: null,
            newStreak: updatedStreak.currentStreak,
            queuedOffline: true,
          },
        }));

        if (isCorrect) {
          sounds.playSuccess();
          setTotalXpAwarded((prev) => prev + fallbackXp);
          confetti({
            particleCount: 30,
            spread: 50,
            origin: { y: 0.7 },
          });
        } else {
          sounds.playFailure();
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const finalizeSessionResults = () => {
    const questionReviews = questions.map((q) => ({
      question: q,
      userAnswer: selectedAnswers[q.id],
      isCorrect: submissionFeedback[q.id]?.isCorrect || false,
      xpAwarded: submissionFeedback[q.id]?.xpEarned ?? 0,
      timeSpent: timeSpentPerQuestion[q.id] || 0,
      hintsUsed: hintsRevealed[q.id] || 0,
    }));

    const correctCount = questionReviews.filter((r) => r.isCorrect).length;

    if (correctCount === questions.length && questions.length > 0) {
      sounds.playLevelUp();
      confetti({
        particleCount: 100,
        spread: 90,
        origin: { y: 0.5 },
      });
    } else if (correctCount > 0) {
      sounds.playSuccess();
    }

    if (config.mode === 'boss_battle' && config.chapterId && AuthClient.hasSession()) {
      const subs = questions.map((q) => ({
        questionId: q.id,
        selectedAnswer: selectedAnswers[q.id],
      }));
      GamificationClient.completeChapterBoss(config.chapterId, subs)
        .then((res) => {
          if (res.defeated) {
            emitRewardToast({
              title: 'Chapter Boss Defeated!',
              xpAmount: res.xpAwarded,
              subtitle: `${res.correct}/${res.total} correct (${res.accuracy}%). Next tier unlocked!`,
            });
          } else {
            emitRewardToast({
              title: 'Chapter Boss Attempt Logged',
              subtitle: `Scored ${res.accuracy}% — reach 70% to claim the Boss Victory bonus.`,
            });
          }
        })
        .catch(() => {});
    }

    onFinishSession({
      totalQuestions: questions.length,
      correctCount,
      totalXpEarned: totalXpAwarded,
      timeSpentSeconds: totalTimerSeconds,
      questionReviews,
    });
  };

  // Auto-finish timed drill when countdown reaches 0:00
  useEffect(() => {
    if (!isTimedMode || remainingSeconds === undefined || hasAutoFinishedTimed) return;
    if (remainingSeconds <= 0) {
      setHasAutoFinishedTimed(true);
      finalizeSessionResults();
    }
  }, [isTimedMode, remainingSeconds, hasAutoFinishedTimed]);

  const handleNextOrFinish = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      finalizeSessionResults();
    }
  };

  const isCurrentSubmitted = isSubmitted[questionId] || false;
  const currentFeedback = submissionFeedback[questionId];
  const rawSel = selectedAnswers[questionId];
  const userHasSelected =
    rawSel !== undefined &&
    rawSel !== '' &&
    (!Array.isArray(rawSel) ||
      (currentQuestion.questionType === 'match_following'
        ? rawSel.length === (currentQuestion.matchPairs?.length || 0) && rawSel.length > 0
        : currentQuestion.questionType === 'fill_in_blank'
        ? rawSel.every((v) => String(v || '').trim().length > 0)
        : rawSel.length > 0));

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Practice Arena Bar */}
      <div className="bg-surface border border-line rounded-2xl p-4 elev-1 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="px-3 py-1.5 rounded-xl bg-tint dark:bg-hover border border-line text-brand-text font-bold font-mono text-xs tabular-nums">
            Question {currentIndex + 1} of {questions.length}
          </div>
          <span className="px-2.5 py-1 rounded-lg text-caption font-bold uppercase tracking-wider bg-subtle text-ink-soft dark:text-[#C8C6DC] border border-line">
            {currentQuestion.subjectId}
          </span>
          <span className="px-2.5 py-1 rounded-lg text-caption font-bold bg-subtle text-ink-soft dark:text-[#C8C6DC] border border-line capitalize">
            {currentQuestion.difficulty.replace('_', ' ')}
          </span>
        </div>

        {/* Live Timer & Controls */}
        <div className="flex items-center gap-3 text-xs font-mono">
          <div
            className={`flex items-center gap-1.5 font-bold border px-3 py-1.5 rounded-xl tabular-nums ${
              isTimedMode && remainingSeconds !== undefined && remainingSeconds <= 30
                ? 'bg-[#FFE0E2] dark:bg-[#361116] border-rose-500 text-rose-700 dark:text-rose-300 animate-pulse'
                : 'text-ink dark:text-[#E2E0F0] bg-subtle border-line'
            }`}
            title={isTimedMode ? 'Timed Exam Countdown' : 'Elapsed Session Time'}
          >
            <Clock className="w-3.5 h-3.5 text-brand-text" />
            <span>
              {isTimedMode && remainingSeconds !== undefined
                ? `${formatTime(remainingSeconds)} left`
                : formatTime(totalTimerSeconds)}
            </span>
          </div>

          <button
            type="button"
            aria-pressed={isTimerPaused}
            onClick={() => setIsTimerPaused(!isTimerPaused)}
            aria-label={isTimerPaused ? 'Resume Timer' : 'Pause Timer'}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center border border-transparent hover:border-line text-ink-soft dark:text-ink-muted hover:text-ink dark:hover:text-white rounded-xl hover:bg-subtle cursor-pointer"
            title={isTimerPaused ? 'Resume Timer' : 'Pause Timer'}
          >
            {isTimerPaused ? <Play className="w-4 h-4 text-emerald-500" /> : <Pause className="w-4 h-4" />}
          </button>

          <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold tabular-nums">
            <Zap className="w-4 h-4 fill-current" />
            <span>+{totalXpAwarded} XP</span>
          </div>

          <button
            onClick={onExit}
            className="min-h-[40px] px-2.5 text-xs text-ink-soft dark:text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 font-sans font-bold transition-colors cursor-pointer"
          >
            Exit Arena
          </button>
        </div>
      </div>

      {/* Progress Dots */}
      <div className="flex items-center gap-2 px-1" role="group" aria-label="Question progress">
        {questions.map((q, idx) => {
          const isDone = isSubmitted[q.id];
          const isCorr = submissionFeedback[q.id]?.isCorrect;
          const isCur = idx === currentIndex;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              aria-label={`Question ${idx + 1}${isDone ? (isCorr ? ', answered correctly' : ', answered incorrectly') : ', not answered'}`}
              aria-current={isCur ? 'step' : undefined}
              className={`h-2.5 min-h-[24px] rounded-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                isCur ? 'w-8 bg-action' : 'w-full'
              } ${
                isDone
                  ? isCorr
                    ? 'bg-emerald-500'
                    : 'bg-rose-500'
                  : isCur
                  ? ''
                  : 'bg-tint dark:bg-hover'
              }`}
            />
          );
        })}
      </div>

      {/* Main Question Card */}
      <div className="bg-surface border border-line rounded-2xl p-6 sm:p-8 elev-1 space-y-6">
        {/* Question Type & Topic Info */}
        <div className="flex items-center justify-between text-xs text-ink-soft dark:text-ink-muted border-b border-line pb-3">
          <span className="font-bold text-ink dark:text-[#E2E0F0]">
            {formatCurriculumTopicTitle(currentQuestion.topicId)}
          </span>
          <span className="capitalize font-mono text-caption font-bold px-2.5 py-0.5 rounded-lg bg-subtle border border-line">
            {currentQuestion.questionType.replace('_', ' ')}
          </span>
        </div>

        {/* Question Statement */}
        <div className="text-base sm:text-lg font-medium text-ink dark:text-white leading-relaxed font-serif">
          <FormattedMathText text={currentQuestion.questionText} />
        </div>

        {/* Optional Code Snippet */}
        {currentQuestion.codeSnippet && (
          <div className="p-4 rounded-xl bg-canvas border border-line text-zinc-200 font-mono text-xs overflow-x-auto leading-relaxed">
            <div className="text-caption text-zinc-500 uppercase mb-1 font-sans">
              {currentQuestion.codeSnippet.language}
            </div>
            <pre>{currentQuestion.codeSnippet.code}</pre>
          </div>
        )}

        {/* ========================================================================= */}
        {/* INTERACTIVE INPUT / OPTIONS SECTION                                       */}
        {/* ========================================================================= */}

        {/* 1. Single Choice & Assertion Reason */}
        {(currentQuestion.questionType === 'single_choice' ||
          currentQuestion.questionType === 'assertion_reason' ||
          (currentQuestion.questionType === 'code_output' && currentQuestion.options)) && (
          <div className="space-y-3">
            {currentQuestion.options?.map((opt, oIdx) => {
              const letter = String.fromCharCode(65 + oIdx);
              const isSelected = selectedAnswers[questionId] === opt;
              const isCorrectOpt = isCurrentSubmitted && (
                opt.toString().trim() === currentQuestion.correctAnswer.toString().trim()
              );
              const isWrongOpt = isCurrentSubmitted && isSelected && !isCorrectOpt;

              return (
                <button
                  key={oIdx}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectOption(opt)}
                  disabled={isCurrentSubmitted}
                  className={`w-full min-h-[48px] text-left p-4 rounded-xl border text-sm font-medium transition-all flex items-center justify-between cursor-pointer ${
                    isCorrectOpt
                      ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-emerald-500 text-emerald-950 dark:text-emerald-200 font-semibold'
                      : isWrongOpt
                      ? 'bg-[#FFE0E2] dark:bg-[#361116] border-rose-500 text-rose-950 dark:text-rose-200'
                      : isSelected
                      ? 'bg-tint dark:bg-hover border-brand text-ink'
                      : 'bg-surface border-line text-ink hover:border-brand'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                        isSelected
                          ? 'bg-action text-white'
                          : 'bg-canvas dark:bg-surface text-ink-soft dark:text-ink-muted'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="flex-1">
                      <FormattedMathText text={opt} inline />
                    </span>
                  </div>

                  {isCorrectOpt && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                  {isWrongOpt && <XCircle className="w-5 h-5 text-rose-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {/* 2. Multiple Choice (Multi-Correct) */}
        {currentQuestion.questionType === 'multiple_choice' && (
          <div className="space-y-3">
            <div className="text-xs text-brand-text font-semibold">
              • Multiple Correct Options: Select all valid statements
            </div>
            {currentQuestion.options?.map((opt, oIdx) => {
              const letter = String.fromCharCode(65 + oIdx);
              const isSelected = multiSelectAnswers.includes(opt);
              const correctArray = Array.isArray(currentQuestion.correctAnswer)
                ? currentQuestion.correctAnswer
                : [currentQuestion.correctAnswer];
              const isCorrectOpt = isCurrentSubmitted && correctArray.includes(opt);
              const isWrongSelected = isCurrentSubmitted && isSelected && !isCorrectOpt;

              return (
                <button
                  key={oIdx}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleToggleMultiOption(opt)}
                  disabled={isCurrentSubmitted}
                  className={`w-full min-h-[48px] text-left p-4 rounded-xl border text-sm font-medium transition-all flex items-center justify-between cursor-pointer ${
                    isCorrectOpt
                      ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-emerald-500 text-emerald-950 dark:text-emerald-200 font-semibold'
                      : isWrongSelected
                      ? 'bg-[#FFE0E2] dark:bg-[#361116] border-rose-500 text-rose-950 dark:text-rose-200'
                      : isSelected
                      ? 'bg-tint dark:bg-hover border-brand text-ink'
                      : 'bg-surface border-line text-ink hover:border-brand'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                        isSelected
                          ? 'bg-action text-white'
                          : 'bg-canvas dark:bg-surface text-ink-soft dark:text-ink-muted'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="flex-1">
                      <FormattedMathText text={opt} inline />
                    </span>
                  </div>
                  {isCorrectOpt && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                  {isWrongSelected && <XCircle className="w-5 h-5 text-rose-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {/* 3. Numerical Value Input */}
        {currentQuestion.questionType === 'numerical' && (
          <div className="p-5 rounded-xl bg-subtle border border-line space-y-3">
            <label htmlFor={`numerical-${questionId}`} className="text-xs font-semibold text-ink dark:text-[#D4D2E8] block">
              Enter Exact Numerical Value (or within tolerance):
            </label>
            <div className="flex items-center gap-3 max-w-xs">
              <input
                id={`numerical-${questionId}`}
                type="text"
                inputMode="decimal"
                placeholder="e.g. 6 or 1.92"
                disabled={isCurrentSubmitted}
                value={numericalInput}
                onChange={(e) => handleNumericalChange(e.target.value)}
                className="w-full min-h-[44px] text-base font-mono font-bold px-4 py-2.5 rounded-xl bg-surface border border-line text-ink dark:text-white focus:outline-none focus:ring-2 focus:ring-brand"
              />
              {currentQuestion.numericalUnit && (
                <span className="text-xs font-mono text-ink-soft dark:text-ink-muted">{currentQuestion.numericalUnit}</span>
              )}
            </div>
            {isCurrentSubmitted && (
              <div className="text-xs text-ink-soft dark:text-ink-muted font-mono">
                Authoritative Correct Value: <span className="text-emerald-600 dark:text-emerald-400 font-bold">{currentQuestion.correctAnswer}</span>
              </div>
            )}
          </div>
        )}

        {/* 4. Conceptual True/False */}
        {currentQuestion.questionType === 'true_false' && (
          <div className="grid grid-cols-2 gap-4">
            {['True', 'False'].map((tf) => {
              const isSelected = selectedAnswers[questionId] === tf;
              const isCorrectOpt = isCurrentSubmitted && currentQuestion.correctAnswer.toString().toLowerCase() === tf.toLowerCase();
              const isWrongSelected = isCurrentSubmitted && isSelected && !isCorrectOpt;

              return (
                <button
                  key={tf}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectOption(tf)}
                  disabled={isCurrentSubmitted}
                  className={`p-5 rounded-xl border text-center font-bold text-base transition-all cursor-pointer ${
                    isCorrectOpt
                      ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-emerald-500 text-emerald-950 dark:text-emerald-200'
                      : isWrongSelected
                      ? 'bg-[#FFE0E2] dark:bg-[#361116] border-rose-500 text-rose-950 dark:text-rose-200'
                      : isSelected
                      ? 'bg-tint dark:bg-hover border-brand text-ink'
                      : 'bg-surface border-line text-ink hover:border-brand'
                  }`}
                >
                  {tf}
                </button>
              );
            })}
          </div>
        )}

        {/* 5. Fill in the Blanks */}
        {currentQuestion.questionType === 'fill_in_blank' && (
          <div className="p-5 rounded-xl bg-subtle border border-line space-y-3">
            <label className="text-xs font-semibold text-ink dark:text-[#D4D2E8] block">
              Fill in the blank{fillBlanks.length > 1 ? 's' : ''} cleanly:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fillBlanks.map((val, bIdx) => (
                <div key={bIdx} className="space-y-1">
                  {fillBlanks.length > 1 && (
                    <span className="text-caption font-bold text-ink-soft dark:text-ink-muted">
                      Blank {bIdx + 1}
                    </span>
                  )}
                  <input
                    type="text"
                    disabled={isCurrentSubmitted}
                    value={val}
                    onChange={(e) => handleBlankChange(bIdx, e.target.value)}
                    placeholder={`Enter answer${fillBlanks.length > 1 ? ` for blank ${bIdx + 1}` : ''}...`}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-surface border border-line text-sm font-medium text-ink dark:text-white focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
              ))}
            </div>
            {isCurrentSubmitted && (
              <div className="text-xs text-ink-soft dark:text-ink-muted">
                Accepted Answer:{' '}
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                  {formatPrimaryAcceptedAnswer(currentQuestion.correctAnswer)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* 6. Match the Following */}
        {currentQuestion.questionType === 'match_following' && currentQuestion.matchPairs && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-brand-text">
              Match each left-column item with its corresponding right-column pair:
            </div>
            <div className="space-y-2.5">
              {currentQuestion.matchPairs.map((pair, pIdx) => {
                const rightOptions = [...currentQuestion.matchPairs!.map((mp) => mp.right)].sort();
                return (
                  <div
                    key={pIdx}
                    className="p-3.5 rounded-xl bg-subtle border border-line grid grid-cols-1 sm:grid-cols-2 gap-3 items-center"
                  >
                    <div className="text-sm font-bold text-ink dark:text-white">
                      <FormattedMathText text={pair.left} inline />
                    </div>
                    <select
                      aria-label={`Match for ${pair.left}`}
                      disabled={isCurrentSubmitted}
                      value={matchSelections[pair.left] || ''}
                      onChange={(e) => handleMatchSelect(pair.left, e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line bg-surface text-xs font-semibold text-ink dark:text-white"
                    >
                      <option value="">Select match...</option>
                      {rightOptions.map((ro, rIdx) => (
                        <option key={rIdx} value={ro}>
                          {ro}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 7. Drag and Drop Sequence Ordering (with mobile-accessible Up/Down buttons) */}
        {currentQuestion.questionType === 'drag_drop' && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-brand-text">
              Drag items or use Move Up / Down buttons to place steps in the correct sequence (top to bottom):
            </div>
            <div className="space-y-2">
              {dragOrder.map((item, dIdx) => (
                <div
                  key={`${item}-${dIdx}`}
                  draggable={!isCurrentSubmitted}
                  onDragStart={() => setDragSrcIdx(dIdx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragSrcIdx !== null) {
                      moveDragItem(dragSrcIdx, dIdx);
                      setDragSrcIdx(null);
                    }
                  }}
                  className="p-3.5 rounded-xl bg-surface border border-line flex items-center justify-between gap-3 cursor-grab"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <GripVertical className="w-4 h-4 text-ink-muted shrink-0" />
                    <span className="w-6 h-6 rounded-lg bg-canvas dark:bg-surface text-xs font-mono font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {dIdx + 1}
                    </span>
                    <span className="text-sm font-medium text-ink dark:text-white">
                      <FormattedMathText text={item} inline />
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isCurrentSubmitted || dIdx === 0}
                      onClick={() => moveDragItem(dIdx, dIdx - 1)}
                      aria-label={`Move ${item} up`}
                      className="min-h-[38px] min-w-[38px] rounded-lg border border-line flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isCurrentSubmitted || dIdx === dragOrder.length - 1}
                      onClick={() => moveDragItem(dIdx, dIdx + 1)}
                      aria-label={`Move ${item} down`}
                      className="min-h-[38px] min-w-[38px] rounded-lg border border-line flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* HINTS ACCORDION & SOCRATIC COPILOT                                        */}
        {/* ========================================================================= */}
        <div className="pt-2 border-t border-line space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {currentQuestion.hints && currentQuestion.hints.length > 0 && (
                <button
                  onClick={revealNextHint}
                  disabled={isCurrentSubmitted || (hintsRevealed[questionId] || 0) >= currentQuestion.hints.length}
                  className="min-h-[40px] px-3 py-1.5 bg-subtle hover:bg-tint dark:hover:bg-hover disabled:bg-subtle dark:disabled:bg-surface disabled:text-[#9A94BC] dark:disabled:text-[#555566] disabled:border-[#DDD6FE] dark:disabled:border-[#22222B] disabled:cursor-not-allowed text-ink dark:text-[#D4D2E8] border border-line rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-brand-text" />
                  <span>
                    Reveal Progressive Hint ({hintsRevealed[questionId] || 0}/{currentQuestion.hints.length})
                  </span>
                </button>
              )}

              <button
                onClick={requestAiSocraticHint}
                disabled={isLoadingAiHint || isCurrentSubmitted}
                className="min-h-[40px] px-3 py-1.5 bg-tint hover:bg-[#DFD8FE] dark:bg-hover dark:hover:bg-[#272732] disabled:bg-subtle dark:disabled:bg-surface disabled:text-[#9A94BC] dark:disabled:text-[#555566] disabled:border-[#DDD6FE] dark:disabled:border-[#22222B] disabled:cursor-not-allowed text-brand-text border border-tint-strong dark:border-line rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>{isLoadingAiHint ? 'Generating Hint...' : 'Socratic AI Guidance'}</span>
              </button>
            </div>

            <div className="text-caption text-ink-soft dark:text-ink-muted">
              No XP penalty for using hints in practice mode
            </div>
          </div>

          {/* Rendered Hints */}
          {hintsRevealed[questionId] > 0 && currentQuestion.hints && (
            <div className="space-y-2 pt-2">
              {currentQuestion.hints.slice(0, hintsRevealed[questionId]).map((hintText, hIdx) => (
                <div
                  key={hIdx}
                  className="p-3 rounded-lg bg-amber-50 dark:bg-[#2F2107] border border-amber-200 dark:border-[#996B15] text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2"
                >
                  <span className="font-bold text-amber-600 dark:text-amber-400 shrink-0">Hint {hIdx + 1}:</span>
                  <div className="flex-1">
                    <FormattedMathText text={hintText} inline />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Rendered AI Socratic Hints */}
          {aiHints[questionId] && aiHints[questionId].length > 0 && (
            <div className="space-y-2 pt-1">
              {aiHints[questionId].map((aiH, aiIdx) => (
                <div
                  key={aiIdx}
                  className="p-3 rounded-lg bg-canvas dark:bg-[#1C1A2E] border border-tint-strong text-xs text-ink dark:text-[#E2DEFF] flex items-start gap-2"
                >
                  <Bot className="w-4 h-4 text-brand-text shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <span className="font-bold block mb-0.5">Socratic Tutor Observation:</span>
                    <FormattedMathText text={aiH} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <fieldset disabled={isCurrentSubmitted || isSubmitting} className="rounded-xl border border-line bg-subtle p-4 space-y-2 disabled:bg-subtle dark:disabled:bg-surface">
          <legend className="px-1 text-sm font-semibold text-ink dark:text-white">How confident are you? (optional)</legend>
          <p className="text-xs text-ink-soft dark:text-ink-muted">Choose before submitting. Stored only on this device, not sent to the server. It does not affect your score.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink dark:text-[#D4D2E8]">
            {([
              ['none', 'Prefer not to say'], ['unsure', 'Unsure'], ['somewhat', 'Somewhat sure'], ['confident', 'Confident'],
            ] as const).map(([value, label]) => (
              <label key={value} className="inline-flex items-center gap-2 cursor-pointer">
                <input type="radio" name={`confidence-${questionId}`} value={value} checked={(confidence[questionId] || 'none') === value}
                  onChange={() => setConfidence(prev => {
                    const next = { ...prev };
                    if (value === 'none') delete next[questionId]; else next[questionId] = value;
                    return next;
                  })} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        {/* ========================================================================= */}
        {/* POST-SUBMISSION STEP-BY-STEP SOLUTION REVEAL                              */}
        {/* ========================================================================= */}
        {isCurrentSubmitted && (
          <div
            role="status"
            aria-live="polite"
            className={`p-5 rounded-xl border space-y-4 animate-in fade-in duration-200 ${
              currentFeedback?.isCorrect
                ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-emerald-300 dark:border-emerald-800'
                : 'bg-[#FFE0E2] dark:bg-[#361116] border-rose-300 dark:border-rose-800'
            }`}
          >
            {currentFeedback?.isGuestPreview && (
              <p role="status" className="text-xs font-semibold text-brand-text dark:text-[#C5BAFF]">
                Guest Mode self-check (nothing saved) · Sign in to save XP &amp; streaks.
              </p>
            )}
            {currentFeedback?.verification === 'unverified' && (
              <p role="status" className="text-xs text-amber-900 dark:text-amber-200">
                This question is not in the server question bank. Its answer is self-checked and earns no server XP.
              </p>
            )}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {currentFeedback?.isCorrect ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    <span className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
                      {currentFeedback?.isGuestPreview
                        ? 'Correct! (Guest Preview — 0 XP saved)'
                        : currentFeedback?.queuedOffline
                        ? 'Correct (provisional) — queued for server verification'
                        : `Correct! +${currentFeedback?.xpEarned ?? 0} XP Awarded`}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-rose-500" />
                    <span className="font-bold text-sm text-rose-900 dark:text-rose-200">
                      {currentFeedback?.isGuestPreview
                        ? 'Incorrect (Guest Preview — nothing saved)'
                        : currentFeedback?.queuedOffline
                        ? 'Incorrect (provisional) — queued for server verification'
                        : 'Incorrect (logged to practice history)'}
                    </span>
                  </>
                )}
              </div>

              {currentFeedback?.newStreak > 1 && (
                <div className="flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <Flame className="w-4 h-4 fill-current" />
                  <span>{currentFeedback.newStreak}-Day Streak Active</span>
                </div>
              )}
            </div>

            {/* Explanation & Step-by-Step Breakdown */}
            <div className="space-y-2 pt-2 border-t border-line text-xs text-ink dark:text-[#D4D2E8]">
              <div className="font-semibold text-ink dark:text-white">Explanation:</div>
              <div className="leading-relaxed">
                <FormattedMathText text={currentQuestion.explanation} />
              </div>

              {currentQuestion.stepByStepSolution && currentQuestion.stepByStepSolution.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <div className="font-semibold text-ink dark:text-white">Step-by-Step Invariant Derivation:</div>
                  {currentQuestion.stepByStepSolution.map((st, sIdx) => (
                    <div key={sIdx} className="flex items-start gap-2">
                      <span className="font-mono text-brand-text font-bold shrink-0">{sIdx + 1}.</span>
                      <div className="flex-1">
                        <FormattedMathText text={st} inline />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Submission Error Banner */}
        {submitError && (
          <div role="alert" aria-live="assertive" className="p-3 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] text-xs font-semibold text-rose-800 dark:text-rose-200">
            {submitError}
          </div>
        )}

        {/* Action Controls */}
        <div className="pt-4 flex items-center justify-between border-t border-line">
          <button
            type="button"
            onClick={() => {
              setSubmitError(null);
              setCurrentIndex(Math.max(0, currentIndex - 1));
            }}
            disabled={currentIndex === 0}
            className="min-h-[44px] px-4 py-2 bg-subtle border border-line disabled:bg-subtle dark:disabled:bg-surface disabled:text-[#9A94BC] dark:disabled:text-[#555566] disabled:border-[#DDD6FE] dark:disabled:border-[#22222B] disabled:cursor-not-allowed text-ink dark:text-[#D4D2E8] rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            Previous
          </button>

          {!isCurrentSubmitted ? (
            <button
              type="button"
              onClick={handleSubmitAttempt}
              aria-busy={isSubmitting || undefined}
              disabled={!userHasSelected || isSubmitting}
              className="min-h-[44px] px-6 py-2.5 bg-action hover:bg-action-hover border border-action text-white dark:hover:bg-action-hover dark:border-action dark:text-white elev-1 disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:shadow-none disabled:cursor-not-allowed rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Checking with Server...' : 'Submit Answer'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="min-h-[44px] px-6 py-2.5 bg-action hover:bg-action-hover border border-action text-white dark:hover:bg-action-hover dark:border-action dark:text-white elev-1 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
            >
              <span>{currentIndex < questions.length - 1 ? 'Next Question' : 'View Session Results'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
