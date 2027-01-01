import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ListChecks, Loader2, RotateCcw, XCircle } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type { AdaptiveQuizQuestion } from '../../types/studyStudio';

interface AdaptiveQuizPanelProps {
  initialTitle?: string;
  initialText?: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
}

type ConfidenceLevel = 'low' | 'medium' | 'high';

interface QuizAnswerRecord {
  questionId: string;
  selectedIndex: number;
  correct: boolean;
  confidence: ConfidenceLevel;
}

const CONFIDENCE_OPTIONS: Array<{ id: ConfidenceLevel; label: string; desc: string }> = [
  { id: 'low', label: 'Guessing', desc: 'Unsure — review again' },
  { id: 'medium', label: 'Somewhat sure', desc: 'Partially recalled' },
  { id: 'high', label: 'Confident', desc: 'Solid recall' },
];

export const AdaptiveQuizPanel: React.FC<AdaptiveQuizPanelProps> = ({
  initialTitle,
  initialText,
  isAuthenticated,
  onRequireAuth,
}) => {
  const { language, t } = useLanguage();

  const [sourceText, setSourceText] = useState(initialText || '');
  const [questionCount, setQuestionCount] = useState(6);
  const [questions, setQuestions] = useState<AdaptiveQuizQuestion[]>([]);
  const [queue, setQueue] = useState<AdaptiveQuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<ConfidenceLevel>('medium');
  const [revealed, setRevealed] = useState(false);
  const [records, setRecords] = useState<QuizAnswerRecord[]>([]);
  const [requeuedIds, setRequeuedIds] = useState<Set<string>>(new Set());
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialText) setSourceText(initialText);
  }, [initialText]);

  const currentQ = queue[currentIdx] || null;
  const isFinished = queue.length > 0 && currentIdx >= queue.length;

  const stats = useMemo(() => {
    const total = records.length;
    const correct = records.filter((r) => r.correct).length;
    const confidentCorrect = records.filter((r) => r.correct && r.confidence === 'high').length;
    const confidentWrong = records.filter((r) => !r.correct && r.confidence === 'high').length;
    const luckyGuess = records.filter((r) => r.correct && r.confidence === 'low').length;
    const highTotal = records.filter((r) => r.confidence === 'high').length;
    const calibration = highTotal > 0 ? Math.round((confidentCorrect / highTotal) * 100) : null;
    return {
      total,
      correct,
      accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
      confidentWrong,
      luckyGuess,
      calibration,
    };
  }, [records]);

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    const trimmed = sourceText.trim();
    if (trimmed.length < 30) {
      setError('Add at least 30 characters of notes or select a populated Study Set.');
      return;
    }
    setError(null);
    setIsGenerating(true);
    try {
      const res = await StudyStudioClient.generateAdaptiveQuiz({
        content: trimmed,
        count: questionCount,
        language: language.name,
      });
      setQuestions(res.questions);
      setQueue(res.questions);
      setCurrentIdx(0);
      setSelectedOption(null);
      setConfidence('medium');
      setRevealed(false);
      setRecords([]);
      setRequeuedIds(new Set());
    } catch (err: any) {
      setError(err?.message || 'Could not generate adaptive quiz.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCheckAnswer = () => {
    if (!currentQ || selectedOption === null || revealed) return;
    const correct = selectedOption === currentQ.correctIndex;
    setRecords((prev) => [
      ...prev,
      {
        questionId: currentQ.id,
        selectedIndex: selectedOption,
        correct,
        confidence,
      },
    ]);
    // Re-queue missed items or lucky guesses once so the learner builds true mastery.
    if ((!correct || confidence === 'low') && !requeuedIds.has(currentQ.id)) {
      setRequeuedIds((prev) => new Set(prev).add(currentQ.id));
      setQueue((prev) => [...prev, { ...currentQ }]);
    }
    setRevealed(true);
  };

  const handleNext = () => {
    setSelectedOption(null);
    setConfidence('medium');
    setRevealed(false);
    setCurrentIdx((i) => i + 1);
  };

  const handleRestart = () => {
    setQueue(questions);
    setCurrentIdx(0);
    setSelectedOption(null);
    setConfidence('medium');
    setRevealed(false);
    setRecords([]);
    setRequeuedIds(new Set());
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Setup */}
      <section className="lg:col-span-4 rounded-2xl bg-surface border border-line p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-ink">{t('studio.tab.quiz', 'Adaptive Quiz')}</h2>
            <p className="text-xs text-ink-soft mt-1">
              Rate your confidence on every answer. Missed or guessed items automatically return later in the session.
            </p>
          </div>
          <ListChecks className="w-5 h-5 text-brand-text shrink-0 mt-0.5" />
        </div>

        <div>
          <label htmlFor="adaptive-quiz-source" className="block text-xs font-medium text-ink-soft mb-1.5">
            {initialTitle ? `Source (${initialTitle})` : 'Study Material'}
          </label>
          <textarea
            id="adaptive-quiz-source"
            rows={7}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste notes, definitions, or select a Study Set..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand resize-y"
          />
          <div className="mt-1 text-xs text-ink-muted tabular-nums">
            {sourceText.trim().length} characters
          </div>
        </div>

        <div>
          <label htmlFor="adaptive-quiz-count" className="block text-xs font-medium text-ink-soft mb-1">
            Questions
          </label>
          <select
            id="adaptive-quiz-count"
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-line bg-subtle text-xs text-ink tabular-nums"
          >
            {[4, 6, 8, 10, 12].map((n) => (
              <option key={n} value={n}>
                {n} questions
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full min-h-[42px] px-4 py-2.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Building Adaptive Quiz...
            </>
          ) : (
            `${t('common.generate', 'Generate')} Quiz (${language.nativeName})`
          )}
        </button>
      </section>

      {/* Right: Interactive Adaptive Runner */}
      <section className="lg:col-span-8">
        {queue.length === 0 ? (
          <div className="rounded-2xl bg-surface border border-line p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-tint text-brand-text flex items-center justify-center mx-auto">
              <ListChecks className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-ink">Ready for confidence-calibrated recall</h3>
            <p className="text-sm text-ink-soft max-w-md mx-auto">
              Generate an adaptive quiz from your Study Set or pasted notes. High-confidence mistakes and lucky guesses are re-queued so you finish with true mastery.
            </p>
          </div>
        ) : isFinished ? (
          <div className="rounded-2xl bg-surface border border-line p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <div>
                <div className="text-xs text-ink-muted tabular-nums">
                  {stats.total} total responses · {requeuedIds.size} re-queued for mastery
                </div>
                <h3 className="text-xl font-semibold text-ink mt-1">Adaptive Session Complete</h3>
              </div>
              <div className="text-end">
                <div className="text-4xl font-semibold font-mono text-ink tabular-nums">
                  {stats.accuracy}%
                </div>
                <div className="text-xs text-ink-muted">Overall accuracy</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-subtle border border-line p-4">
                <div className="text-xs text-ink-muted">Confidence Calibration</div>
                <div className="text-2xl font-semibold font-mono text-ink tabular-nums mt-1">
                  {stats.calibration !== null ? `${stats.calibration}%` : '—'}
                </div>
                <div className="text-xs text-ink-soft mt-1">Accuracy when marked Confident</div>
              </div>
              <div className="rounded-xl bg-subtle border border-line p-4">
                <div className="text-xs text-ink-muted">Blind Spots</div>
                <div className="text-2xl font-semibold font-mono text-rose-600 dark:text-rose-400 tabular-nums mt-1">
                  {stats.confidentWrong}
                </div>
                <div className="text-xs text-ink-soft mt-1">High-confidence misses</div>
              </div>
              <div className="rounded-xl bg-subtle border border-line p-4">
                <div className="text-xs text-ink-muted">Lucky Guesses</div>
                <div className="text-2xl font-semibold font-mono text-amber-600 dark:text-amber-400 tabular-nums mt-1">
                  {stats.luckyGuess}
                </div>
                <div className="text-xs text-ink-soft mt-1">Correct while guessing</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRestart}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('common.restart', 'Restart')} Session
              </button>
            </div>
          </div>
        ) : (
          currentQ && (
            <div className="rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5">
              {/* Progress & metadata */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
                  <span>
                    Question {currentIdx + 1} of {queue.length} · {currentQ.topic}
                    {currentIdx >= questions.length ? ' · Review pass' : ''}
                  </span>
                  <span>
                    {stats.correct} / {stats.total} correct
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-progress-track overflow-hidden">
                  <div
                    className="h-full bg-action transition-all duration-300"
                    style={{ width: `${((currentIdx + (revealed ? 1 : 0)) / queue.length) * 100}%` }}
                  />
                </div>
              </div>

              <h3 className="text-lg font-semibold text-ink leading-snug">{currentQ.question}</h3>

              {/* Answer options */}
              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isPicked = selectedOption === idx;
                  const isRight = idx === currentQ.correctIndex;
                  let cls = 'bg-subtle hover:bg-hover border-line text-ink';
                  if (revealed) {
                    if (isRight) cls = 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 text-ink';
                    else if (isPicked) cls = 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-ink';
                    else cls = 'bg-subtle/60 border-line text-ink-muted';
                  } else if (isPicked) {
                    cls = 'bg-tint border-brand text-ink ring-2 ring-brand/30';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={revealed}
                      onClick={() => setSelectedOption(idx)}
                      className={`w-full px-4 py-3 rounded-xl border text-start text-sm flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      <span>
                        <span className="font-mono text-xs text-ink-muted me-2">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        {opt}
                      </span>
                      {revealed && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                      {revealed && isPicked && !isRight && <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Confidence Selector */}
              {!revealed && (
                <div className="space-y-2 pt-2 border-t border-line">
                  <span className="block text-xs font-medium text-ink-soft">
                    How confident are you?
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {CONFIDENCE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setConfidence(opt.id)}
                        className={`p-2.5 rounded-lg border text-start transition-colors cursor-pointer ${
                          confidence === opt.id
                            ? 'bg-tint border-brand text-ink'
                            : 'bg-subtle border-line text-ink-soft hover:text-ink'
                        }`}
                      >
                        <div className="text-xs font-semibold text-ink">{opt.label}</div>
                        <div className="text-[11px] text-ink-muted mt-0.5 hidden sm:block">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Explanation */}
              {revealed && (
                <div className="rounded-xl bg-subtle border border-line p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-ink">
                    {selectedOption === currentQ.correctIndex
                      ? confidence === 'low'
                        ? 'Correct — re-queued once since you marked Guessing.'
                        : 'Correct!'
                      : 'Not quite — added to your review queue.'}
                  </div>
                  <p className="text-xs text-ink-soft leading-relaxed">{currentQ.explanation}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                {!revealed ? (
                  <button
                    type="button"
                    disabled={selectedOption === null}
                    onClick={handleCheckAnswer}
                    className="min-h-[42px] px-5 py-2 rounded-lg bg-action hover:bg-action-hover disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                  >
                    Check Answer
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="min-h-[42px] px-5 py-2 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium cursor-pointer"
                  >
                    {currentIdx + 1 >= queue.length ? 'View Summary' : t('common.next', 'Next')}
                  </button>
                )}
              </div>
            </div>
          )
        )}
      </section>
    </div>
  );
};
