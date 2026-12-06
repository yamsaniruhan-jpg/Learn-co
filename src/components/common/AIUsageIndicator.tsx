import React, { useState, useEffect, useCallback } from 'react';
import { Bot, Coins, RefreshCw, ArrowUpRight, Sparkles, Database as DbIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AiCostClient } from '../../services/aiCostClient';
import { Dialog } from '../ui/Dialog';
import type { AiFeatureKey, AiUserCreditsSummary } from '../../types/aiCost';

export interface AIUsageIndicatorProps {
  userTier?: 'free' | 'pro' | 'super' | string;
  className?: string;
  onUpgradeClick?: () => void;
}

export function emitAiCreditsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('learnco:ai-credits-updated'));
  }
}

const FEATURE_LABELS: Record<string, string> = {
  ai_chat: 'AI Doubt Solver',
  ai_teacher: 'AI Teacher Lesson',
  ai_doubt_solver: 'AI Doubt Solver',
  ai_quiz_generate: 'AI Quiz Generator',
  ai_notes_maker: 'AI Notes Maker',
  ai_revision_assistant: 'AI Revision Plan',
  ai_test_evaluator: 'AI Test Evaluator',
  copilot_chat: 'Omni Copilot',
  socratic_hint: 'Socratic Hint',
  creator_generate: 'Creator Studio Draft',
  planner_ai: 'AI Study Planner',
  ami_chat: 'AMI Orchestrator',
  ami_research: 'AMI Web Research',
  ami_vision: 'AMI Vision / Docs',
  ami_simulate: 'AMI Simulator',
  ami_workflow: 'AMI Workflow Plan',
  ami_brief: 'AMI Daily Brief',
  ami_transcribe: 'AMI Voice Transcribe',
  ami_live: 'AMI Live Voice Session',
  achievers_ai: 'Achievers AI Studio',
};

