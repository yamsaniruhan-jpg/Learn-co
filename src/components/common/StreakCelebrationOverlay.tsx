import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Flame, Sparkles, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const STREAK_CELEBRATION_EVENT = 'learnco:streak-celebrate';

const MILESTONES = new Set([3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365]);

export interface StreakCelebrationPayload {
  streak: number;
  previousStreak?: number;
  isMilestone?: boolean;
}

export function emitStreakCelebration(payload: StreakCelebrationPayload) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<StreakCelebrationPayload>(STREAK_CELEBRATION_EVENT, { detail: payload })
    );
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function fireStreakConfetti(isMilestone: boolean) {
  if (prefersReducedMotion()) return;
  try {
    confetti({
      particleCount: isMilestone ? 95 : 45,
      spread: isMilestone ? 85 : 58,
      startVelocity: isMilestone ? 42 : 30,
      origin: { x: 0.78, y: 0.14 },
      colors: ['#F97316', '#F59E0B', '#FDE047', '#FB923C', '#EF4444'],
    });
    if (isMilestone) {
      window.setTimeout(() => {
        try {
          confetti({
            particleCount: 55,
            angle: 60,
            spread: 65,
            origin: { x: 0.08, y: 0.55 },
            colors: ['#F97316', '#F59E0B', '#FDE047', '#FFFFFF'],
          });
          confetti({
            particleCount: 55,
            angle: 120,
            spread: 65,
            origin: { x: 0.92, y: 0.55 },
            colors: ['#F97316', '#F59E0B', '#FDE047', '#FFFFFF'],
          });
        } catch {
          // ignore headless errors
        }
      }, 220);
    }
  } catch {
    // ignore headless test environment errors
  }
}

export const StreakCelebrationOverlay: React.FC = () => {
  const { gamification, user } = useAuth();
  const userId = user?.id || 'guest';
  const prevUserRef = useRef<string | null>(null);
  const prevStreakRef = useRef<number | null>(null);
  const lastCelebratedRef = useRef<number>(0);

  const [celebration, setCelebration] = useState<StreakCelebrationPayload | null>(null);
  const [displayCount, setDisplayCount] = useState<number>(0);

  const trigger = (streak: number, previousStreak?: number, forcedMilestone?: boolean) => {
    if (streak <= 0) return;
    // Prevent duplicate fires within 2 seconds for the same streak value
    if (lastCelebratedRef.current === streak && celebration?.streak === streak) return;
    lastCelebratedRef.current = streak;

    const isMilestone = forcedMilestone ?? MILESTONES.has(streak);
    const prev = typeof previousStreak === 'number' ? previousStreak : Math.max(0, streak - 1);

    setDisplayCount(prev);
    setCelebration({ streak, previousStreak: prev, isMilestone });
    fireStreakConfetti(isMilestone);
  };

  // Watch server gamification streak increments
  const serverStreak = gamification?.currentStreak ?? 0;
  useEffect(() => {
    if (prevUserRef.current !== userId) {
      prevUserRef.current = userId;
      prevStreakRef.current = serverStreak;
      return;
    }
    if (prevStreakRef.current !== null && serverStreak > prevStreakRef.current) {
      trigger(serverStreak, prevStreakRef.current);
    }
    prevStreakRef.current = serverStreak;
  }, [serverStreak, userId]);

  // Watch local streak updates and explicit celebration triggers
  useEffect(() => {
    const onStreakUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ currentStreak?: number } | undefined>).detail;
      const nextStreak = detail?.currentStreak;
      if (typeof nextStreak === 'number' && prevStreakRef.current !== null && nextStreak > prevStreakRef.current) {
        const prev = prevStreakRef.current;
        prevStreakRef.current = nextStreak;
        trigger(nextStreak, prev);
      }
    };
    const onExplicit = (e: Event) => {
      const detail = (e as CustomEvent<StreakCelebrationPayload>).detail;
      if (detail && typeof detail.streak === 'number') {
        trigger(detail.streak, detail.previousStreak, detail.isMilestone);
      }
    };

    window.addEventListener('learnco_streak_updated', onStreakUpdated);
    window.addEventListener(STREAK_CELEBRATION_EVENT, onExplicit);
    return () => {
      window.removeEventListener('learnco_streak_updated', onStreakUpdated);
      window.removeEventListener(STREAK_CELEBRATION_EVENT, onExplicit);
    };
  }, []);

  // Roll counter up to new streak + auto-dismiss
  useEffect(() => {
    if (!celebration) return;
    const rollTimer = window.setTimeout(() => setDisplayCount(celebration.streak), 260);
    const hideTimer = window.setTimeout(
      () => setCelebration(null),
      celebration.isMilestone ? 5400 : 4000
    );
    return () => {
      window.clearTimeout(rollTimer);
      window.clearTimeout(hideTimer);
    };
  }, [celebration]);

  return (
    <AnimatePresence>
      {celebration && (
        <motion.div
          key={`streak-cel-${celebration.streak}`}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -24, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -18, scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className="fixed top-18 right-4 sm:right-6 z-[115] max-w-xs w-[calc(100vw-2rem)] promo-shimmer rounded-2xl border border-amber-400/70 bg-gradient-to-br from-[#FFF7E6] via-white to-[#FFEDD5] dark:from-[#2C1A0B] dark:via-[#1F1824] dark:to-[#2B190C] p-4 elev-3 flex items-center gap-3.5"
        >
          <motion.div
            initial={{ rotate: -18, scale: 0.6 }}
            animate={{ rotate: [0, -8, 6, 0], scale: [0.6, 1.22, 1] }}
            transition={{ duration: 0.55 }}
            className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-400 text-white flex items-center justify-center shadow-lg shrink-0"
          >
            <Flame className="w-6 h-6 fill-white streak-flame-live" />
          </motion.div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-orange-600 dark:text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{celebration.isMilestone ? 'Streak Milestone!' : 'Streak Ignited!'}</span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <motion.span
                key={displayCount}
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 480, damping: 24 }}
                className="text-xl font-black font-display text-ink tabular-nums"
              >
                {displayCount}
              </motion.span>
              <span className="text-sm font-bold text-ink">
                {displayCount === 1 ? 'Day' : 'Days'} Streak
              </span>
            </div>
            <p className="text-[11px] text-ink-soft mt-0.5">
              {celebration.isMilestone
                ? 'Amazing consistency — your flame is burning bright!'
                : 'Daily momentum locked in. Keep it rolling tomorrow.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCelebration(null)}
            aria-label="Dismiss streak celebration"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
