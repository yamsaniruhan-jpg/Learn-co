import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Flame, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { loadUserStreak, StreakData } from '../../utils/streakManager';
import { StreakHeatmapCard } from '../dashboard/StreakHeatmapCard';
import { useAuth } from '../../context/AuthContext';

interface StreakModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StreakModal: React.FC<StreakModalProps> = ({ isOpen, onClose }) => {
  const { user, gamification } = useAuth();
  const [streakData, setStreakData] = useState<StreakData>(() =>
    loadUserStreak(user?.id || 'default_user')
  );

  useEffect(() => {
    const refresh = () => setStreakData(loadUserStreak(user?.id || 'default_user'));
    refresh();
    window.addEventListener('learnco_streak_updated', refresh);
    return () => window.removeEventListener('learnco_streak_updated', refresh);
  }, [user?.id, isOpen]);

  const currentCount = streakData.currentStreak || gamification?.currentStreak || 1;
  const longestCount = Math.max(streakData.longestStreak || 1, currentCount);

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Daily Study Streak"
      description="Consecutive learning days and milestone calendar."
      maxWidth="lg"
    >
      <div className="space-y-3.5 text-ink">
        {/* Compact Status Summary with animated flame & halo */}
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 26 }}
          className="p-3.5 rounded-2xl bg-gradient-to-r from-[#FFF7E6] via-canvas to-canvas dark:from-[#2B1B0E] dark:via-subtle dark:to-subtle border border-amber-400/40 flex items-center justify-between gap-3 promo-shimmer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.38, 1], opacity: [0.45, 0, 0.45] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 rounded-xl bg-amber-400/45"
              />
              <motion.div
                initial={{ scale: 0.6, rotate: -14 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 text-white flex items-center justify-center shadow-md"
              >
                <Flame className="w-5 h-5 fill-white streak-flame-live" />
              </motion.div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <motion.span
                  key={currentCount}
                  initial={{ y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 440, damping: 24 }}
                  className="text-lg font-black font-display tabular-nums"
                >
                  {currentCount} {currentCount === 1 ? 'Day' : 'Days'} Streak
                </motion.span>
                <span className="inline-flex items-center gap-1 text-caption font-bold text-positive">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Active Today
                </span>
              </div>
              <p className="text-caption text-ink-soft">
                Best streak: <strong className="tabular-nums">{longestCount}d</strong> · Come back tomorrow to reach Day {currentCount + 1}.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Interactive Calendar & Milestone Progress */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.06 }}
        >
          <StreakHeatmapCard streakData={streakData} compact />
        </motion.div>

        {/* Concise Rules */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.12 }}
          className="p-3.5 rounded-2xl bg-canvas dark:bg-subtle border border-line space-y-2 text-xs"
        >
          <h4 className="font-bold text-ink flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-brand-text" />
            <span>How Streaks Work</span>
          </h4>
          <ul className="space-y-1.5 text-caption text-ink-soft">
            <li>
              <strong className="text-ink">Start:</strong> Signing in or completing a drill starts Day 1 immediately.
            </li>
            <li>
              <strong className="text-ink">Continue:</strong> Returning on the next calendar day increments your streak by +1.
            </li>
            <li>
              <strong className="text-ink">Reset:</strong> Missing more than one full calendar day without a freeze resets the active streak to Day 1.
            </li>
          </ul>
        </motion.div>

        <div className="flex justify-end">
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
