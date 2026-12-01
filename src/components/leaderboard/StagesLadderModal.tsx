import React from 'react';
import {
  X,
  Trophy,
  ArrowUp,
  Shield,
  Clock,
  Sparkles,
  ChevronRight,
  Flame,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  LEADERBOARD_STAGES,
  LeaderboardStage,
  LeaderboardSubstage,
  calculateStageFromXp,
  getWeeklyResetCountdown,
} from './stagesConfig';
import { Button } from '../ui/Button';

interface StagesLadderModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserXp: number;
  currentUserStreak: number;
}

export const StagesLadderModal: React.FC<StagesLadderModalProps> = ({
  isOpen,
  onClose,
  currentUserXp,
  currentUserStreak,
}) => {
  if (!isOpen) return null;

  const currentInfo = calculateStageFromXp(currentUserXp);
  const countdown = getWeeklyResetCountdown();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#16132A] dark:bg-[#050507] animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] overflow-hidden">
        {/* Header Banner */}
        <div className="p-5 sm:p-6 bg-[#191536] dark:bg-[#111114] text-white flex items-start justify-between border-b-2 border-[#4737C9] dark:border-[#2C2C38]">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#6C5CE7] border-2 border-[#4737C9] text-xs font-black text-white whitespace-nowrap">
              <Trophy className="w-3.5 h-3.5 text-[#FFB84D]" />
              <span>10 Stages &amp; 30 Substage Divisions</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-display tracking-tight text-white flex items-center gap-2">
              Competitive League Hierarchy
            </h2>
            <p className="text-xs sm:text-sm text-[#E2E0F0] max-w-xl font-medium">
              Explore illustrative XP-based stages and divisions (III ➔ II ➔ I). Automatic weekly promotions are not implemented.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#ECE8FF] hover:text-white rounded-xl border-2 border-transparent hover:border-[#A99DF5] hover:bg-[#362E69] dark:hover:bg-[#1E1E26] cursor-pointer transition-colors"
            aria-label="Close stages ladder"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current User Status Capsule & Weekly Promotion Rules */}
        <div className="p-4 sm:p-5 bg-[#ECE8FF] dark:bg-[#1E1E26] border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 w-full sm:w-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15] flex items-center justify-center text-xl shrink-0">
              {currentInfo.stage.badgeEmoji}
            </div>
            <div>
              <div className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] flex items-center gap-1.5 tabular-nums">
                <span>Your Current Standing</span>
                <span>•</span>
                <span className="text-orange-600 dark:text-orange-400 font-bold flex items-center gap-0.5">
                  <Flame className="w-3 h-3 fill-orange-500" />
                  {currentUserStreak}d streak
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-[#191536] dark:text-[#FFFFFF] font-display">
                {currentInfo.substage.substageName} ({currentInfo.stage.name} League)
              </h3>
              <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                {currentUserXp.toLocaleString()} XP • {currentInfo.nextSubstage ? `${(currentInfo.nextSubstage.minXp - currentUserXp).toLocaleString()} XP to ${currentInfo.nextSubstage.substageName}` : 'Max Tier Achieved'}
              </p>
            </div>
          </div>

          {/* Weekly Countdown */}
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shrink-0 w-full sm:w-auto justify-between sm:justify-start">
            <div className="flex items-center gap-2 text-xs font-bold text-[#191536] dark:text-[#E2E0F0]">
              <Clock className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
              <span>Weekly Promotion Cutoff:</span>
            </div>
            <span className="font-mono font-black text-xs sm:text-sm text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
              {countdown.days}d {countdown.hours}h {countdown.minutes}m
            </span>
          </div>
        </div>

        {/* Promotion Rules Legend */}
        <div className="px-5 py-3 bg-[#F7F5FF] dark:bg-[#18181F] border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">Regular Leagues (Tiers 1–6):</span>
            <span className="text-[#48436E] dark:text-[#B8B8C6]">Top 10 Advance Weekly 🚀</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CE7] dark:bg-[#CCFF00]" />
            <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">Elite Leagues (Tiers 7–10):</span>
            <span className="text-[#48436E] dark:text-[#B8B8C6]">Top 3 Advance Weekly 👑</span>
          </div>
        </div>

        {/* Scrollable Stage Ladder (Ordered 1 to 10 with 3 substages each) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {LEADERBOARD_STAGES.map((stage) => {
            const isUserCurrentStage = currentInfo.stage.id === stage.id;

            return (
              <div
                key={stage.id}
                className={`p-4 sm:p-5 rounded-2xl border-2 transition-colors shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] ${
                  isUserCurrentStage
                    ? 'bg-[#ECE8FF] dark:bg-[#1E1E26] border-[#6C5CE7] dark:border-[#CCFF00]'
                    : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#A99DF5] dark:hover:border-[#4A4A5E]'
                }`}
              >
                {/* Stage Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38]">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{stage.badgeEmoji}</span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] tabular-nums whitespace-nowrap">
                          Tier {stage.tierNumber} of 10
                        </span>
                        <h4 className="text-base sm:text-lg font-black text-[#191536] dark:text-[#FFFFFF] font-display">
                          {stage.name} League
                        </h4>
                        {isUserCurrentStage && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
                            You Are Here
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-0.5">
                        {stage.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs self-start sm:self-auto">
                    <span className={`px-2.5 py-1 rounded-lg font-bold border-2 whitespace-nowrap tabular-nums ${
                      stage.promotionTopCount === 10
                        ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-300 border-[#34B88A] dark:border-[#1E6F54]'
                        : 'bg-[#ECE8FF] dark:bg-[#1E1E26] text-[#4737C9] dark:text-[#CCFF00] border-[#A99DF5] dark:border-[#5547B8]'
                    }`}>
                      Top {stage.promotionTopCount} Promoted Weekly
                    </span>
                  </div>
                </div>

                {/* 3 Substages (Divisions III, II, I) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3.5">
                  {stage.substages.map((substage) => {
                    const isUserCurrentSubstage = currentInfo.substage.id === substage.id;

                    return (
                      <div
                        key={substage.id}
                        className={`p-3.5 rounded-xl border-2 flex flex-col justify-between space-y-2.5 ${
                          isUserCurrentSubstage
                            ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#4737C9] dark:border-[#99BF00]'
                            : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#E2E0F0]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-black px-2 py-0.5 rounded-lg border-2 whitespace-nowrap ${
                            isUserCurrentSubstage
                              ? 'bg-[#4737C9] dark:bg-[#09090B] text-white dark:text-[#CCFF00] border-[#A99DF5] dark:border-[#09090B]'
                              : 'bg-[#FFFFFF] dark:bg-[#111114] text-[#191536] dark:text-[#FFFFFF] border-[#C8BFEB] dark:border-[#2C2C38]'
                          }`}>
                            Division {substage.division}
                          </span>
                          <span className={`text-[10px] font-mono tabular-nums ${
                            isUserCurrentSubstage ? 'text-[#ECE8FF] dark:text-[#09090B] font-bold' : 'text-[#5F5A88] dark:text-[#9494A3]'
                          }`}>
                            Rank {substage.levelOrder}/30
                          </span>
                        </div>

                        <div>
                          <div className="text-sm font-black">
                            {substage.substageName}
                          </div>
                          <div className={`text-[11px] font-medium tabular-nums ${
                            isUserCurrentSubstage ? 'text-[#ECE8FF] dark:text-[#09090B]' : 'text-[#48436E] dark:text-[#B8B8C6]'
                          }`}>
                            {substage.maxXp > 900000
                              ? `${substage.minXp.toLocaleString()}+ XP`
                              : `${substage.minXp.toLocaleString()} – ${substage.maxXp.toLocaleString()} XP`}
                          </div>
                        </div>

                        <div className={`pt-2 border-t-2 text-[10px] flex items-center justify-between tabular-nums ${
                          isUserCurrentSubstage
                            ? 'border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] font-bold'
                            : 'border-[#C8BFEB] dark:border-[#2C2C38] text-[#5F5A88] dark:text-[#9494A3]'
                        }`}>
                          <span>Cutoff: Top {substage.promotionCutoffRank}</span>
                          {isUserCurrentSubstage && (
                            <span className="flex items-center gap-1 bg-[#FFFFFF] dark:bg-[#09090B] text-[#191536] dark:text-[#CCFF00] px-2 py-0.5 rounded-lg border-2 border-[#4737C9] dark:border-[#99BF00] font-black text-[9px] whitespace-nowrap">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              Active
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#F7F5FF] dark:bg-[#18181F] border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
            Promotion cutoffs shown here are illustrative; automatic promotions and division updates are not currently implemented.
          </span>
          <Button variant="primary" onClick={onClose} size="sm">
            Close Ladder
          </Button>
        </div>
      </div>
    </div>
  );
};
