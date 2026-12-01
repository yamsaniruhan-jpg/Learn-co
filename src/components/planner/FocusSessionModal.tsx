import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  X,
  Sparkles,
  Zap,
  BookOpen,
  HelpCircle,
  Award,
} from 'lucide-react';
import { StudyTask, StudyActiveSession } from '../../types/planner';

interface FocusSessionModalProps {
  task: StudyTask | null;
  isOpen: boolean;
  onClose: () => void;
  onComplete: (durationSeconds: number, notes?: string, completed?: boolean) => Promise<void>;
}

export const FocusSessionModal: React.FC<FocusSessionModalProps> = ({
  task,
  isOpen,
  onClose,
  onComplete,
}) => {
  const [isActive, setIsActive] = useState(true);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [targetMinutes, setTargetMinutes] = useState(task?.estimatedDurationMinutes || 45);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedCelebration, setCompletedCelebration] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSecondsElapsed(0);
      setIsActive(true);
      setNotes('');
      setCompletedCelebration(false);
    }
    if (task?.estimatedDurationMinutes) {
      setTargetMinutes(task.estimatedDurationMinutes);
    }
  }, [isOpen, task]);

  useEffect(() => {
    if (isOpen && isActive) {
      timerRef.current = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, isActive]);

  if (!isOpen) return null;

  const totalTargetSeconds = targetMinutes * 60;
  const progressPercent = Math.min(100, Math.round((secondsElapsed / totalTargetSeconds) * 100));

  const formatTime = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleFinish = async (completed: boolean) => {
    setIsSubmitting(true);
    try {
      if (completed) {
        setCompletedCelebration(true);
        await new Promise((r) => setTimeout(r, 900));
      }
      await onComplete(secondsElapsed, notes, completed);
    } finally {
      setIsSubmitting(false);
      setCompletedCelebration(false);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16132A] dark:bg-[#050507]">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative w-full max-w-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] p-6 sm:p-8 text-[#191536] dark:text-[#FFFFFF] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-3 w-3 rounded-full bg-[#00B8A9]" />
              <div>
                <h3 className="font-bold text-[#191536] dark:text-[#FFFFFF] text-lg">Focus Study Session</h3>
                <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">Deep Work &amp; Practice Conditioning</p>
              </div>
            </div>
            <button
              id="btn-close-focus-session"
              type="button"
              onClick={() => handleFinish(false)}
              aria-label="Close focus session"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border-2 border-transparent hover:border-[#C8BFEB] dark:hover:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white hover:bg-[#F3F0FF] dark:hover:bg-[#18181F] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Current Task Details */}
          <div className="my-5 p-4 rounded-2xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 text-xs font-bold rounded-lg bg-[#E2DCFF] dark:bg-[#1E1E26] text-[#6C5CE7] dark:text-[#CCFF00] border border-[#A99DF5] dark:border-[#323240]">
                {task?.subjectId?.toUpperCase() || 'STEM'}
              </span>
              <span className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                {task?.taskType?.replace(/_/g, ' ') || 'LEARN CONCEPT'}
              </span>
            </div>
            <h4 className="text-base font-bold text-[#191536] dark:text-[#FFFFFF] line-clamp-1">
              {task?.title || 'Focused Study Sprint'}
            </h4>
            {task?.description && (
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-1 line-clamp-2">{task.description}</p>
            )}
          </div>

          {/* Circular Progress & Big Timer Display */}
          <div className="flex flex-col items-center justify-center my-5">
            <div className="relative flex items-center justify-center w-52 h-52">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="104"
                  cy="104"
                  r="92"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="transparent"
                  className="text-[#C8BFEB] dark:text-[#18181F]"
                />
                <circle
                  cx="104"
                  cy="104"
                  r="92"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray={578}
                  strokeDashoffset={578 - (578 * progressPercent) / 100}
                  strokeLinecap="round"
                  className="text-[#6C5CE7] dark:text-[#8577ED] transition-all duration-500"
                />
              </svg>

              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-4xl font-black font-mono tabular-nums text-[#191536] dark:text-white tracking-tight">
                  {formatTime(secondsElapsed)}
                </span>
                <span className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-1 tabular-nums">
                  Target: {targetMinutes} mins ({progressPercent}%)
                </span>
              </div>
            </div>

            {/* Timer Controls */}
            <div className="flex items-center gap-4 mt-5">
              <button
                id="btn-toggle-focus-timer"
                type="button"
                onClick={() => setIsActive(!isActive)}
                className={`min-h-[44px] flex items-center gap-2 px-6 py-2.5 rounded-xl border-2 font-bold text-sm transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#FFF0C7] dark:bg-[#2A2008] text-amber-900 dark:text-amber-300 border-[#D4830D] shadow-[0_3px_0_#D4830D]'
                    : 'bg-[#2FA87A] hover:bg-[#248A63] border-[#1C6E4E] text-white shadow-[0_3px_0_#1C6E4E]'
                }`}
              >
                {isActive ? (
                  <>
                    <Pause className="w-4 h-4" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" /> Resume
                  </>
                )}
              </button>

              <button
                id="btn-reset-focus-timer"
                type="button"
                onClick={() => setSecondsElapsed(0)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white transition-colors cursor-pointer"
                title="Reset Timer"
                aria-label="Reset Timer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scratchpad Notes */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-[#191536] dark:text-[#FFFFFF] mb-1.5">
              Session Insights &amp; Scratchpad Notes
            </label>
            <textarea
              id="input-focus-session-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Record key derivations, invariant notes, or questions to ask mentor..."
              rows={2}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:ring-2 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00] resize-none"
            />
          </div>

          {/* Bottom Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="flex items-center gap-1.5 text-xs text-[#48436E] dark:text-[#B8B8C6]">
              <Zap className="w-4 h-4 text-amber-500" />
              <span>Earn up to +50 XP upon completion</span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                id="btn-cancel-focus-session"
                type="button"
                onClick={() => handleFinish(false)}
                disabled={isSubmitting}
                className="min-h-[44px] px-4 py-2 text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl transition-colors disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:cursor-not-allowed cursor-pointer"
              >
                Save &amp; Pause
              </button>
              <button
                id="btn-complete-focus-session"
                type="button"
                onClick={() => handleFinish(true)}
                disabled={isSubmitting}
                className="min-h-[44px] flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] border-2 border-[#4737C9] text-white dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] dark:border-[#99BF00] dark:text-[#09090B] shadow-[0_3px_0_#4737C9] dark:shadow-[0_3px_0_#80A300] transition-all disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
              >
                {completedCelebration ? (
                  <>
                    <Award className="w-4 h-4 animate-bounce text-amber-300" /> XP Earned!
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Complete Session
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
