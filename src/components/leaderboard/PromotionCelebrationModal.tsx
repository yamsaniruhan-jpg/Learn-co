import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { ArrowUp, Crown, Sparkles, Trophy, X } from 'lucide-react';
import { useDialogA11y } from '../../hooks/useDialogA11y';

export interface PromotionCelebrationData {
  kind: 'rank' | 'stage';
  title: string;
  subtitle: string;
  fromLabel: string;
  toLabel: string;
  badgeEmoji?: string;
}

interface PromotionCelebrationModalProps {
  promotion: PromotionCelebrationData | null;
  onClose: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const PromotionCelebrationModal: React.FC<PromotionCelebrationModalProps> = ({
  promotion,
  onClose,
}) => {
  const titleId = useId();
  const dialogRef = useDialogA11y(promotion !== null, onClose);
  const [swapped, setSwapped] = useState(false);

  useEffect(() => {
    if (!promotion) {
      setSwapped(false);
      return;
    }

    setSwapped(false);
    const swapTimer = window.setTimeout(() => setSwapped(true), 320);

    if (!prefersReducedMotion()) {
      try {
        confetti({
          particleCount: 85,
          spread: 78,
          origin: { x: 0.5, y: 0.56 },
          colors: ['#10B981', '#F59E0B', '#6C5CE7', '#34D399', '#FDE047'],
        });
        window.setTimeout(() => {
          try {
            confetti({
              particleCount: 45,
              angle: 60,
              spread: 60,
              origin: { x: 0.15, y: 0.6 },
              colors: ['#F59E0B', '#10B981', '#A78BFA'],
            });
            confetti({
              particleCount: 45,
              angle: 120,
              spread: 60,
              origin: { x: 0.85, y: 0.6 },
              colors: ['#F59E0B', '#10B981', '#A78BFA'],
            });
          } catch {
            // ignore headless errors
          }
        }, 200);
      } catch {
        // ignore headless errors
      }
    }

    return () => window.clearTimeout(swapTimer);
  }, [promotion]);

  return (
    <AnimatePresence>
      {promotion && (
        <motion.div
          key="promo-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[125] bg-scrim flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.82, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className="relative w-full max-w-md bg-surface border-2 border-emerald-500/50 rounded-3xl p-7 sm:p-8 text-center elev-3 promo-shimmer space-y-5 overflow-hidden"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close promotion celebration"
              className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center p-2 rounded-xl text-ink-muted hover:bg-subtle cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Emblem with burst ring */}
            <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
              <motion.div
                initial={{ scale: 0.6, opacity: 0.8 }}
                animate={{ scale: [0.85, 1.35, 1.55], opacity: [0.75, 0.35, 0] }}
                transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 0.8 }}
                className="absolute inset-0 rounded-full border-4 border-emerald-400"
              />
              <motion.div
                initial={{ rotate: -20, scale: 0.5 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 16 }}
                className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-amber-400 text-white flex items-center justify-center shadow-xl text-4xl"
              >
                {promotion.badgeEmoji ? (
                  <span className="trophy-float">{promotion.badgeEmoji}</span>
                ) : promotion.kind === 'stage' ? (
                  <Crown className="w-10 h-10 trophy-float" />
                ) : (
                  <Trophy className="w-10 h-10 trophy-float" />
                )}
              </motion.div>
            </div>

            {/* Eyebrow & Heading */}
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <Sparkles className="w-4 h-4" />
                <span>{promotion.kind === 'stage' ? 'League Promotion' : 'Rank Up!'}</span>
              </div>
              <h2 id={titleId} className="text-2xl sm:text-3xl font-black font-display text-ink">
                {promotion.title}
              </h2>
              <p className="text-xs sm:text-sm text-ink-soft">{promotion.subtitle}</p>
            </div>

            {/* Animated From -> To Transition Pill */}
            <div className="flex items-center justify-center gap-3 py-3 px-4 rounded-2xl bg-subtle border border-line">
              <span className="text-xs sm:text-sm font-bold text-ink-muted line-through decoration-ink-muted/60">
                {promotion.fromLabel}
              </span>
              <motion.span
                initial={{ y: 4 }}
                animate={{ y: [-3, 3, -3] }}
                transition={{ duration: 0.9, repeat: Infinity }}
                className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 promotion-arrow-motion"
              >
                <ArrowUp className="w-4 h-4" />
              </motion.span>
              <AnimatePresence mode="wait">
                <motion.span
                  key={swapped ? 'new' : 'old'}
                  initial={{ y: 12, opacity: 0, scale: 0.9 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ y: -10, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  className="text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums"
                >
                  {swapped ? promotion.toLabel : promotion.fromLabel}
                </motion.span>
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              Keep Climbing
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
