import React, { useState, useEffect, useId, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Trophy,
  Crown,
  Medal,
  Flame,
  Zap,
  ShieldCheck,
  Search,
  Users,
  TrendingUp,
  Filter,
  Calendar,
  Sparkles,
  ChevronRight,
  Info,
  Lock,
  ArrowUpRight,
  RefreshCw,
  EyeOff,
  Star,
  Layers,
  ArrowUp,
  Clock,
  Award,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AuthClient } from '../../services/authClient';
import { LeaderboardEntry, TimeframeFilter } from '../../types/auth';
import { awardXp } from '../../utils/xpManager';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { Progress } from '../ui/Progress';
import { EmptyState } from '../ui/EmptyState';
import { ScreenSkeleton } from '../ui/Skeleton';
import {
  LEADERBOARD_STAGES,
  LeaderboardStage,
  LeaderboardSubstage,
  calculateStageFromXp,
  getPromotionZoneInfo,
  getWeeklyResetCountdown,
  getNextSubstage,
} from './stagesConfig';
import { StagesLadderModal } from './StagesLadderModal';
import {
  PromotionCelebrationModal,
  type PromotionCelebrationData,
} from './PromotionCelebrationModal';
import { AnimatedNumber } from '../ui/AnimatedNumber';

export interface LeaderboardProps {
  entries?: LeaderboardEntry[];
  initialTimeframe?: TimeframeFilter;
  timeframe?: TimeframeFilter;
  onTimeframeChange?: (timeframe: TimeframeFilter) => void;
  subject?: string;
  onSubjectChange?: (subject: string) => void;
  compact?: boolean;
  limit?: number;
  showPodium?: boolean;
  showSearch?: boolean;
  showPrivacyNotice?: boolean;
  onSelectScholar?: (scholar: LeaderboardEntry) => void;
  onNavigateToPrivacySettings?: () => void;
  title?: string;
  subtitle?: string;
  className?: string;
}

const TIMEFRAME_OPTIONS: { id: TimeframeFilter; label: string; description: string; icon: React.ReactNode }[] = [
  { id: 'weekly', label: 'This Week', description: 'Weekly cohort league sprint with promotion zones', icon: <TrendingUp className="w-3.5 h-3.5" /> },
  { id: 'daily', label: 'Today', description: 'XP gained from today\'s practice sessions', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'monthly', label: 'This Month', description: 'Monthly endurance & mastery progression', icon: <Calendar className="w-3.5 h-3.5" /> },
  { id: 'all_time', label: 'All-Time', description: 'Cumulative XP and milestone legacy', icon: <Trophy className="w-3.5 h-3.5" /> },
];

const SUBJECT_OPTIONS = [
  { id: 'all', label: 'All Subjects' },
  { id: 'math', label: 'Mathematics' },
  { id: 'cs', label: 'Computer Science' },
  { id: 'physics', label: 'Physics' },
  { id: 'chemistry', label: 'Chemistry' },
  { id: 'biology', label: 'Biology' },
];



 
    

