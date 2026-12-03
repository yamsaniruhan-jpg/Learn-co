import React, { useState, useEffect, useRef } from 'react';
import {
  Zap,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  RotateCcw,
  X,
  Award,
  BookOpen,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMathText } from '../common/FormattedMathText';
import { SubjectId } from '../../types/curriculum';
import { useDialogA11y } from '../../hooks/useDialogA11y';

export interface FlashCheckQuestion {
  id: string;
  subjectId: SubjectId;
  topic: string;
  questionText: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  invariantTip: string;
}

const SAMPLE_FLASH_QUESTIONS: FlashCheckQuestion[] = [
  {
    id: 'fc-1',
    subjectId: 'math',
    topic: 'Multivariable Optimization',
    questionText: 'For a $C^2$ function $f(x, y)$, if $\\nabla f(x_0, y_0) = \\vec{0}$ and the Hessian determinant $\\det(H) > 0$ with $f_{xx} > 0$, what is $(x_0, y_0)$?',
    options: [
      'Strict local minimum',
      'Strict local maximum',
      'Saddle point',
      'Inconclusive test',
    ],
    correctAnswer: 'Strict local minimum',
    explanation: 'Since $\\det(H) = f_{xx}f_{yy} - (f_{xy})^2 > 0$ and $f_{xx} > 0$, both eigenvalues of the symmetric Hessian matrix are strictly positive, ensuring strict local convexity.',
    invariantTip: 'Curvature eigenvalue signs govern positive definiteness invariant under orthogonal coordinate changes.',
  },
  {
    id: 'fc-2',
    subjectId: 'physics',
    topic: 'Classical Mechanics & Invariants',
    questionText: 'According to Noether\'s Theorem, which continuous spatial symmetry corresponds to the conservation of linear momentum?',
    options: [
      'Spatial translation invariance',
      'Time translation invariance',
      'Rotational invariance',
      'Lorentz gauge symmetry',
    ],
    correctAnswer: 'Spatial translation invariance',
    explanation: 'Homogeneity of space (invariance under spatial translations $\\vec{r} \\to \\vec{r} + \\vec{\\epsilon}$) implies the vanishing of the spatial gradient of the Lagrangian, yielding $\\frac{d\\vec{P}}{dt} = \\vec{0}$.',
    invariantTip: 'Symmetries of action functionals directly generate physical conserved quantities.',
  },
  {
    id: 'fc-3',
    subjectId: 'cs',
    topic: 'Algorithmic Complexity',
    questionText: 'What is the tight worst-case asymptotic time complexity of finding the median in an unsorted array of size $N$ using the Median-of-Medians pivot algorithm?',
    options: [
      '$O(N)$ linear time',
      '$O(N \\log N)$',
      '$O(N^2)$ quadratic time',
      '$O(\\log N)$',
    ],
    correctAnswer: '$O(N)$ linear time',
    explanation: 'The Median-of-Medians selection guarantees that the pivot eliminates at least $30\\%$ of elements each round, yielding recurrence $T(N) \\le T(N/5) + T(7N/10) + O(N) = O(N)$.',
    invariantTip: 'Recurrences where subproblem coefficient sums are strictly less than 1 ($1/5 + 7/10 = 9/10 < 1$) remain linear.',
  },
];

interface FlashCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: (xpEarned: number) => void;
  onAskCopilot?: (questionText: string) => void;
}

