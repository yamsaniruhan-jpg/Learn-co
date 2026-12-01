import React, { useState } from 'react';
import { QuizQuestionItem } from '../../types/creator';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Award,
  ChevronRight,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { latexToPlainText } from '../../utils/textSanitizer';

interface QuizViewerProps {
  quiz: QuizQuestionItem[];
  title?: string;
  onComplete?: (score: number, total: number) => void;
}

export const QuizViewer: React.FC<QuizViewerProps> = ({ quiz, title, onComplete }) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [showExplanations, setShowExplanations] = useState<Record<number, boolean>>({});
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);

  if (!quiz || quiz.length === 0) {
    return (
      <div className="p-8 text-center text-slate-400 text-sm">
        No quiz questions found.
      </div>
    );
  }

  const handleSelectOption = (qIdx: number, optIdx: number) => {
    if (isSubmitted) return;
    setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    // Auto-reveal explanation upon picking in practice mode
    setShowExplanations((prev) => ({ ...prev, [qIdx]: true }));
  };

  const toggleHint = (qIdx: number) => {
    setRevealedHints((prev) => ({ ...prev, [qIdx]: !prev[qIdx] }));
  };

  const calculateScore = () => {
    let score = 0;
    quiz.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) {
        score += 1;
      }
    });
    return score;
  };

  const handleFinishQuiz = () => {
    setIsSubmitted(true);
    // Reveal all explanations
    const allExp: Record<number, boolean> = {};
    quiz.forEach((_, idx) => {
      allExp[idx] = true;
    });
    setShowExplanations(allExp);

    if (onComplete) {
      onComplete(calculateScore(), quiz.length);
    }
  };

  const handleReset = () => {
    setSelectedAnswers({});
    setShowExplanations({});
    setRevealedHints({});
    setIsSubmitted(false);
  };

  const score = calculateScore();
  const answeredCount = Object.keys(selectedAnswers).length;
  const isAllAnswered = answeredCount === quiz.length;

  return (
    <div className="space-y-6">
      {/* Quiz Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="primary" size="sm">
            {quiz.length} DIAGNOSTIC PROBLEMS
          </Badge>
          <span className="text-xs text-[#48436E] dark:text-[#B8B8C6] font-semibold tabular-nums">
            {answeredCount} of {quiz.length} Answered
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isSubmitted ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              className="text-xs"
            >
              Retake Diagnostic
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={handleFinishQuiz}
              disabled={answeredCount === 0}
              className="text-xs"
            >
              Submit Quiz
            </Button>
          )}
        </div>
      </div>

      {/* Score Summary Box (if submitted) */}
      {isSubmitted && (
        <div className="p-5 rounded-2xl bg-[#ECE8FF] dark:bg-[#18181F] border-2 border-[#A99DF5] dark:border-[#2C2C38] flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] rounded-xl">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#191536] dark:text-white font-display tabular-nums">
                Diagnostic Score: {score} / {quiz.length} ({Math.round((score / quiz.length) * 100)}%)
              </h4>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                {score === quiz.length
                  ? 'Flawless execution! You have verified first-principles mastery.'
                  : 'Review the step-by-step rationales below to target concept gaps.'}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleReset} className="text-xs">
            Try Again
          </Button>
        </div>
      )}

      {/* Question Cards */}
      <div className="space-y-6">
        {quiz.map((q, qIdx) => {
          const selectedOpt = selectedAnswers[qIdx];
          const hasAnswered = selectedOpt !== undefined;
          const isCorrect = selectedOpt === q.correctIndex;
          const showExp = showExplanations[qIdx];

          return (
            <div
              key={q.id || qIdx}
              className={`p-5 sm:p-6 rounded-2xl border-2 transition-colors ${
                hasAnswered
                  ? isCorrect
                    ? 'border-[#34B88A] dark:border-[#1E6F54] bg-[#DDF7ED] dark:bg-[#0D2E23]'
                    : 'border-[#E86D72] dark:border-[#8F2833] bg-[#FFE0E2] dark:bg-[#361116]'
                  : 'border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]'
              }`}
            >
              {/* Question metadata badge */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
                    Question {qIdx + 1}
                  </span>
                  {q.bloomLevel && (
                    <Badge variant="default" size="sm">
                      Bloom: {q.bloomLevel}
                    </Badge>
                  )}
                  {q.difficulty && (
                    <Badge
                      variant={q.difficulty === 'hard' ? 'error' : q.difficulty === 'medium' ? 'warning' : 'default'}
                      size="sm"
                    >
                      {q.difficulty}
                    </Badge>
                  )}
                </div>

                {q.hints && q.hints.length > 0 && !hasAnswered && (
                  <button
                    onClick={() => toggleHint(qIdx)}
                    className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 hover:underline font-bold cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{revealedHints[qIdx] ? 'Hide Socratic Clue' : 'Need a Clue?'}</span>
                  </button>
                )}
              </div>

              {/* Socratic Hint */}
              {revealedHints[qIdx] && q.hints && q.hints.length > 0 && (
                <div className="mb-4 p-3 rounded-xl bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15] text-xs text-amber-900 dark:text-amber-200">
                  <strong>Socratic Hint:</strong> {latexToPlainText(q.hints[0])}
                </div>
              )}

              {/* Question Text */}
              <h3 className="text-sm sm:text-base font-bold text-[#191536] dark:text-white mb-4 leading-relaxed">
                {latexToPlainText(q.question)}
              </h3>

              {/* Options Grid */}
              <div className="space-y-2.5">
                {q.options.map((opt, optIdx) => {
                  const isThisSelected = selectedOpt === optIdx;
                  const isThisCorrect = q.correctIndex === optIdx;

                  let optClasses =
                    'border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] hover:bg-[#ECE8FF] dark:hover:bg-[#1E1E26] text-[#191536] dark:text-white cursor-pointer';

                  if (hasAnswered) {
                    if (isThisCorrect) {
                      optClasses =
                        'border-[#34B88A] dark:border-[#1E6F54] bg-[#FFFFFF] dark:bg-[#111114] text-emerald-900 dark:text-emerald-200 font-bold';
                    } else if (isThisSelected && !isThisCorrect) {
                      optClasses =
                        'border-[#E86D72] dark:border-[#8F2833] bg-[#FFFFFF] dark:bg-[#111114] text-rose-900 dark:text-rose-200 line-through font-bold';
                    } else {
                      optClasses = 'border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] text-[#5F5A88] dark:text-[#9494A3]';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      disabled={hasAnswered}
                      onClick={() => handleSelectOption(qIdx, optIdx)}
                      className={`w-full text-left p-3.5 rounded-xl border-2 text-xs sm:text-sm font-semibold transition-colors flex items-start gap-3 ${optClasses}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                          hasAnswered && isThisCorrect
                            ? 'bg-emerald-600 text-white'
                            : hasAnswered && isThisSelected
                            ? 'bg-rose-600 text-white'
                            : 'bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="flex-1 pt-0.5">{latexToPlainText(opt)}</span>
                      {hasAnswered && isThisCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      {hasAnswered && isThisSelected && !isThisCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Pedagogical Explanation Box */}
              {showExp && (
                <div
                  className={`mt-4 p-4 rounded-xl text-xs space-y-1.5 border-2 animate-in fade-in duration-150 ${
                    isCorrect
                      ? 'bg-[#FFFFFF] dark:bg-[#111114] border-[#34B88A] dark:border-[#1E6F54] text-emerald-950 dark:text-emerald-200'
                      : 'bg-[#ECE8FF] dark:bg-[#18181F] border-[#A99DF5] dark:border-[#2C2C38] text-[#191536] dark:text-white'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                    <span>First-Principles Rationale:</span>
                  </div>
                  <p className="leading-relaxed">{latexToPlainText(q.explanation)}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