export const Leaderboard: React.FC<LeaderboardProps> = ({
  entries: propEntries,
  initialTimeframe = 'weekly',
  timeframe: controlledTimeframe,
  onTimeframeChange,
  subject: controlledSubject = 'all',
  onSubjectChange,
  compact = false,
  limit,
  showPodium = true,
  showSearch = true,
  showPrivacyNotice = true,
  onSelectScholar,
  onNavigateToPrivacySettings,
  title,
  subtitle,
  className = '',
}) => {
  const { user, gamification } = useAuth();

  // Internal state if uncontrolled
  const [internalTimeframe, setInternalTimeframe] = useState<TimeframeFilter>(initialTimeframe);
  const activeTimeframe = controlledTimeframe ?? internalTimeframe;

  const [internalSubject, setInternalSubject] = useState<string>(controlledSubject);
  const activeSubject = controlledSubject ?? internalSubject;

  // Selected Stage Filter ('all' or 'bronze', 'silver', etc.)
  const [selectedStageFilter, setSelectedStageFilter] = useState<string>('all');
  const [isStagesModalOpen, setIsStagesModalOpen] = useState<boolean>(false);
  const [promotionClaimed, setPromotionClaimed] = useState<boolean>(false);
  const [promotionCelebration, setPromotionCelebration] = useState<PromotionCelebrationData | null>(null);
  const [rankDeltas, setRankDeltas] = useState<Record<string, number>>({});
  const timeframeLayoutId = useId();
  const stageLayoutId = useId();

  const [serverEntries, setServerEntries] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(!propEntries);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const leaderboardRequest = useRef(0);
  const prevRanksRef = useRef<{ key: string; ranks: Map<string, number> }>({
    key: '',
    ranks: new Map(),
  });
  const prevUserStageRef = useRef<string | null>(null);

  // Weekly Countdown state
  const countdown = useMemo(() => getWeeklyResetCountdown(), []);

  // A local streak may include sign-ins and must not replace a leaderboard entry.
  const effectiveUserStreak = Math.max(0, gamification?.currentStreak ?? 0);

  const handleTimeframeChange = (tf: TimeframeFilter) => {
    setInternalTimeframe(tf);
    if (onTimeframeChange) onTimeframeChange(tf);
  };

  const handleSubjectChange = (sub: string) => {
    setInternalSubject(sub);
    if (onSubjectChange) onSubjectChange(sub);
  };

  const loadFromCacheOrFallback = (): boolean => {
    setIsOffline(true);
    try {
      const cached = localStorage.getItem(`learnco_leaderboard_server_v2_${activeTimeframe}_${activeSubject}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setServerEntries(parsed);
          return true;
        }
      }
    } catch (_) {}
    setServerEntries([]);
    return false;
  };

  const fetchLeaderboard = async (isManualRefresh = false) => {
    if (propEntries && !isManualRefresh) return;
    const requestId = ++leaderboardRequest.current;

    if (isManualRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    setError(null);
    try {
      const backendList = await AuthClient.getLeaderboard(activeTimeframe, activeSubject);
      if (requestId !== leaderboardRequest.current) return;
      if (!Array.isArray(backendList)) throw new Error('Invalid leaderboard response');
      setServerEntries(backendList);
      setIsOffline(false);
      try {
        localStorage.setItem(`learnco_leaderboard_server_v2_${activeTimeframe}_${activeSubject}`, JSON.stringify(backendList));
      } catch (_) {}
    } catch (err: any) {
      if (requestId !== leaderboardRequest.current) return;
      console.warn('Leaderboard offline mode activated:', err?.message);
      const hadCached = loadFromCacheOrFallback();
      if (!hadCached) {
        setError(err?.message || 'Unable to load cohort rankings. Please check your connection and try again.');
      }
    } finally {
      if (requestId === leaderboardRequest.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  };

  useEffect(() => {
    if (propEntries) return;

    fetchLeaderboard();

  }, [propEntries, activeTimeframe, activeSubject]);

  // Combined raw entries with unified streak and stages
  const rawEntries = useMemo(() => {
    const sourceList = propEntries || (serverEntries.length > 0 ? serverEntries : []);
    const scholarMap = new Map<string, LeaderboardEntry>();

    for (const s of sourceList) {
      scholarMap.set(s.userId, {
        ...s,
        displayName:
          s.displayName && s.displayName !== 'Anonymous Scholar' && !s.displayName.includes('You (Learner)')
            ? s.displayName
            : s.displayName || 'Scholar',
      });
    }

    const baseList: LeaderboardEntry[] = Array.from(scholarMap.values());

    // Preserve server-provided XP and identity; local activity points and
    // client-writable Firebase documents are not leaderboard authority.
    if (user?.id) {
      const existing = baseList.find(entry => entry.userId === user.id);
      if (existing) existing.isCurrentUser = true;
    }

    // Re-sort by XP descending
    baseList.sort((a, b) => b.xp - a.xp);

    // Reassign ranks, ensure both streak and streakDays are populated, and attach computed stages
    return baseList.map((entry, idx) => {
      const s = entry.streak ?? entry.streakDays ?? 0;
      const stageInfo = calculateStageFromXp(entry.xp);

      return {
        ...entry,
        rank: idx + 1,
        streak: s,
        streakDays: s,
        tier: stageInfo.substage.substageName,
        stageId: stageInfo.stage.id,
        stageName: stageInfo.stage.name,
      } as LeaderboardEntry & { stageId: string; stageName: string };
    });
  }, [propEntries, serverEntries, user?.id]);

  // Current user's entry and stage details
  const currentUserEntry = useMemo(() => {
    return rawEntries.find((e) => e.isCurrentUser || e.userId === user?.id);
  }, [rawEntries, user?.id]);

  const userStageDetails = useMemo(() => {
    const xp = currentUserEntry?.xp ?? 0;
    return calculateStageFromXp(xp);
  }, [currentUserEntry?.xp]);

  const nextSubstageInfo = useMemo(() => {
    return getNextSubstage(userStageDetails.substage.id);
  }, [userStageDetails.substage.id]);

  // Detect real rank promotions and division upgrades within the same leaderboard view
  useEffect(() => {
    if (isLoading || rawEntries.length === 0) return;
    const viewKey = `${activeTimeframe}:${activeSubject}`;
    const nextRanks = new Map<string, number>();
    rawEntries.forEach((e) => nextRanks.set(e.userId, e.rank));

    if (prevRanksRef.current.key === viewKey && prevRanksRef.current.ranks.size > 0) {
      const nextDeltas: Record<string, number> = {};
      for (const entry of rawEntries) {
        const oldRank = prevRanksRef.current.ranks.get(entry.userId);
        if (typeof oldRank === 'number' && oldRank !== entry.rank) {
          nextDeltas[entry.userId] = oldRank - entry.rank; // positive = moved up
          if (entry.isCurrentUser && oldRank > entry.rank && !compact) {
            setPromotionCelebration({
              kind: 'rank',
              title: `Climbed ${oldRank - entry.rank} ${oldRank - entry.rank === 1 ? 'Spot' : 'Spots'}!`,
              subtitle: `You moved ahead in the ${TIMEFRAME_OPTIONS.find((t) => t.id === activeTimeframe)?.label || 'current'} standings.`,
              fromLabel: `#${oldRank}`,
              toLabel: `#${entry.rank}`,
            });
          }
        }
      }
      if (Object.keys(nextDeltas).length > 0) {
        setRankDeltas(nextDeltas);
        const clearTimer = window.setTimeout(() => setRankDeltas({}), 5200);
        prevRanksRef.current = { key: viewKey, ranks: nextRanks };
        return () => window.clearTimeout(clearTimer);
      }
    }

    prevRanksRef.current = { key: viewKey, ranks: nextRanks };
  }, [rawEntries, activeTimeframe, activeSubject, isLoading, compact]);

  // Detect stage/substage promotion for current user
  useEffect(() => {
    if (compact || !currentUserEntry) return;
    const currentId = userStageDetails.substage.id;
    const prevId = prevUserStageRef.current;
    if (prevId && prevId !== currentId) {
      setPromotionCelebration({
        kind: 'stage',
        title: `Promoted to ${userStageDetails.substage.substageName}!`,
        subtitle: `Welcome to Tier ${userStageDetails.stage.tierNumber} · ${userStageDetails.stage.name} League.`,
        fromLabel: 'Previous Division',
        toLabel: userStageDetails.substage.substageName,
        badgeEmoji: userStageDetails.stage.badgeEmoji,
      });
    }
    prevUserStageRef.current = currentId;
  }, [userStageDetails, currentUserEntry, compact]);

  const handleClaimWeeklyPromotion = () => {
    if (!nextSubstageInfo) return;
    const fromName = userStageDetails.substage.substageName;
    const xpNeeded = nextSubstageInfo.minXp - (currentUserEntry?.xp ?? 0);
    awardXp(Math.max(50, xpNeeded + 10), `Weekly League Promotion to ${nextSubstageInfo.substageName}`);
    setPromotionClaimed(true);
    setPromotionCelebration({
      kind: 'stage',
      title: `Promoted to ${nextSubstageInfo.substageName}!`,
      subtitle: `Your top-${userStageDetails.stage.promotionTopCount} finish unlocked the next league division.`,
      fromLabel: fromName,
      toLabel: nextSubstageInfo.substageName,
      badgeEmoji: userStageDetails.stage.badgeEmoji,
    });
  };

  // Filter entries by Search and Stage Filter
  const filteredEntries = useMemo(() => {
    let list = [...rawEntries];

    // Filter by Stage if a specific stage tab is selected
    if (selectedStageFilter !== 'all') {
      list = list.filter((item: any) => item.stageId === selectedStageFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((item) =>
        item.displayName.toLowerCase().includes(q)
      );
    }

    if (limit && limit > 0) {
      list = list.slice(0, limit);
    }

    return list;
  }, [rawEntries, selectedStageFilter, searchQuery, limit]);

  const topXpScore = useMemo(() => {
    if (rawEntries.length === 0) return 100;
    return Math.max(...rawEntries.map((e) => e.xp), 100);
  }, [rawEntries]);

  const topThree = useMemo(() => {
    return rawEntries.slice(0, 3);
  }, [rawEntries]);

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="w-7 h-7 rounded-full bg-amber-400 text-ink border border-[#996B15] font-black text-xs tabular-nums flex items-center justify-center">
          1
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="w-7 h-7 rounded-full bg-tint dark:bg-hover text-ink border border-line dark:border-[#55556A] font-black text-xs tabular-nums flex items-center justify-center">
          2
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="w-7 h-7 rounded-full bg-[#FFF0C7] dark:bg-[#2F2107] text-amber-800 dark:text-amber-300 border border-[#E6B84D] dark:border-[#996B15] font-black text-xs tabular-nums flex items-center justify-center">
          3
        </div>
      );
    }
    return (
      <span className="text-xs font-bold tabular-nums text-ink-muted font-mono">
        #{rank}
      </span>
    );
  };

  return (
    <div className={`space-y-5 animate-in fade-in duration-200 ${className}`}>
      {/* 1. Header with Title & Stage Ladder Launcher */}
      {(!compact || title) && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-[min(100%,16rem)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-lg bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300 font-bold text-xs flex items-center gap-1 whitespace-nowrap">
                <Trophy className="w-3.5 h-3.5" />
                <span>10-Stage Competitive STEM League</span>
              </span>
              <Badge variant={isOffline ? 'default' : 'primary'} size="sm">
                {isOffline ? 'Offline (Local Cache)' : 'Live Sync'}
              </Badge>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-ink font-display">
              {title || 'Cohort Standings & Leagues'}
            </h2>
            <p className="text-xs sm:text-sm text-ink-soft">
              {subtitle || 'Compare recorded server XP across subjects and time periods.'}
            </p>
            <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">
              Historical scores may include older unverified awards. New local activity points do not count toward the server leaderboard.
            </p>
          </div>

          {/* Quick Refresh & Ladder Trigger */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsStagesModalOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-[#FFB84D] dark:text-white" />
              <span>View 10 Stages &amp; Rules</span>
            </button>

            <button
              onClick={() => fetchLeaderboard(true)}
              disabled={isRefreshing || isLoading}
              className="min-w-[44px] min-h-[44px] p-2.5 rounded-xl border border-line bg-surface hover:bg-subtle dark:hover:bg-hover text-ink transition-colors cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:cursor-not-allowed flex items-center justify-center"
              title="Refresh Leaderboard"
              aria-label="Refresh Leaderboard"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-brand-text' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* 2. User Standing & Promotion Banner */}
      {currentUserEntry && !compact && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="p-5 sm:p-6 rounded-2xl bg-[#191536] dark:bg-surface text-white border border-[#4737C9] dark:border-line elev-1 promo-shimmer flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-action text-white border border-tint-strong flex items-center justify-center text-3xl shrink-0">
              <span className="trophy-float">{userStageDetails.stage.badgeEmoji}</span>
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-[#FFB84D] uppercase tracking-wider tabular-nums">
                  Tier {userStageDetails.stage.tierNumber} • {userStageDetails.stage.name} League
                </span>
                <span className="text-[#E3DFF5]">•</span>
                <span className="px-2.5 py-0.5 rounded-lg bg-surface text-ink border border-line text-caption font-black whitespace-nowrap">
                  {userStageDetails.substage.substageName}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-white font-display flex flex-wrap items-center gap-2 tabular-nums">
                <span>Rank #<AnimatedNumber value={currentUserEntry.rank} /> in Division</span>
                <span className="text-xs font-black px-2.5 py-0.5 rounded-lg bg-[#0D2E23] text-emerald-300 border border-[#34B88A] whitespace-nowrap">
                  {currentUserEntry.rank <= userStageDetails.stage.promotionTopCount ? 'Promotion Zone 🚀' : 'Safe Zone 🛡️'}
                </span>
              </h3>
              <p className="text-xs text-[#E3DFF5] font-medium mb-1.5">
                {currentUserEntry.rank <= userStageDetails.stage.promotionTopCount
                  ? `Top ${userStageDetails.stage.promotionTopCount} finish! Weekly promotion to ${nextSubstageInfo?.substageName || 'next level'} is ready.`
                  : `Finish in top ${userStageDetails.stage.promotionTopCount} by weekly reset to earn promotion.`}
              </p>
              {currentUserEntry.rank <= userStageDetails.stage.promotionTopCount && nextSubstageInfo && (
                <div>
                  <button
                    onClick={handleClaimWeeklyPromotion}
                    disabled={promotionClaimed}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-[#0D2E23] disabled:text-emerald-300 disabled:border-[#1E6F54] disabled:cursor-not-allowed text-white border border-[#1E6F54] text-xs font-black transition-all cursor-pointer inline-flex items-center gap-1.5 promo-shimmer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{promotionClaimed ? 'Promoted Successfully! 🎉' : `Claim Promotion ➔ ${nextSubstageInfo.substageName}`}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end border-t-2 md:border-t-0 border-[#3D3670] dark:border-line pt-3 md:pt-0">
            {/* Streak Indicator */}
            <div className="text-center px-3 py-1.5 rounded-xl bg-[#2A2452] dark:bg-subtle border border-[#463E80] dark:border-line">
              <div className="text-caption text-[#E2E0F0] font-bold uppercase tracking-wider">Active Streak</div>
              <div className="text-sm font-black text-orange-400 flex items-center justify-center gap-1 mt-0.5 tabular-nums">
                <Flame className={`w-4 h-4 fill-orange-500 text-orange-500 ${(currentUserEntry?.streakDays ?? effectiveUserStreak) > 0 ? 'streak-flame-live' : ''}`} />
                <span><AnimatedNumber value={currentUserEntry?.streakDays ?? effectiveUserStreak} suffix=" Days" /></span>
              </div>
            </div>

            {/* Weekly Countdown */}
            <div className="text-center px-3 py-1.5 rounded-xl bg-[#2A2452] dark:bg-subtle border border-[#463E80] dark:border-line">
              <div className="text-caption text-[#E2E0F0] font-bold uppercase tracking-wider flex items-center justify-center gap-1">
                <Clock className="w-3 h-3 text-[#C7C2FF]" />
                <span>Reset Cutoff</span>
              </div>
              <div className="text-sm font-mono font-black text-amber-300 mt-0.5 tabular-nums">
                {countdown.days}d {countdown.hours}h {countdown.minutes}m
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* 3. Control Bar: Timeframe Switcher + Subject Filter + Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-surface p-2.5 rounded-2xl border border-line">
        {/* Timeframe Tabs with smooth sliding pill */}
        <div role="tablist" aria-label="Leaderboard timeframe" className="flex bg-subtle border border-line p-1 rounded-xl overflow-x-auto no-scrollbar gap-1">
          {TIMEFRAME_OPTIONS.map((tf) => {
            const isActive = activeTimeframe === tf.id;
            return (
              <button
                key={tf.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTimeframeChange(tf.id)}
                title={tf.description}
                className={`relative min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`lb-tf-${timeframeLayoutId}`}
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-action elev-1"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {tf.icon}
                  <span>{tf.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Filter & Search Controls */}
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {/* Subject Filter Dropdown */}
          <div className="relative">
            <select
              value={activeSubject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              aria-label="Filter rankings by subject"
              className="min-h-[44px] text-xs font-semibold py-2 pl-3.5 pr-8 rounded-xl bg-subtle dark:bg-canvas border border-line text-ink cursor-pointer appearance-none"
            >
              {SUBJECT_OPTIONS.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.label}
                </option>
              ))}
            </select>
            <Filter className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
          </div>

          {/* Search Scholar Input */}
          {showSearch && (
            <div className="relative flex-1 min-w-[min(100%,10rem)] sm:max-w-52">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
              <input
                type="text"
                placeholder="Search scholars..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search scholars"
                className="w-full min-h-[44px] pl-8.5 pr-3 py-2 text-xs rounded-xl bg-subtle dark:bg-canvas border border-line text-ink placeholder-[#5F5A88] dark:placeholder-[#9494A3]"
              />
            </div>
          )}
        </div>
      </div>

      {/* 4. 10 Ordered Stage Filter Tabs (Horizontal Scrollable) */}
      <div role="tablist" aria-label="Filter by stage" className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
        <button
          role="tab"
          aria-selected={selectedStageFilter === 'all'}
          onClick={() => setSelectedStageFilter('all')}
          className={`relative min-h-[44px] px-3.5 py-2 rounded-xl border font-bold whitespace-nowrap transition-colors cursor-pointer ${
            selectedStageFilter === 'all'
              ? 'text-white border-[#191536] dark:border-action'
              : 'bg-surface text-ink-soft border-line hover:border-brand'
          }`}
        >
          {selectedStageFilter === 'all' && (
            <motion.span
              layoutId={`lb-stage-${stageLayoutId}`}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="absolute inset-0 rounded-xl bg-[#191536] dark:bg-action"
            />
          )}
          <span className="relative z-10">All Stages (30 Divisions)</span>
        </button>

        {LEADERBOARD_STAGES.map((st) => {
          const isSelected = selectedStageFilter === st.id;
          return (
            <button
              key={st.id}
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedStageFilter(st.id)}
              className={`relative min-h-[44px] px-3 py-2 rounded-xl border font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                isSelected
                  ? 'text-white border-action'
                  : 'bg-surface text-ink-soft border-line hover:border-brand'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId={`lb-stage-${stageLayoutId}`}
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-action"
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <span>{st.badgeEmoji}</span>
                <span>{st.name}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* 5. Top 3 Visual Podium (staggered rise-in + shimmer crown) */}
      {showPodium && !compact && !searchQuery && selectedStageFilter === 'all' && topThree.length >= 3 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
          {/* Rank 2 (Silver) */}
          <motion.div
            key={`pod-2-${topThree[1].userId}`}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.08 }}
            className="order-2 md:order-1 podium-entry"
          >
          <Card
            variant={topThree[1].isCurrentUser ? 'elevated' : 'bordered'}
            padding="md"
            className={`flex flex-col items-center text-center relative overflow-hidden border elev-1 transition-colors h-full ${
              topThree[1].isCurrentUser
                ? 'border-brand bg-tint dark:bg-hover'
                : 'border-line bg-subtle'
            }`}
          >
            <div className="absolute top-3 left-3">{getRankBadge(2)}</div>
            <div className="mt-4 mb-2">
              <Avatar src={topThree[1].avatarUrl} name={topThree[1].displayName} size="lg" />
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-ink truncate max-w-full mb-1">
              {topThree[1].displayName} {topThree[1].isCurrentUser && '(You)'}
            </h4>
            <div className="flex items-center gap-1.5 mb-2 tabular-nums">
              <span className="text-caption text-ink-muted font-semibold">
                Level {topThree[1].level}
              </span>
              <span className="text-[#E4E2F2] dark:text-[#2A2A36]">•</span>
              <span className="text-caption font-bold text-orange-600 dark:text-orange-400 flex items-center gap-0.5">
                <Flame className="w-3 h-3 fill-orange-500 streak-flame-live" />
                {topThree[1].streak ?? topThree[1].streakDays ?? 1}d streak
              </span>
            </div>
            <div className="w-full py-1.5 px-3 rounded-xl bg-tint dark:bg-hover border border-line text-ink font-black text-xs tabular-nums">
              {topThree[1].xp.toLocaleString()} XP
            </div>
          </Card>
          </motion.div>

          {/* Rank 1 (Gold - Elevated Champion) */}
          <motion.div
            key={`pod-1-${topThree[0].userId}`}
            initial={{ opacity: 0, y: 28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            className="order-1 md:order-2 md:-translate-y-2 podium-entry"
          >
          <Card
            variant="elevated"
            padding="md"
            className={`flex flex-col items-center text-center relative overflow-hidden border transition-colors elev-1 promo-shimmer h-full ${
              topThree[0].isCurrentUser
                ? 'border-brand bg-tint dark:bg-hover'
                : 'border-[#E6B84D] dark:border-[#996B15] bg-[#FFF0C7] dark:bg-[#2F2107]'
            }`}
          >
            <div className="absolute top-3 left-3">{getRankBadge(1)}</div>
            <div className="absolute top-3 right-3 text-amber-600 dark:text-amber-400">
              <Crown className="w-5 h-5 fill-amber-400 trophy-float" />
            </div>
            <div className="mt-2 mb-2 relative">
              <Avatar src={topThree[0].avatarUrl} name={topThree[0].displayName} size="xl" />
              <div className="absolute -bottom-1 -right-1 p-1 rounded-full bg-amber-400 text-ink border border-[#996B15]">
                <Star className="w-3 h-3 fill-[#191536]" />
              </div>
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-surface border border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300 font-extrabold text-caption uppercase tracking-wider mb-1 whitespace-nowrap">
              Cohort Leader
            </div>
            <h4 className="text-sm sm:text-base font-black text-ink truncate max-w-full mb-1">
              {topThree[0].displayName} {topThree[0].isCurrentUser && '(You)'}
            </h4>
            <div className="flex items-center gap-1.5 mb-2 tabular-nums">
              <span className="text-xs text-ink-soft font-semibold">
                Level {topThree[0].level}
              </span>
              <span className="text-[#E4E2F2] dark:text-[#2A2A36]">•</span>
              <span className="text-xs font-bold text-orange-600 dark:text-orange-400 flex items-center gap-0.5">
                <Flame className="w-3.5 h-3.5 fill-orange-500 streak-flame-live" />
                {topThree[0].streak ?? topThree[0].streakDays ?? 1}d Streak
              </span>
            </div>
            <div className="w-full py-2 px-3 rounded-xl bg-amber-400 text-ink border border-[#996B15] font-black text-sm tabular-nums">
              {topThree[0].xp.toLocaleString()} XP
            </div>
          </Card>
          </motion.div>

          {/* Rank 3 (Bronze) */}
          <motion.div
            key={`pod-3-${topThree[2].userId}`}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.14 }}
            className="order-3 podium-entry"
          >
          <Card
            variant={topThree[2].isCurrentUser ? 'elevated' : 'bordered'}
            padding="md"
            className={`flex flex-col items-center text-center relative overflow-hidden border elev-1 transition-colors h-full ${
              topThree[2].isCurrentUser
                ? 'border-brand bg-tint dark:bg-hover'
                : 'border-line bg-subtle'
            }`}
          >
            <div className="absolute top-3 left-3">{getRankBadge(3)}</div>
            <div className="mt-4 mb-2">
              <Avatar src={topThree[2].avatarUrl} name={topThree[2].displayName} size="lg" />
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-ink truncate max-w-full mb-1">
              {topThree[2].displayName} {topThree[2].isCurrentUser && '(You)'}
            </h4>
            <div className="flex items-center gap-1.5 mb-2 tabular-nums">
              <span className="text-caption text-ink-muted font-semibold">
                Level {topThree[2].level}
              </span>
              <span className="text-[#E4E2F2] dark:text-[#2A2A36]">•</span>
              <span className="text-caption font-bold text-orange-600 dark:text-orange-400 flex items-center gap-0.5">
                <Flame className="w-3 h-3 fill-orange-500 streak-flame-live" />
                {topThree[2].streak ?? topThree[2].streakDays ?? 1}d streak
              </span>
            </div>
            <div className="w-full py-1.5 px-3 rounded-xl bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300 font-black text-xs tabular-nums">
              {topThree[2].xp.toLocaleString()} XP
            </div>
          </Card>
          </motion.div>
        </div>
      )}

      {/* 6. Main Leaderboard List Card */}
      <Card variant="elevated" padding="none" className="overflow-hidden border">
        {/* List Table Header */}
        <div className="grid grid-cols-12 gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 bg-subtle border-b border-line text-caption sm:text-caption font-bold text-ink-muted uppercase tracking-wider select-none">
          <div className="col-span-2 sm:col-span-1 text-center">Rank</div>
          <div className="col-span-6 sm:col-span-4 md:col-span-5">Scholar</div>
          <div className="hidden sm:block sm:col-span-3 md:col-span-3 text-left">Division &amp; Zone</div>
          <div className="hidden md:block md:col-span-1 text-center">Streak</div>
          <div className="col-span-4 sm:col-span-4 md:col-span-2 text-right">XP</div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="p-4 sm:p-6">
            <ScreenSkeleton rows={compact ? 2 : 4} />
          </div>
        )}

        {/* Error State */}
        {!isLoading && error && (
          <div className="p-4 sm:p-6">
            <EmptyState
              variant="error"
              title="Could not load rankings"
              description={error}
              action={
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => fetchLeaderboard(true)}
                  leftIcon={<RefreshCw className="w-4 h-4" />}
                >
                  Retry
                </Button>
              }
            />
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && filteredEntries.length === 0 && (
          <EmptyState
            icon={<Trophy className="w-6 h-6" />}
            title="No scholars found"
            description={searchQuery ? `No scholars matching "${searchQuery}".` : 'No scholars found in this division.'}
            actionLabel={searchQuery ? 'Clear search' : undefined}
            onAction={searchQuery ? () => setSearchQuery('') : undefined}
          />
        )}

        {/* Leaderboard Rows (layout glide + promotion delta badges) */}
        {!isLoading && !error && filteredEntries.length > 0 && (
          <motion.div
            key={`${activeTimeframe}-${activeSubject}-${selectedStageFilter}`}
            initial={{ opacity: 0.4, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="divide-y-2 divide-[#EDEDF8] dark:divide-[#2A2A36]"
          >
            <AnimatePresence initial={false}>
            {filteredEntries.map((scholar: any, idx: number) => {
              const isUser = scholar.isCurrentUser;
              const scholarStreak = scholar.streak ?? scholar.streakDays ?? (isUser ? (currentUserEntry?.streakDays ?? effectiveUserStreak) : 1);
              const stageInfo = calculateStageFromXp(scholar.xp);
              const promoInfo = getPromotionZoneInfo(scholar.rank, rawEntries.length, stageInfo.stage.id);
              const delta = rankDeltas[scholar.userId] || 0;
              const promoted = delta > 0;

              return (
                <motion.div
                  layout
                  key={scholar.userId}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{
                    layout: { type: 'spring', stiffness: 360, damping: 32 },
                    opacity: { duration: 0.2 },
                    delay: Math.min(idx * 0.025, 0.2),
                  }}
                  onClick={() => onSelectScholar && onSelectScholar(scholar)}
                  className={`grid grid-cols-12 gap-1.5 sm:gap-2 items-center px-3 sm:px-4 py-2.5 sm:py-3 transition-colors ${
                    promoted ? 'row-promo-glow' : ''
                  } ${
                    isUser
                      ? 'bg-tint dark:bg-hover font-medium'
                      : 'hover:bg-subtle'
                  } ${onSelectScholar ? 'cursor-pointer' : ''}`}
                >
                  {/* Rank Column */}
                  <div className="col-span-2 sm:col-span-1 flex flex-col items-center justify-center gap-0.5">
                    {getRankBadge(scholar.rank)}
                    {delta !== 0 && (
                      <span
                        className={`rank-rise inline-flex items-center gap-0.5 text-[10px] font-black tabular-nums ${
                          promoted
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-500 dark:text-rose-400'
                        }`}
                      >
                        <ArrowUp className={`w-2.5 h-2.5 ${promoted ? '' : 'rotate-180'}`} />
                        {Math.abs(delta)}
                      </span>
                    )}
                  </div>

                  {/* Scholar Identity */}
                  <div className="col-span-6 sm:col-span-4 md:col-span-5 flex items-center gap-2.5 min-w-0">
                    <Avatar
                      src={scholar.avatarUrl}
                      name={scholar.displayName}
                      size="sm"
                      className="shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-ink truncate">
                          {scholar.displayName}
                        </span>
                        {isUser && (
                          <Badge variant="primary" size="sm">
                            You
                          </Badge>
                        )}
                        {/* Stage Badge */}
                        <span
                          className={`flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-caption font-bold border whitespace-nowrap ${stageInfo.substage.colorScheme.badgeBg} ${stageInfo.substage.colorScheme.badgeText} ${stageInfo.substage.colorScheme.border}`}
                          title={stageInfo.substage.substageName}
                        >
                          {stageInfo.stage.badgeEmoji}
                          {stageInfo.substage.substageName}
                        </span>
                      </div>

                      {/* Division Pill & 0 XP Indicator */}
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {scholar.xp === 0 && (
                          <span className="px-1.5 py-0.5 rounded-lg text-caption font-bold bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-300 border border-[#34B88A] dark:border-[#1E6F54] tabular-nums">
                            0 XP
                          </span>
                        )}
                        {promoInfo.zone !== 'safe' && (
                          <span className={`px-1.5 py-0.5 rounded-lg text-caption font-bold border whitespace-nowrap ${promoInfo.badgeBg} ${promoInfo.badgeText} ${promoInfo.border}`}>
                            {promoInfo.label}
                          </span>
                        )}
                        <span className="sm:hidden text-[#E4E2F2] dark:text-[#2A2A36]">•</span>
                        <span className="sm:hidden text-caption text-orange-600 dark:text-orange-400 font-bold flex items-center gap-0.5 tabular-nums">
                          <Flame className={`w-2.5 h-2.5 fill-orange-500 ${scholarStreak > 0 ? 'streak-flame-live' : ''}`} />
                          {scholarStreak}d
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Division & Weekly Promotion Zone Tag */}
                  <div className="hidden sm:flex sm:col-span-3 md:col-span-3 items-center gap-2">
                    <span className={`text-caption font-bold px-2 py-0.5 rounded-lg border whitespace-nowrap ${promoInfo.badgeBg} ${promoInfo.badgeText} ${promoInfo.border}`}>
                      {promoInfo.label}
                    </span>
                  </div>

                  {/* Streak Column (Clean, verified streak with animated fire icon) */}
                  <div className="hidden md:flex md:col-span-1 items-center justify-center">
                    <span className="text-xs font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1 tabular-nums">
                      <Flame className={`w-3.5 h-3.5 fill-orange-500 text-orange-500 ${scholarStreak > 0 ? 'streak-flame-live' : ''}`} />
                      <span>{scholarStreak}d</span>
                    </span>
                  </div>

                  {/* XP Readout */}
                  <div className="col-span-4 sm:col-span-4 md:col-span-2 text-right tabular-nums">
                    <div className="inline-flex items-center gap-1 font-black text-xs sm:text-sm text-amber-700 dark:text-amber-400">
                      <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      <AnimatedNumber value={scholar.xp} />
                      <span className="text-caption font-bold text-ink-muted">XP</span>
                    </div>
                    {scholar.xp === 0 && (
                      <div className="text-caption font-semibold text-ink-muted">
                        0 XP Active
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Footer info strip */}
        <div className="p-3 bg-subtle border-t border-line flex flex-col sm:flex-row items-center justify-between gap-2 text-caption text-ink-muted">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Weekly League Promotions recalculate every Sunday at midnight UTC.</span>
          </div>
          <span className="font-semibold tabular-nums">
            Showing {filteredEntries.length} of {rawEntries.length} scholars
          </span>
        </div>
      </Card>

      {/* Privacy & Firebase Automation Notice Banner */}
      {showPrivacyNotice && (
        <div className="p-4 rounded-2xl bg-tint dark:bg-hover border border-tint-strong dark:border-line elev-1 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-brand-text shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <h5 className="font-bold text-ink flex flex-wrap items-center gap-2">
                <span>Firebase Console Real-Time Sync & Permanent Leaderboard</span>
                <span className="px-2 py-0.5 rounded-lg bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-emerald-800 dark:text-emerald-300 text-caption font-black uppercase whitespace-nowrap">
                  Connected
                </span>
              </h5>
              <p className="text-ink-soft text-caption leading-relaxed max-w-2xl">
                All registered learner accounts (including 0 XP learners) remain on the leaderboard permanently with live Firebase sync. Student email addresses and private credentials are never publicly displayed or exposed on the leaderboard.
              </p>
            </div>
          </div>

          {onNavigateToPrivacySettings && (
            <Button
              variant="outline"
              size="sm"
              onClick={onNavigateToPrivacySettings}
              className="text-xs shrink-0 self-start sm:self-auto"
            >
              Privacy Settings
            </Button>
          )}
        </div>
      )}

      {/* 7. Modal showing all 10 Stages & 30 Substages */}
      <StagesLadderModal
        isOpen={isStagesModalOpen}
        onClose={() => setIsStagesModalOpen(false)}
        currentUserXp={currentUserEntry?.xp ?? 450}
        currentUserStreak={effectiveUserStreak}
      />

      {/* 8. Celebration modal for rank-ups & league promotions */}
      <PromotionCelebrationModal
        promotion={promotionCelebration}
        onClose={() => setPromotionCelebration(null)}
      />
    </div>
  );
};
