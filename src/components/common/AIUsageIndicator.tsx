import React, { useState, useEffect } from 'react';
import { Bot, Sparkles, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export interface AIUsageIndicatorProps {
  userTier?: 'free' | 'pro' | 'super' | string;
  className?: string;
  onUpgradeClick?: () => void;
}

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
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    if (!user?.id) {
      setIsLoading(false);
      return;
    }

    fetch('/api/ai/usage', {
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data) => {
        if (isMounted && data && typeof data.used === 'number') {
          setUsage(data);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [effectiveTier]);

  const limit = usage.limit || 10;
  const used = usage.used || 0;
  const remaining = Math.max(0, limit - used);
  const percentage = (used / limit) * 100;
  const isWarning = percentage > 80;
  const isCritical = percentage >= 95;

  return (
    <div
      className={`ai-usage-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border-2 font-extrabold text-xs tabular-nums transition-colors min-h-[36px] select-none whitespace-nowrap ${
        isCritical
          ? 'bg-[#E53935] border-[#B71C1C] text-white'
          : isWarning
          ? 'bg-[#FFB84D] border-[#D4830D] text-[#191536]'
          : 'bg-[#2FA87A] border-[#1C6E4E] text-white'
      } ${className}`}
      title={`AI Hourly Quota: ${used} used of ${limit} limit (${remaining} remaining)`}
    >
      <span className="flex items-center gap-1.5 font-extrabold">
        <Bot className="w-3.5 h-3.5 shrink-0" />
        <span>AI: {isLoading ? '...' : `${remaining} left`}</span>
      </span>
      {isCritical && effectiveTier === 'free' && (
        <button
          onClick={onUpgradeClick}
          className="ml-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFFFFF] text-[#B71C1C] hover:bg-[#ECE8FF] font-black cursor-pointer transition-colors"
        >
          <span>Upgrade</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};

export default AIUsageIndicator;
