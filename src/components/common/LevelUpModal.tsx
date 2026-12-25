import React, { useEffect, useId, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Award, Sparkles, Trophy, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { calculateLevelFromXp } from '../../types/auth';
import { useDialogA11y } from '../../hooks/useDialogA11y';

export const REWARD_TOAST_EVENT = 'learnco:reward-toast';

export interface RewardToastPayload {
  title: string;
  xpAmount?: number;
  subtitle?: string;
}

export function emitRewardToast(payload: RewardToastPayload) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<RewardToastPayload>(REWARD_TOAST_EVENT, { detail: payload }));
  }
}

export const LevelUpModal: React.FC = () => {
  const { gamification, user } = useAuth();
  const prevLevelRef = useRef<number | null>(null);
  const prevUserRef = useRef<string | null>(null);
  const [celebrationLevel, setCelebrationLevel] = useState<number | null>(null);
  const [toast, setToast] = useState<RewardToastPayload | null>(null);
  const titleId = useId();
  const dialogRef = useDialogA11y(celebrationLevel !== null, () => setCelebrationLevel(null));

  const currentXp = gamification?.xp ?? 0;
  const currentLevel = calculateLevelFromXp(currentXp).level;
  const userId = user?.id || 'guest';

  useEffect(() => {
    if (prevUserRef.current !== userId) {
      prevUserRef.current = userId;
      prevLevelRef.current = currentLevel;
      return;
    }

    if (prevLevelRef.current !== null && currentLevel > prevLevelRef.current) {
      setCelebrationLevel(currentLevel);
      try {
        confetti({
          particleCount: 75,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore headless test environment errors
      }
    }
    prevLevelRef.current = currentLevel;
  }, [currentLevel, userId]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<RewardToastPayload>).detail;
      if (!detail?.title) return;
      setToast(detail);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 4200);
    };
    window.addEventListener(REWARD_TOAST_EVENT, handler);
    return () => {
      window.removeEventListener(REWARD_TOAST_EVENT, handler);
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[110] max-w-sm bg-surface border border-emerald-500/40 rounded-2xl p-4 elev-2 flex items-start gap-3 animate-in slide-in-from-bottom-4 duration-200"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-[var(--color-text-primary)] truncate">
                {toast.title}
              </p>
              {typeof toast.xpAmount === 'number' && toast.xpAmount > 0 && (
                <span className="text-xs font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                  +{toast.xpAmount} XP
                </span>
              )}
            </div>
            {toast.subtitle && (
              <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 line-clamp-2">
                {toast.subtitle}
              </p>
            )}
          </div>
          <button
            onClick={() => setToast(null)}
            className="p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] rounded-lg"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {celebrationLevel !== null && (
        <div
          className="fixed inset-0 z-[120] bg-scrim flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCelebrationLevel(null);
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="relative w-full max-w-md bg-surface border border-line rounded-3xl p-8 text-center elev-3 space-y-5"
          >
            <button
              type="button"
              onClick={() => setCelebrationLevel(null)}
              className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-xl text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)]"
              aria-label="Close level up celebration"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-[#6C5CE7] to-[#00B8A9] text-white flex items-center justify-center shadow-lg">
              <Trophy className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-text">
                <Sparkles className="w-4 h-4" /> Level Milestone Reached
              </div>
              <h2 id={titleId} className="text-3xl font-extrabold font-display text-[var(--color-text-primary)]">
                Level {celebrationLevel} Unlocked
              </h2>
              <p className="text-sm text-[var(--color-text-secondary)]">
                You now have <strong className="font-mono tabular-nums">{currentXp.toLocaleString()} XP</strong>. Check Gamification & Rewards for newly unlocked avatars and study themes.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCelebrationLevel(null)}
              className="w-full min-h-[44px] py-3 px-6 rounded-xl bg-action hover:bg-action-hover text-white font-bold text-sm transition-colors"
            >
              Continue Learning
            </button>
          </div>
        </div>
      )}
    </>
  );
};
