import React, { useState } from 'react';
import { Award, CheckCircle2, Flame, Heart, Play, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';
import type { QuestionBankItem, SubjectId } from '../../types/curriculum';
import { GamificationClient } from '../../services/gamificationClient';
import { LearningClient } from '../../services/learningClient';
import { gradeQuestionAnswer } from '../../utils/gradeAnswer';
import { useAuth } from '../../context/AuthContext';
import { FormattedMathText } from '../common/FormattedMathText';
import { emitRewardToast } from '../common/LevelUpModal';

interface SurvivalModeViewProps {
  onExit?: () => void;
}

export const SurvivalModeView: React.FC<SurvivalModeViewProps> = ({ onExit }) => {
  const { isAuthenticated, refreshUserData } = useAuth();
  const [subjectId, setSubjectId] = useState<string>('all');
  const [phase, setPhase] = useState<'intro' | 'playing' | 'gameover'>('intro');
  const [runId, setRunId] = useState<string>('');
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [index, setIndex] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [xpAwarded, setXpAwarded] = useState<number>(0);
  const [submissions, setSubmissions] = useState<Array<{ questionId: string; selectedAnswer: any }>>([]);
  const [answer, setAnswer] = useState<any>('');
  const [lastFeedback, setLastFeedback] = useState<{ correct: boolean; explanation: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startSurvivalRun = async () => {
    setLoading(true);
    setError(null);
    setIndex(0);
    setStreak(0);
    setXpAwarded(0);
    setSubmissions([]);
    setAnswer('');
    setLastFeedback(null);

    try {
      if (isAuthenticated) {
        const res = await GamificationClient.startSurvival(subjectId === 'all' ? undefined : subjectId);
        setRunId(res.runId);
        setQuestions(res.questions);
      } else {
        const res = await LearningClient.startPracticeSession(
          {
            subjectId: subjectId === 'all' ? undefined : (subjectId as SubjectId),
            questionCount: 10,
            timed: false,
            difficultyMode: 'calibrated_ladder',
            mode: 'survival',
          },
          { allowGuestFallback: true }
        );
        setRunId(`guest-surv-${Date.now()}`);
        setQuestions(res.questions);
      }
      setPhase('playing');
    } catch (err: any) {
      setError(err?.message || 'Unable to launch Survival Mode right now.');
    } finally {
      setLoading(false);
    }
  };

  const finalizeRun = async (finalSubs: Array<{ questionId: string; selectedAnswer: any }>, localStreak: number) => {
    if (!isAuthenticated || !runId.startsWith('surv-')) {
      setBestStreak((prev) => Math.max(prev, localStreak));
      setPhase('gameover');
      return;
    }

    try {
      const res = await GamificationClient.completeSurvival(runId, finalSubs);
      setStreak(res.verifiedStreak);
      setBestStreak(res.bestStreak);
      setXpAwarded(res.xpAwarded);
      if (res.xpAwarded > 0) {
        emitRewardToast({
          title: res.isNewBest ? 'New Survival Record!' : 'Survival Run Complete',
          xpAmount: res.xpAwarded,
          subtitle: `${res.verifiedStreak} consecutive answers verified.`,
        });
      }
      await refreshUserData();
    } catch (err: any) {
      setError(err?.message || 'Could not verify survival run.');
    } finally {
      setPhase('gameover');
    }
  };

  const handleSubmitCurrent = async () => {
    const q = questions[index];
    if (!q || answer === '' || answer === undefined) return;
    const nextSubs = [...submissions, { questionId: q.id, selectedAnswer: answer }];
    setSubmissions(nextSubs);

    const isCorrect = gradeQuestionAnswer(q, answer);
    setLastFeedback({ correct: isCorrect, explanation: q.explanation });

    if (!isCorrect) {
      await finalizeRun(nextSubs, streak);
      return;
    }

    const nextStreak = streak + 1;
    setStreak(nextStreak);

    if (index + 1 >= questions.length) {
      await finalizeRun(nextSubs, nextStreak);
    } else {
      setTimeout(() => {
        setIndex((i) => i + 1);
        setAnswer('');
        setLastFeedback(null);
      }, 650);
    }
  };

  const currentQuestion = questions[index];

  if (phase === 'intro') {
    return (
      <div className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-6 sm:p-8 space-y-6 elev-1">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <Flame className="w-4 h-4" />
              <span>Sudden-Death Gauntlet · 1 Life</span>
            </div>
            <h2 className="text-2xl font-black font-display text-[var(--color-text-primary)]">
              Survival Mode
            </h2>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Answer consecutive escalating questions from Easy foundation to Olympiad tier. One wrong answer ends the round immediately and awards verified survival bonus XP.
            </p>
          </div>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold cursor-pointer"
            >
              Back to Hub
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <select
            aria-label="Survival Subject"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-sm font-bold text-[var(--color-text-primary)]"
          >
            <option value="all">All STEM Subjects (Mixed Escalation)</option>
            <option value="math">Mathematics</option>
            <option value="cs">Computer Science & AI</option>
            <option value="physics">Physics</option>
            <option value="chemistry">Chemistry</option>
            <option value="biology">Biology</option>
            <option value="data_science">Data Science</option>
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={startSurvivalRun}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{loading ? 'Preparing Gauntlet...' : 'Enter Survival Gauntlet'}</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>
    );
  }

  if (phase === 'gameover') {
    const wonAll = streak === questions.length && questions.length > 0;
    return (
      <div className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-6 sm:p-8 space-y-6 elev-1">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              {wonAll ? <Award className="w-4 h-4 text-emerald-500" /> : <ShieldAlert className="w-4 h-4" />}
              <span>{wonAll ? 'Gauntlet Cleared' : 'Round Ended'}</span>
            </div>
            <h2 className="text-2xl font-black font-display text-[var(--color-text-primary)] tabular-nums">
              Final Survival Streak: {streak}
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
              Personal Best Streak: {Math.max(bestStreak, streak)} · Verified Bonus: +{xpAwarded} XP
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={startSurvivalRun}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-xs font-bold cursor-pointer"
              >
                Exit
              </button>
            )}
          </div>
        </div>

        {lastFeedback && !lastFeedback.correct && currentQuestion && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2 text-xs">
            <div className="font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <XCircle className="w-4 h-4" />
              <span>Missed Question: {currentQuestion.topicId}</span>
            </div>
            <div className="text-[var(--color-text-primary)]">
              <FormattedMathText text={currentQuestion.questionText} inline />
            </div>
            <div className="text-emerald-700 dark:text-emerald-300 font-semibold">
              Correct Answer: {Array.isArray(currentQuestion.correctAnswer) ? currentQuestion.correctAnswer.join(', ') : String(currentQuestion.correctAnswer)}
            </div>
            <p className="text-[var(--color-text-secondary)]">{lastFeedback.explanation}</p>
          </div>
        )}
      </div>
    );
  }

  if (!currentQuestion) return null;

  return (
    <div className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 sm:p-7 space-y-6 elev-1">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-4 text-xs font-bold tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
            <Heart className="w-4 h-4 fill-current" /> 1 Life Remaining
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <Flame className="w-4 h-4 fill-current" /> Streak: {streak}
          </span>
        </div>
        <span className="text-xs font-mono text-[var(--color-text-muted)] tabular-nums">
          Round {index + 1} / {questions.length} · {currentQuestion.difficulty.replace('_', ' ')}
        </span>
      </div>

      <div className="text-base sm:text-lg font-medium text-[var(--color-text-primary)] leading-relaxed font-serif">
        <FormattedMathText text={currentQuestion.questionText} />
      </div>

      {currentQuestion.questionType === 'numerical' || currentQuestion.questionType === 'fill_in_blank' ? (
        <input
          type="text"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type your exact answer..."
          className="w-full max-w-sm min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] font-mono text-sm"
        />
      ) : (
        <div className="space-y-2.5">
          {(currentQuestion.options && currentQuestion.options.length > 0 ? currentQuestion.options : ['True', 'False']).map((opt, oIdx) => {
            const picked = answer === opt;
            return (
              <button
                key={oIdx}
                type="button"
                onClick={() => setAnswer(opt)}
                className={`w-full min-h-[48px] p-3.5 rounded-xl border text-left text-sm flex items-center gap-3 cursor-pointer ${
                  picked
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-text-primary)] font-bold'
                    : 'border-[var(--color-border)] bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)]'
                }`}
              >
                <span className="w-6 h-6 rounded-lg border border-[var(--color-border)] flex items-center justify-center text-xs font-bold shrink-0">
                  {String.fromCharCode(65 + oIdx)}
                </span>
                <span><FormattedMathText text={opt} inline /></span>
              </button>
            );
          })}
        </div>
      )}

      {lastFeedback?.correct && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>Correct! Advancing to next tier...</span>
        </div>
      )}

      <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
        <button
          type="button"
          onClick={handleSubmitCurrent}
          disabled={answer === '' || answer === undefined || !!lastFeedback}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
        >
          Lock In Answer
        </button>
      </div>
    </div>
  );
};