export const AIUsageIndicator: React.FC<AIUsageIndicatorProps> = ({
  userTier: explicitTier,
  className = '',
  onUpgradeClick,
}) => {
  const { user } = useAuth();
  const effectiveTier = explicitTier || user?.subscription || 'free';
  const [usage, setUsage] = useState<{ used: number; limit: number; remaining?: number }>({
    used: 0,
    limit: effectiveTier === 'super' ? 500 : effectiveTier === 'pro' ? 100 : 10,
  });
  const [credits, setCredits] = useState<AiUserCreditsSummary | null>(null);
  const [operations, setOperations] = useState<Partial<Record<AiFeatureKey, number>>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadQuotaAndCredits = useCallback(async () => {
    if (!user?.id) {
      setIsLoading(false);
      return;
    }
    try {
      const [usageRes, creditsRes] = await Promise.all([
        fetch('/api/ai/usage', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        AiCostClient.getMyAiCredits().catch(() => null),
      ]);
      if (usageRes && typeof usageRes.used === 'number') {
        setUsage(usageRes);
      }
      if (creditsRes?.credits) {
        setCredits(creditsRes.credits);
        setOperations(creditsRes.operations || {});
      }
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadQuotaAndCredits();
    const handler = () => {
      void loadQuotaAndCredits();
    };
    window.addEventListener('learnco:ai-credits-updated', handler);
    return () => window.removeEventListener('learnco:ai-credits-updated', handler);
  }, [loadQuotaAndCredits, effectiveTier]);

  const limit = usage.limit || 10;
  const used = usage.used || 0;
  const remaining = Math.max(0, limit - used);
  const creditBalance = credits?.balance;
  const dailyReqUsed = credits?.dailyRequestsUsed ?? used;
  const dailyReqLimit = credits?.dailyRequestLimit ?? limit;
  const percentage = dailyReqLimit > 0 ? (dailyReqUsed / dailyReqLimit) * 100 : 0;
  const lowCredits = typeof creditBalance === 'number' && creditBalance <= 10;
  const isWarning = percentage > 80 || lowCredits;
  const isCritical = percentage >= 95 || creditBalance === 0;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void loadQuotaAndCredits();
          setIsModalOpen(true);
        }}
        className={`ai-usage-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-extrabold text-xs tabular-nums transition-colors min-h-[36px] select-none whitespace-nowrap cursor-pointer ${
          isCritical
            ? 'bg-[#E53935] border-[#B71C1C] text-white'
            : isWarning
            ? 'bg-[#FFB84D] border-[#D4830D] text-[#191536]'
            : 'bg-[#2FA87A] border-[#1C6E4E] text-white'
        } ${className}`}
        title={
          typeof creditBalance === 'number'
            ? `AI Credits: ${creditBalance} | Daily requests: ${dailyReqUsed}/${dailyReqLimit} (click for ledger)`
            : `AI Quota: ${used}/${limit} used`
        }
      >
        <Coins className="w-3.5 h-3.5 shrink-0" />
        <span>
          {isLoading
            ? 'AI: ...'
            : typeof creditBalance === 'number'
            ? `${creditBalance} cr`
            : `AI: ${remaining} left`}
        </span>
      </button>

      {isCritical && effectiveTier === 'free' && onUpgradeClick && (
        <button
          type="button"
          onClick={onUpgradeClick}
          className="ml-1 inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white text-[#B71C1C] border border-[#B71C1C]/30 hover:bg-[#EDEDF8] text-xs font-black cursor-pointer min-h-[36px]"
        >
          <span>Upgrade</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      )}

      <Dialog
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="AI Credits & Usage Allowance"
        description="Cached responses and Question Bank drills always cost 0 credits."
        maxWidth="2xl"
      >
        <div className="space-y-5 text-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl border border-[#ECECF6] dark:border-[#2A2A35] bg-[#F7F7FC] dark:bg-[#1B1B23]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Balance
              </div>
              <div className="text-xl font-black tabular-nums text-[var(--color-text-primary)] mt-0.5">
                {credits?.balance ?? '--'} <span className="text-xs font-bold">credits</span>
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[#ECECF6] dark:border-[#2A2A35] bg-[#F7F7FC] dark:bg-[#1B1B23]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Daily Requests
              </div>
              <div className="text-xl font-black tabular-nums text-[var(--color-text-primary)] mt-0.5">
                {credits ? `${credits.dailyRequestsUsed} / ${credits.dailyRequestLimit}` : `${used} / ${limit}`}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[#ECECF6] dark:border-[#2A2A35] bg-[#F7F7FC] dark:bg-[#1B1B23]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Monthly Requests
              </div>
              <div className="text-xl font-black tabular-nums text-[var(--color-text-primary)] mt-0.5">
                {credits ? `${credits.monthlyRequestsUsed} / ${credits.monthlyRequestLimit}` : '--'}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-[#ECECF6] dark:border-[#2A2A35] bg-[#F7F7FC] dark:bg-[#1B1B23]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Daily Spend Cap
              </div>
              <div className="text-xl font-black tabular-nums text-[var(--color-text-primary)] mt-0.5">
                ${(credits?.dailySpendUsd ?? 0).toFixed(4)} / ${(credits?.dailySpendCapUsd ?? 0.75).toFixed(2)}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
              <DbIcon className="w-4 h-4 shrink-0" />
              <span>Reused Question Bank drills &amp; cached explanations deduct 0 credits and auto-refund reservations.</span>
            </div>
            <button
              type="button"
              onClick={() => void loadQuotaAndCredits()}
              className="px-2.5 py-1 rounded-lg border border-[#D9D5F0] dark:border-[#3A3A4A] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
              Credit Cost Per Live AI Operation
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(operations)
                .filter(([, cost]) => typeof cost === 'number' && cost > 0)
                .slice(0, 9)
                .map(([key, cost]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-[#ECECF6] dark:border-[#2A2A35] text-xs"
                  >
                    <span className="font-semibold text-[var(--color-text-secondary)] truncate pr-2">
                      {FEATURE_LABELS[key] || key}
                    </span>
                    <span className="font-black tabular-nums text-[var(--color-text-primary)] shrink-0">
                      {cost} cr
                    </span>
                  </div>
                ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Recent Credit Ledger
              </span>
              <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                Earned: {credits?.totalEarned ?? 0} · Spent: {credits?.totalSpent ?? 0}
              </span>
            </div>
            <div className="max-h-56 overflow-y-auto border border-[#ECECF6] dark:border-[#2A2A35] rounded-xl divide-y divide-[#ECECF6] dark:divide-[#2A2A35]">
              {(!credits?.transactions || credits.transactions.length === 0) ? (
                <div className="p-4 text-center text-xs text-[var(--color-text-muted)]">
                  No credit transactions recorded yet.
                </div>
              ) : (
                credits.transactions.slice(0, 15).map((tx) => (
                  <div key={tx.id} className="px-3 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--color-text-primary)] truncate">{tx.reason}</div>
                      <div className="text-[11px] text-[var(--color-text-muted)]">
                        {new Date(tx.timestamp).toLocaleString()} · Balance after: {tx.balanceAfter}
                      </div>
                    </div>
                    <span
                      className={`font-black tabular-nums shrink-0 ${
                        tx.amount >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </Dialog>
    </>
  );
};

export default AIUsageIndicator;
