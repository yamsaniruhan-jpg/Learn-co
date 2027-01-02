import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Loader2,
  RotateCcw,
  Timer,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type { PracticeExam } from '../../types/studyStudio';

interface PracticeExamPanelProps {
  initialTitle?: string;
  initialText?: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function letterGrade(pct: number): string {
  if (pct >= 93) return 'A';
  if (pct >= 90) return 'A-';
  if (pct >= 87) return 'B+';
  if (pct >= 83) return 'B';
  if (pct >= 80) return 'B-';
  if (pct >= 77) return 'C+';
  if (pct >= 73) return 'C';
  if (pct >= 70) return 'C-';
  if (pct >= 60) return 'D';
  return 'F';
}

export const PracticeExamPanel: React.FC<PracticeExamPanelProps> = ({
  initialTitle,
  initialText,
  isAuthenticated,
  onRequireAuth,
}) => {
  const { language, t } = useLanguage();

  const [examTitle, setExamTitle] = useState(initialTitle ? `${initialTitle} Mock Exam` : '');
  const [sourceText, setSourceText] = useState(initialText || '');
  const [questionCount, setQuestionCount] = useState(10);
  const [durationMinutes, setDurationMinutes] = useState(15);

  const [exam, setExam] = useState<PracticeExam | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [deadlineMs, setDeadlineMs] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialText) setSourceText(initialText);
    if (initialTitle) setExamTitle(`${initialTitle} Mock Exam`);
  }, [initialText, initialTitle]);

  useEffect(() => {
    if (!exam || submitted || !deadlineMs) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0) {
        setSubmitted(true);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [exam, submitted, deadlineMs]);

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
      const res = await StudyStudioClient.generatePracticeExam({
        title: examTitle.trim() || undefined,
        content: trimmed,
        count: questionCount,
        durationMinutes,
        language: language.name,
      });
      setExam(res.exam);
      setCurrentIdx(0);
      setAnswers({});
      setFlagged(new Set());
      setSubmitted(false);
      setDeadlineMs(Date.now() + res.exam.durationMinutes * 60 * 1000);
      setSecondsLeft(res.exam.durationMinutes * 60);
    } catch (err: any) {
      setError(err?.message || 'Could not generate practice exam.');
    } finally {
      setIsGenerating(false);
    }
  };

  const results = useMemo(() => {
    if (!exam) return null;
    let correct = 0;
    const byTopic = new Map<string, { correct: number; total: number }>();
    for (const q of exam.questions) {
      const hit = answers[q.id] === q.correctIndex;
      if (hit) correct += 1;
      const entry = byTopic.get(q.topic) || { correct: 0, total: 0 };
      entry.total += 1;
      if (hit) entry.correct += 1;
      byTopic.set(q.topic, entry);
    }
    const total = exam.questions.length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      correct,
      total,
      pct,
      grade: letterGrade(pct),
      topics: Array.from(byTopic.entries()).map(([topic, data]) => ({
        topic,
        ...data,
        pct: Math.round((data.correct / data.total) * 100),
      })),
    };
  }, [exam, answers]);

  const toggleFlag = (id: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const retakeExam = () => {
    if (!exam) return;
    setCurrentIdx(0);
    setAnswers({});
    setFlagged(new Set());
    setSubmitted(false);
    setDeadlineMs(Date.now() + exam.durationMinutes * 60 * 1000);
    setSecondsLeft(exam.durationMinutes * 60);
  };

  const activeQ = exam?.questions[currentIdx] || null;
  const answeredCount = exam ? Object.keys(answers).length : 0;

  return (
    <div className="space-y-6">
      {!exam ? (
        <section className="rounded-2xl bg-surface border border-line p-5 sm:p-6 max-w-3xl mx-auto space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-ink">{t('studio.tab.exam', 'Practice Test')}</h2>
              <p className="text-xs text-ink-soft mt-1">
                Simulate real exam pressure with a wall-clock countdown, question navigator, flag-for-review, and topic-by-topic grading.
              </p>
            </div>
            <Timer className="w-5 h-5 text-brand-text shrink-0 mt-0.5" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label htmlFor="exam-title" className="block text-xs font-medium text-ink-soft mb-1">
                Exam Title
              </label>
              <input
                id="exam-title"
                type="text"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="Midterm Mock Exam"
                className="w-full px-3 py-2 rounded-lg border border-line bg-subtle text-xs text-ink placeholder:text-ink-muted"
              />
            </div>
            <div>
              <label htmlFor="exam-count" className="block text-xs font-medium text-ink-soft mb-1">
                Questions
              </label>
              <select
                id="exam-count"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-line bg-subtle text-xs text-ink tabular-nums"
              >
                {[5, 8, 10, 15, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} questions
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exam-duration" className="block text-xs font-medium text-ink-soft mb-1">
                Time Limit
              </label>
              <select
                id="exam-duration"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-line bg-subtle text-xs text-ink tabular-nums"
              >
                {[5, 10, 15, 25, 40, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="exam-source" className="block text-xs font-medium text-ink-soft mb-1">
              Exam Source Material
            </label>
            <textarea
              id="exam-source"
              rows={7}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Paste syllabus notes, chapters, or study guides..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted resize-y"
            />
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
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating Mock Exam...
              </>
            ) : (
              `Start Timed Exam (${language.nativeName})`
            )}
          </button>
        </section>
      ) : submitted && results ? (
        <div className="space-y-6">
          <section className="rounded-2xl bg-surface border border-line p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <div>
                <div className="text-xs text-ink-muted tabular-nums">
                  {exam.title} · {results.correct} / {results.total} correct
                </div>
                <h2 className="text-2xl font-semibold text-ink mt-1">Grade {results.grade}</h2>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-end">
                  <div className="text-4xl font-semibold font-mono text-ink tabular-nums">
                    {results.pct}%
                  </div>
                  <div className="text-xs text-ink-muted">Final score</div>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={retakeExam}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={() => setExam(null)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink cursor-pointer whitespace-nowrap"
                  >
                    New Exam
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-ink">Topic Breakdown</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {results.topics.map((row) => (
                  <div key={row.topic} className="rounded-xl bg-subtle border border-line p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink truncate">{row.topic}</span>
                      <span className="font-mono text-ink-muted tabular-nums">
                        {row.correct}/{row.total}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-progress-track overflow-hidden">
                      <div
                        className="h-full bg-action"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-surface border border-line p-6 space-y-4">
            <h3 className="text-base font-semibold text-ink">Answer Review</h3>
            <div className="divide-y divide-line">
              {exam.questions.map((q, idx) => {
                const picked = answers[q.id];
                const isRight = picked === q.correctIndex;
                return (
                  <div key={q.id} className="py-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-sm font-medium text-ink">
                        <span className="font-mono text-xs text-ink-muted me-2">{idx + 1}.</span>
                        {q.question}
                      </div>
                      {isRight ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      )}
                    </div>
                    <div className="text-xs text-ink-soft">
                      Your answer:{' '}
                      <span className="font-medium text-ink">
                        {picked !== undefined ? q.options[picked] : 'Unanswered'}
                      </span>{' '}
                      · Correct:{' '}
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        {q.options[q.correctIndex]}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">{q.explanation}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        activeQ && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Active Question Card */}
            <section className="lg:col-span-8 rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div className="text-xs text-ink-muted tabular-nums">
                  {exam.title} · Q{currentIdx + 1}/{exam.questions.length} · {activeQ.topic} · {activeQ.difficulty}
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums flex items-center gap-1.5 ${
                      secondsLeft <= 60 ? 'text-rose-600 dark:text-rose-400' : 'text-ink'
                    }`}
                  >
                    <Timer className="w-4 h-4" />
                    {formatClock(secondsLeft)}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFlag(activeQ.id)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1 cursor-pointer ${
                      flagged.has(activeQ.id)
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500 text-amber-700 dark:text-amber-300'
                        : 'bg-subtle border-line text-ink-soft hover:text-ink'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Flag
                  </button>
                </div>
              </div>

              <h3 className="text-lg font-semibold text-ink leading-snug">{activeQ.question}</h3>

              <div className="space-y-2.5">
                {activeQ.options.map((opt, idx) => {
                  const selected = answers[activeQ.id] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [activeQ.id]: idx }))}
                      className={`w-full px-4 py-3 rounded-xl border text-start text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'bg-tint border-brand text-ink ring-2 ring-brand/30'
                          : 'bg-subtle hover:bg-hover border-line text-ink'
                      }`}
                    >
                      <span className="font-mono text-xs text-ink-muted me-2">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover disabled:opacity-40 text-xs font-medium text-ink flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
                  {t('common.previous', 'Previous')}
                </button>
                <button
                  type="button"
                  disabled={currentIdx >= exam.questions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(exam.questions.length - 1, i + 1))}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover disabled:opacity-40 text-xs font-medium text-ink flex items-center gap-1 cursor-pointer"
                >
                  {t('common.next', 'Next')}
                  <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                </button>
              </div>
            </section>

            {/* Navigator Rail */}
            <aside className="lg:col-span-4 rounded-2xl bg-surface border border-line p-5 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-ink">Question Navigator</span>
                <span className="text-ink-muted tabular-nums">
                  {answeredCount}/{exam.questions.length} answered
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {exam.questions.map((q, idx) => {
                  const isCurrent = idx === currentIdx;
                  const isAnswered = answers[q.id] !== undefined;
                  const isFlagged = flagged.has(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-9 rounded-lg border text-xs font-mono font-medium tabular-nums cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-action border-action text-white'
                          : isFlagged
                            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500 text-amber-700 dark:text-amber-300'
                            : isAnswered
                              ? 'bg-tint border-brand/40 text-brand-text'
                              : 'bg-subtle border-line text-ink-soft hover:text-ink'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium cursor-pointer"
              >
                Submit &amp; Grade Exam
              </button>
            </aside>
          </div>
        )
      )}
    </div>
  );
};