export const FlashCheckModal: React.FC<FlashCheckModalProps> = ({
  isOpen,
  onClose,
  onComplete,
  onAskCopilot,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [isFinished, setIsFinished] = useState(false);
  const hasCompletedRef = useRef(false);
  const titleId = React.useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  const questions = SAMPLE_FLASH_QUESTIONS;
  const currentQ = questions[currentIndex];

  // 60-Second Countdown Timer
  useEffect(() => {
    if (!isOpen || isFinished) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, isFinished]);

  // Reset when opened
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(0);
      setSelectedOption(null);
      setIsAnswered(false);
      setScore(0);
      setTimeLeft(60);
      setIsFinished(false);
      hasCompletedRef.current = false;
    }
  }, [isOpen]);

  // Fire onComplete exactly once when quiz finishes (manual or timer expiration)
  useEffect(() => {
    if (isOpen && isFinished && !hasCompletedRef.current) {
      hasCompletedRef.current = true;
      if (onComplete) {
        onComplete(15 + score * 5);
      }
    }
  }, [isOpen, isFinished, score, onComplete]);

  if (!isOpen) return null;

  const handleSelectOption = (opt: string) => {
    if (isAnswered || isFinished) return;
    setSelectedOption(opt);
    setIsAnswered(true);

    const isCorrect = opt === currentQ.correctAnswer;
    if (isCorrect) {
      setScore((prev) => prev + 1);
      confetti({
        particleCount: 35,
        spread: 50,
        origin: { y: 0.7 },
      });
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      setIsFinished(true);
    }
  };

  const timerPercent = Math.max(0, (timeLeft / 60) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16132A] dark:bg-[#050507] animate-in fade-in duration-150">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Progress & Timer Bar */}
        <div
          role="progressbar"
          aria-label="Time remaining"
          aria-valuemin={0}
          aria-valuemax={60}
          aria-valuenow={timeLeft}
          className="h-2 w-full bg-[#ECE8FF] dark:bg-[#1E1E26]"
        >
          <div
            aria-hidden="true"
            className={`h-full transition-all duration-1000 ${
              timeLeft < 15 ? 'bg-rose-500' : 'bg-[#6C5CE7] dark:bg-[#CCFF00]'
            }`}
            style={{ width: `${timerPercent}%` }}
          />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between bg-[#F7F5FF] dark:bg-[#18181F]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FFB84D] text-[#191536] border-2 border-[#E69A28] flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4 fill-current" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 id={titleId} className="text-sm font-bold text-[#191536] dark:text-white font-display">
                  Flash Check: Sample Micro-Quiz
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#E6B84D] dark:border-[#996B15] text-amber-700 dark:text-amber-300 text-[10px] font-bold tabular-nums">
                  60s Sprint
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                Fixed sample questions, not scheduled reviews • Question {currentIndex + 1} of {questions.length} • {currentQ?.topic}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div role="timer" aria-live="off" aria-label={`${timeLeft} seconds remaining`} className={`flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${
              timeLeft < 15 ? 'text-rose-500 animate-pulse' : 'text-[#191536] dark:text-white'
            }`}>
              <Clock className="w-3.5 h-3.5" />
              <span>{timeLeft}s</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close flash check"
              className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white hover:bg-[#ECE8FF] dark:hover:bg-[#23232D] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Content */}
        {!isFinished ? (
          <div className="p-5 space-y-4">
            {/* Question Card */}
            <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white text-sm font-medium leading-relaxed">
              <FormattedMathText text={currentQ.questionText} />
            </div>

            {/* Multiple Choice Options */}
            <div className="space-y-2">
              {currentQ.options.map((opt, i) => {
                const isSelected = selectedOption === opt;
                const isCorrect = opt === currentQ.correctAnswer;

                let btnStyle = 'border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-white';

                if (isAnswered) {
                  if (isCorrect) {
                    btnStyle = 'border-[#34B88A] dark:border-[#1E6F54] bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-200 font-bold';
                  } else if (isSelected && !isCorrect) {
                    btnStyle = 'border-[#E86D72] dark:border-[#8F2833] bg-[#FFE0E2] dark:bg-[#361116] text-rose-800 dark:text-rose-200 font-bold';
                  } else {
                    btnStyle = 'border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] text-[#5F5A88] dark:text-[#9494A3]';
                  }
                }

                return (
                  <button
                    key={i}
                    onClick={() => handleSelectOption(opt)}
                    disabled={isAnswered}
                    className={`w-full p-3 rounded-xl border-2 text-left text-xs sm:text-sm flex items-center justify-between transition-all cursor-pointer ${btnStyle}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-md flex items-center justify-center font-mono text-[11px] font-bold bg-[#ECE8FF] dark:bg-[#1E1E26] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white shrink-0">
                        {String.fromCharCode(65 + i)}
                      </span>
                      <FormattedMathText text={opt} inline />
                    </div>

                    {isAnswered && isCorrect && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    {isAnswered && isSelected && !isCorrect && (
                      <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Explanation & Invariant Tip after answering */}
            {isAnswered && (
              <div className="p-3.5 rounded-xl bg-[#ECE8FF] dark:bg-[#1E193A] border-2 border-[#A99DF5] dark:border-[#5547B8] space-y-2 text-xs animate-in fade-in">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-[#4737C9] dark:text-[#A99DF5] uppercase tracking-wider block">
                    Step-by-Step Reason
                  </span>
                  <div className="text-[#191536] dark:text-[#E2E0F0] leading-snug">
                    <FormattedMathText text={currentQ.explanation} />
                  </div>
                </div>

                <div className="pt-2 border-t border-[#A99DF5] dark:border-[#5547B8] flex items-start gap-1.5 text-[#191536] dark:text-[#E2E0F0]">
                  <Sparkles className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0 mt-0.5" />
                  <span className="text-[11px] font-medium">
                    <strong>Invariant Insight:</strong> {currentQ.invariantTip}
                  </span>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Completion Screen */
          <div className="p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] flex items-center justify-center mx-auto">
              <Award className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h4 className="text-lg font-bold text-[#191536] dark:text-white font-display">
                Flash Check Completed!
              </h4>
              <p className="text-xs text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                Score: <strong className="text-[#191536] dark:text-white">{score} / {questions.length} Correct</strong>
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
              <Sparkles className="w-3.5 h-3.5" />
              <span>+{15 + score * 5} device-local activity points</span>
            </div>
          </div>
        )}

        {/* Footer Navigation */}
        <div className="px-5 py-3 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between bg-[#F7F5FF] dark:bg-[#18181F]">
          {!isFinished ? (
            <>
              {onAskCopilot && isAnswered ? (
                <button
                  type="button"
                  onClick={() => {
                    onAskCopilot(`I was solving this Flash Check question: "${currentQ.questionText}". Can you walk me through the first-principles derivation?`);
                    onClose();
                  }}
                  className="text-xs text-[#6C5CE7] dark:text-[#CCFF00] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Ask Copilot for Details</span>
                </button>
              ) : (
                <span className="text-[11px] font-medium text-[#5F5A88] dark:text-[#9494A3]">
                  Select an answer to reveal explanation
                </span>
              )}

              {isAnswered && (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-4 py-1.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>{currentIndex < questions.length - 1 ? 'Next Question' : 'View Results'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          ) : (
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
