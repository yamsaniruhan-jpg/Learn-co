import React, { useState } from 'react';
import { QuestionBankItem } from '../../types/curriculum';
import { FormattedMathText } from '../common/FormattedMathText';
import {
  Award,
  Zap,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  ArrowRight,
  Sparkles,
  ChevronDown,
  ChevronUp,
  BookmarkPlus,
  Bot,
} from 'lucide-react';

interface QuestionReviewItem {
  question: QuestionBankItem;
  userAnswer: any;
  isCorrect: boolean;
  timeSpent: number;
  hintsUsed: number;
}

interface PracticeResultsViewProps {
  results: {
    totalQuestions: number;
    correctCount: number;
    totalXpEarned: number;
    timeSpentSeconds: number;
    questionReviews: QuestionReviewItem[];
  };
  onRestart: () => void;
  onReturnToCurriculum: () => void;
  onOpenMistakeNotebook?: () => void;
}

export const PracticeResultsView: React.FC<PracticeResultsViewProps> = ({
  results,
  onRestart,
  onReturnToCurriculum,
  onOpenMistakeNotebook,
}) => {
  const [expandedQuestions, setExpandedQuestions] = useState<Record<string, boolean>>({});
  const [reviewFilter, setReviewFilter] = useState<'all' | 'incorrect'>('all');

  const toggleExpand = (qId: string) => {
    setExpandedQuestions((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const accuracy = Math.round((results.correctCount / Math.max(1, results.totalQuestions)) * 100);
  const avgTimePerQuestion = Math.round(results.timeSpentSeconds / Math.max(1, results.totalQuestions));
  const incorrectCount = results.questionReviews.filter((r) => !r.isCorrect).length;
  const visibleReviews =
    reviewFilter === 'incorrect'
      ? results.questionReviews.filter((r) => !r.isCorrect)
      : results.questionReviews;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Top Banner Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[#191536] dark:bg-[#141419] border border-[#4737C9] dark:border-[#2A2A36] text-white elev-2">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider bg-[#2C2366] dark:bg-[#22222B] text-[#D7D0FF] dark:text-[#CCFF00] border border-[#6C5CE7] dark:border-[#6A8500]">
                Session Complete
              </span>
              {accuracy >= 80 && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#0D2E23] text-emerald-300 border border-[#1E6F54] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> High Mastery
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display">Practice Performance Scorecard</h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-4 py-2 rounded-xl bg-[#CCFF00] border border-[#99BF00] flex items-center gap-2 text-[#0B0B10]">
              <Zap className="w-5 h-5 fill-current" />
              <div>
                <div className="text-[10px] uppercase tracking-wider font-extrabold">XP Awarded</div>
                <div className="text-lg font-mono font-black tabular-nums">+{results.totalXpEarned} XP</div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Stat Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-[#241E4A] dark:bg-[#1B1B22] border border-[#3E3578] dark:border-[#2A2A36]">
            <div className="text-xs text-[#E4E2F2] dark:text-[#9494A3] font-medium mb-1">Accuracy</div>
            <div className="text-2xl font-bold font-mono text-white tabular-nums">{accuracy}%</div>
            <div className="text-[11px] text-[#B8B0E6] dark:text-[#9494A3] mt-1 tabular-nums">{results.correctCount} of {results.totalQuestions} correct</div>
          </div>

          <div className="p-4 rounded-xl bg-[#241E4A] dark:bg-[#1B1B22] border border-[#3E3578] dark:border-[#2A2A36]">
            <div className="text-xs text-[#E4E2F2] dark:text-[#9494A3] font-medium mb-1">Total Time</div>
            <div className="text-2xl font-bold font-mono text-white tabular-nums">{formatTime(results.timeSpentSeconds)}</div>
            <div className="text-[11px] text-[#B8B0E6] dark:text-[#9494A3] mt-1">Full problem ladder</div>
          </div>

          <div className="p-4 rounded-xl bg-[#241E4A] dark:bg-[#1B1B22] border border-[#3E3578] dark:border-[#2A2A36]">
            <div className="text-xs text-[#E4E2F2] dark:text-[#9494A3] font-medium mb-1">Pace / Question</div>
            <div className="text-2xl font-bold font-mono text-white tabular-nums">{avgTimePerQuestion}s</div>
            <div className="text-[11px] text-[#B8B0E6] dark:text-[#9494A3] mt-1">Target: &lt; 90s</div>
          </div>

          <div className="p-4 rounded-xl bg-[#241E4A] dark:bg-[#1B1B22] border border-[#3E3578] dark:border-[#2A2A36]">
            <div className="text-xs text-[#E4E2F2] dark:text-[#9494A3] font-medium mb-1">Mistakes Logged</div>
            <div className="text-2xl font-bold font-mono text-rose-300 tabular-nums">
              {results.totalQuestions - results.correctCount}
            </div>
            <div className="text-[11px] text-[#B8B0E6] dark:text-[#9494A3] mt-1">Sent to Mistake Notebook</div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={onRestart}
            className="px-4 py-2.5 bg-[#6C5CE7] hover:bg-[#5B4BC4] border border-[#4737C9] text-white dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] dark:border-[#99BF00] dark:text-[#0B0B10] rounded-xl text-xs font-black flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Launch Another Ladder</span>
          </button>

          {onOpenMistakeNotebook && results.totalQuestions - results.correctCount > 0 && (
            <button
              onClick={onOpenMistakeNotebook}
              className="px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#F0F0F9] dark:bg-[#141419] dark:hover:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] text-[#191536] dark:text-[#FFFFFF] rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-rose-500" />
              <span>Review Mistake Notebook</span>
            </button>
          )}
        </div>

        <button
          onClick={onReturnToCurriculum}
          className="px-4 py-2.5 text-xs text-[#6C5CE7] dark:text-[#CCFF00] font-bold hover:underline flex items-center gap-1.5 cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          <span>Return to Curriculum</span>
        </button>
      </div>

      {/* Detailed Question Reviews */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] uppercase tracking-wider tabular-nums">
            Question-by-Question Solution Analysis ({visibleReviews.length})
          </h3>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36]">
            <button
              type="button"
              onClick={() => setReviewFilter('all')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                reviewFilter === 'all'
                  ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#0B0B10]'
                  : 'text-[#48436E] dark:text-[#B8B8C6]'
              }`}
            >
              All Questions ({results.questionReviews.length})
            </button>
            <button
              type="button"
              onClick={() => setReviewFilter('incorrect')}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                reviewFilter === 'incorrect'
                  ? 'bg-rose-600 text-white'
                  : 'text-[#48436E] dark:text-[#B8B8C6]'
              }`}
            >
              Incorrect Only ({incorrectCount})
            </button>
          </div>
        </div>

        {visibleReviews.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-sm font-bold text-emerald-900 dark:text-emerald-200 text-center">
            No incorrect answers in this session!
          </div>
        ) : visibleReviews.map((review, idx) => {
          const isExp = expandedQuestions[review.question.id] || false;
          return (
            <div
              key={review.question.id}
              className="bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs tabular-nums ${
                      review.isCorrect
                        ? 'bg-[#DDF7ED] text-emerald-800 dark:bg-[#0D2E23] dark:text-emerald-300 border border-[#34B88A] dark:border-[#1E6F54]'
                        : 'bg-[#FFE0E2] text-rose-800 dark:bg-[#361116] dark:text-rose-300 border border-[#E86D72] dark:border-[#8F2833]'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                      {review.question.topicId}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                      <span className="capitalize">{review.question.difficulty.replace('_', ' ')}</span>
                      <span>•</span>
                      <span>{review.timeSpent}s spent</span>
                      {review.hintsUsed > 0 && (
                        <>
                          <span>•</span>
                          <span>{review.hintsUsed} hint(s) used</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 tabular-nums ${
                      review.isCorrect
                        ? 'bg-[#DDF7ED] text-emerald-800 dark:bg-[#0D2E23] dark:text-emerald-300'
                        : 'bg-[#FFE0E2] text-rose-800 dark:bg-[#361116] dark:text-rose-300'
                    }`}
                  >
                    {review.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Correct (+5 XP)
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" /> Incorrect (0 XP)
                      </>
                    )}
                  </span>

                  <button
                    onClick={() => toggleExpand(review.question.id)}
                    className="p-1.5 text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF] rounded-lg hover:bg-[#F0F0F9] dark:hover:bg-[#1B1B22] cursor-pointer"
                  >
                    {isExp ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Question Text */}
              <div className="text-sm text-[#191536] dark:text-[#FFFFFF] font-serif leading-relaxed">
                <FormattedMathText text={review.question.questionText} />
              </div>

              {/* Answers Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div
                  className={`p-3 rounded-xl border ${
                    review.isCorrect
                      ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54] text-emerald-950 dark:text-emerald-200'
                      : 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E86D72] dark:border-[#8F2833] text-rose-950 dark:text-rose-200'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider block mb-0.5">
                    Your Response
                  </span>
                  <div className="font-medium">
                    <FormattedMathText
                      text={Array.isArray(review.userAnswer) ? review.userAnswer.join(', ') : review.userAnswer?.toString() || 'None'}
                      inline
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] text-[#191536] dark:text-[#FFFFFF]">
                  <span className="text-[10px] font-bold uppercase tracking-wider block mb-0.5 text-[#5F5A88] dark:text-[#9494A3]">
                    Authoritative Correct Answer
                  </span>
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                    <FormattedMathText
                      text={
                        Array.isArray(review.question.correctAnswer)
                          ? review.question.correctAnswer.join(', ')
                          : review.question.correctAnswer.toString()
                      }
                      inline
                    />
                  </div>
                </div>
              </div>

              {/* Expanded Step-by-Step Breakdown */}
              {isExp && (
                <div className="pt-3 border-t border-[#E4E2F2] dark:border-[#2A2A36] space-y-2 text-xs">
                  <div className="font-bold text-[#191536] dark:text-[#FFFFFF]">Explanation:</div>
                  <div className="text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    <FormattedMathText text={review.question.explanation} />
                  </div>

                  {review.question.stepByStepSolution && (
                    <div className="space-y-1.5 pt-2">
                      <div className="font-bold text-[#191536] dark:text-[#FFFFFF]">Step-by-Step Invariant Derivation:</div>
                      {review.question.stepByStepSolution.map((s, sI) => (
                        <div key={sI} className="text-[#48436E] dark:text-[#B8B8C6] flex items-start gap-2">
                          <span className="font-mono text-[#6C5CE7] dark:text-[#CCFF00] font-bold shrink-0 tabular-nums">{sI + 1}.</span>
                          <div className="flex-1">
                            <FormattedMathText text={s} inline />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
