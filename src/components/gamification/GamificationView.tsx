import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  Zap,
  Flame,
  Trophy,
  Lock,
  CheckCircle2,
  Sparkles,
  Target,
  Palette,
  UserCheck,
  Clock,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SEED_BADGES } from '../../data/seedData';
import { calculateLevelFromXp } from '../../types/auth';
import { Leaderboard } from '../leaderboard/Leaderboard';
import { loadUserStreak, StreakData } from '../../utils/streakManager';
import { StreakHeatmapCard } from '../dashboard/StreakHeatmapCard';
import { GamificationClient, GamificationSummaryResponse } from '../../services/gamificationClient';
import { emitRewardToast } from '../common/LevelUpModal';
import type { QuestionBankItem } from '../../types/curriculum';
import { FormattedMathText } from '../common/FormattedMathText';

type MysteryQuestion = Omit<QuestionBankItem, 'correctAnswer' | 'explanation' | 'stepByStepSolution'>;

export const GamificationView: React.FC = () => {
  const { user, gamification, isAuthenticated, refreshUserData } = useAuth();
  const [streakData, setStreakData] = useState<StreakData>(() =>
    loadUserStreak(user?.id || 'default_user')
  );
  const [summary, setSummary] = useState<GamificationSummaryResponse | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Mystery Challenge Modal State
  const [mysteryModalOpen, setMysteryModalOpen] = useState(false);
  const [mysteryId, setMysteryId] = useState('');
  const [mysteryQuestions, setMysteryQuestions] = useState<MysteryQuestion[]>([]);
  const [mysteryAnswers, setMysteryAnswers] = useState<Record<string, any>>({});
  const [mysteryResult, setMysteryResult] = useState<{
    correct: number;
    total: number;
    xpAwarded: number;
    alreadyCompleted: boolean;
  } | null>(null);
  const [mysteryError, setMysteryError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    if (!isAuthenticated) {
      setSummary(null);
      return;
    }
    try {
      const data = await GamificationClient.getSummary();
      setSummary(data);
    } catch {
      setSummary(null);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const refresh = () => setStreakData(loadUserStreak(user?.id || 'default_user'));
    refresh();
    window.addEventListener('learnco_streak_updated', refresh);
    return () => window.removeEventListener('learnco_streak_updated', refresh);
  }, [user?.id]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, gamification?.xp]);

  const xp = summary?.gamification?.xp ?? gamification?.xp ?? 0;
  const currentStreak = Math.max(
    streakData.currentStreak || 0,
    summary?.gamification?.currentStreak ?? gamification?.currentStreak ?? 0
  );
  const longestStreak = Math.max(
    streakData.longestStreak || 0,
    summary?.gamification?.longestStreak ?? gamification?.longestStreak ?? 0,
    currentStreak
  );

  const levelInfo = calculateLevelFromXp(xp);
  const currentTier =
    levelInfo.level >= 5
      ? 'Master Scholar'
      : levelInfo.level >= 3
      ? 'Gold Scholar'
      : levelInfo.level >= 2
      ? 'Silver Scholar'
      : 'Bronze Scholar';

  const evaluatedSeedBadges = React.useMemo(
    () =>
      SEED_BADGES.map((badge) => {
        const unlocked =
          badge.id === 'badge-streak-3'
            ? longestStreak >= 3 || currentStreak >= 3
            : badge.id === 'badge-streak-7'
            ? longestStreak >= 7 || currentStreak >= 7
            : false;
        return { ...badge, unlocked, unlockedAt: unlocked ? 'Earned' : undefined };
      }),
    [currentStreak, longestStreak]
  );

  const handleClaimMission = async (missionId: string) => {
    setBusyId(missionId);
    try {
      const res = await GamificationClient.claimMission(missionId);
      setSummary(res.summary);
      emitRewardToast({
        title: 'Mission Reward Claimed',
        xpAmount: res.awarded,
        subtitle: `Total XP: ${res.xp.toLocaleString()} XP · Level ${res.level}`,
      });
      await refreshUserData?.();
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Could not claim mission' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSelectAvatar = async (avatarId: string) => {
    setBusyId(avatarId);
    try {
      await GamificationClient.selectAvatar(avatarId);
      await loadSummary();
      await refreshUserData?.();
      emitRewardToast({ title: 'Avatar Equipped', subtitle: 'Your scholar avatar has been updated.' });
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Avatar locked' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSelectTheme = async (themeId: string) => {
    setBusyId(themeId);
    try {
      await GamificationClient.selectTheme(themeId);
      await loadSummary();
      await refreshUserData?.();
      emitRewardToast({ title: 'Study Theme Applied', subtitle: 'Palette updated across the platform.' });
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Theme locked' });
    } finally {
      setBusyId(null);
    }
  };

  const handleStartMystery = async () => {
    setMysteryError(null);
    setMysteryResult(null);
    setMysteryAnswers({});
    setBusyId('mystery');
    try {
      const data = await GamificationClient.startMysteryChallenge();
      setMysteryId(data.challengeId);
      setMysteryQuestions(data.questions || []);
      setMysteryModalOpen(true);
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Could not launch Mystery Challenge' });
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitMystery = async () => {
    setBusyId('mystery-submit');
    setMysteryError(null);
    try {
      const res = await GamificationClient.submitMysteryChallenge(mysteryId, mysteryAnswers);
      setMysteryResult({
        correct: res.correct,
        total: res.total,
        xpAwarded: res.xpAwarded,
        alreadyCompleted: Boolean(res.alreadyCompleted),
      });
      if (res.xpAwarded > 0) {
        emitRewardToast({
          title: 'Mystery Challenge Complete!',
          xpAmount: res.xpAwarded,
          subtitle: `${res.correct}/${res.total} solved correctly.`,
        });
      }
      await loadSummary();
      await refreshUserData?.();
    } catch (err: any) {
      setMysteryError(err?.message || 'Submission failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 animate-in fade-in duration-200 pb-12">
      {/* Compact Header & Key Metrics */}
      <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] p-4 sm:p-5 space-y-3.5 elev-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#6C5CE7] dark:text-[#A89CF7]">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>XP &amp; Progression · {currentTier}</span>
            </div>
            <h1 className="text-lg sm:text-2xl font-black text-[#191536] dark:text-[#FFFFFF] font-display">
              Scholar Progression &amp; Leaderboard
            </h1>
            <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
              {summary
                ? 'Server-verified XP, achievement badges, daily/weekly missions, mystery challenges, avatars, and themes.'
                : 'This device shows local activity points plus server practice XP. The leaderboard uses server scores; older awards may be unverified.'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 tabular-nums">
            <div className="px-3 py-2 rounded-xl bg-[#F5F5FB] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#FFB84D] fill-[#FFB84D]" />
              <div>
                <span className="text-[10px] font-bold text-[#48436E] dark:text-[#B8B8C6] block">Total XP</span>
                <span className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">{xp} XP</span>
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl bg-[#F5F5FB] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#FFB84D] fill-[#FFB84D]" />
              <div>
                <span className="text-[10px] font-bold text-[#48436E] dark:text-[#B8B8C6] block">Streak</span>
                <span className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">{currentStreak} Days</span>
              </div>
            </div>
          </div>
        </div>

        {/* Level Progress Strip */}
        <div className="pt-3 border-t border-[#E4E2F2] dark:border-[#2A2A36] space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
            <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">
              Level {levelInfo.level} · {levelInfo.xpRemainingToNextLevel} XP to Level {levelInfo.level + 1}
            </span>
            <span className="font-black text-[#6C5CE7] dark:text-[#A89CF7]">{levelInfo.progressPercent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#ECECF6] dark:bg-[#1B1B22] overflow-hidden">
            <div
              className="h-full bg-[#6C5CE7] rounded-full transition-all duration-300"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
            <span>Range: {levelInfo.currentLevelMinXp}–{levelInfo.nextLevelMinXp} XP</span>
            <span>Best Streak: {longestStreak}d</span>
            <span>Daily Practice: {summary?.gamification?.dailyQuestionsSolvedToday ?? gamification?.dailyQuestionsSolvedToday ?? 0} / 25</span>
          </div>
        </div>
      </div>

      {/* Daily Missions, Weekly Challenges & Daily Mystery Challenge (Server-Verified) */}
      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          <div className="lg:col-span-8 rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] p-4 sm:p-5 space-y-3 elev-1">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#6C5CE7]" />
                <span>Daily Missions &amp; Weekly Challenges</span>
              </h2>
              <span className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                {summary.missions.filter((m) => m.claimed).length} / {summary.missions.length} Claimed
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {summary.missions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-[#F5F5FB] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="uppercase tracking-wider text-[#6C5CE7] dark:text-[#CCFF00]">
                          {m.scope} Mission
                        </span>
                        <span className="font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                          +{m.xpReward} XP
                        </span>
                      </div>
                      <h3 className="text-xs font-bold text-[#191536] dark:text-white">{m.title}</h3>
                      <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6]">{m.description}</p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#48436E] dark:text-[#B8B8C6]">
                        <span>Progress</span>
                        <span>{m.progress} / {m.target}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#E4E2F2] dark:bg-[#2A2A36] overflow-hidden">
                        <div className="h-full bg-[#6C5CE7] dark:bg-[#CCFF00]" style={{ width: `${pct}%` }} />
                      </div>
                      {m.claimed ? (
                        <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Claimed</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!m.completed || busyId === m.id}
                          onClick={() => handleClaimMission(m.id)}
                          className="w-full min-h-[38px] rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
                        >
                          {busyId === m.id ? 'Claiming...' : m.completed ? `Claim +${m.xpReward} XP` : 'In Progress'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daily Mystery Challenge */}
          <div className="lg:col-span-4 rounded-2xl bg-[#191536] dark:bg-[#141419] border border-[#6C5CE7] dark:border-[#2A2A36] text-white p-5 flex flex-col justify-between gap-4 elev-1">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#CCFF00]">
                <Sparkles className="w-4 h-4" />
                <span>Daily Surprise · +{summary.mysteryChallenge.bonusXp} XP</span>
              </div>
              <h2 className="text-lg font-black font-display">{summary.mysteryChallenge.title}</h2>
              <p className="text-xs text-[#D7D0FF] dark:text-[#B8B8C6] leading-relaxed">
                {summary.mysteryChallenge.description}
              </p>
            </div>

            {summary.mysteryChallenge.completedToday ? (
              <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Completed Today · Come back tomorrow!</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={busyId === 'mystery'}
                onClick={handleStartMystery}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#CCFF00] hover:bg-[#B8E600] text-[#0B0B10] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <Clock className="w-4 h-4" />
                <span>{busyId === 'mystery' ? 'Unlocking...' : 'Start Mystery Challenge'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Consistency Calendar & Streak Bar */}
      <StreakHeatmapCard streakData={streakData} />

      {/* Badges & Cohort Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] p-4 sm:p-5 space-y-3 elev-1">
          {summary ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#FFB84D]" />
                  <span>Achievement Badges</span>
                </h3>
                <span className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                  {summary.badges.filter((b) => b.unlocked).length} of {summary.badges.length} Unlocked
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {summary.badges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`p-3 rounded-xl border flex items-start gap-2.5 transition-colors ${
                      badge.unlocked
                        ? 'bg-[#F5F5FB] dark:bg-[#1B1B22] border-[#6C5CE7] dark:border-[#CCFF00]'
                        : 'bg-[#ECECF6] dark:bg-[#1B1B22] border-[#E4E2F2] dark:border-[#2A2A36]'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#ECECF6] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] flex items-center justify-center text-base shrink-0">
                      {badge.tier === 'platinum' ? '💎' : badge.tier === 'gold' ? '🏆' : badge.tier === 'silver' ? '🥈' : '🥉'}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF] truncate">
                          {badge.title}
                        </h4>
                        {badge.unlocked ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#4CAF8E] shrink-0" />
                        ) : (
                          <Lock className="w-3 h-3 text-[#5F5A88] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] line-clamp-2 leading-snug">
                        {badge.description}
                      </p>
                      <div className="text-[10px] font-semibold text-[#5F5A88] pt-0.5 tabular-nums">
                        {badge.tier} tier · {badge.progress}/{badge.target} · +{badge.xpBonus} XP
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#FFB84D]" />
                  <span>Earned &amp; Upcoming Badges</span>
                </h3>
                <span className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
                  {evaluatedSeedBadges.filter((b) => b.unlocked).length} of {evaluatedSeedBadges.length} Unlocked
                </span>
              </div>

              <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6]">
                Streak badges use this device&apos;s activity streak. Other badge criteria are not tracked yet and remain locked.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {evaluatedSeedBadges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`p-3 rounded-xl border flex items-start gap-2.5 transition-colors ${
                      badge.unlocked
                        ? 'bg-[#F5F5FB] dark:bg-[#1B1B22] border-[#6C5CE7] dark:border-[#CCFF00]'
                        : 'bg-[#ECECF6] dark:bg-[#1B1B22] border-[#E4E2F2] dark:border-[#2A2A36]'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#ECECF6] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] flex items-center justify-center text-base shrink-0">
                      {badge.tier === 'gold' ? '🏆' : badge.tier === 'silver' ? '🥈' : '🥉'}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF] truncate">
                          {badge.title}
                        </h4>
                        {badge.unlocked ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#4CAF8E] shrink-0" />
                        ) : (
                          <Lock className="w-3 h-3 text-[#5F5A88] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] line-clamp-2 leading-snug">
                        {badge.description}
                      </p>
                      <div className="text-[10px] font-semibold text-[#5F5A88] pt-0.5">
                        {badge.tier} tier · {badge.unlocked ? `Unlocked (${badge.unlockedAt || 'Earned'})` : 'Locked'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="min-w-0">
          <Leaderboard
            compact
            showPodium={false}
            showSearch={true}
            showPrivacyNotice={true}
            title="Cohort Standings"
            subtitle="XP leaderboard rankings with privacy guard."
          />
        </div>
      </div>

      {/* Unlockable Avatars & Themes */}
      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] p-4 sm:p-5 space-y-3 elev-1">
            <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#6C5CE7]" />
              <span>Unlockable Scholar Avatars</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {summary.avatars.map((av) => (
                <div
                  key={av.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    av.selected
                      ? 'border-[#6C5CE7] bg-[#F5F5FB] dark:bg-[#1B1B22]'
                      : 'border-[#E4E2F2] dark:border-[#2A2A36]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={av.avatarUrl}
                      alt={av.name}
                      className="w-10 h-10 rounded-xl border border-[#E4E2F2] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#191536] dark:text-white truncate">{av.name}</div>
                      <div className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] truncate">
                        {av.unlocked ? av.title : av.unlockRequirement}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!av.unlocked || av.selected || busyId === av.id}
                    onClick={() => handleSelectAvatar(av.id)}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-[#6C5CE7] disabled:opacity-45 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {av.selected ? 'Equipped' : av.unlocked ? 'Equip' : 'Locked'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] p-4 sm:p-5 space-y-3 elev-1">
            <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#6C5CE7]" />
              <span>Unlockable Study Themes</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {summary.themes.map((th) => (
                <div
                  key={th.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    th.selected
                      ? 'border-[#6C5CE7] bg-[#F5F5FB] dark:bg-[#1B1B22]'
                      : 'border-[#E4E2F2] dark:border-[#2A2A36]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-lg border border-black/10 shrink-0"
                      style={{ backgroundColor: th.previewPrimary }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#191536] dark:text-white truncate">{th.name}</div>
                      <div className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] truncate">
                        {th.unlocked ? th.description : th.unlockRequirement}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!th.unlocked || th.selected || busyId === th.id}
                    onClick={() => handleSelectTheme(th.id)}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-[#6C5CE7] disabled:opacity-45 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {th.selected ? 'Active' : th.unlocked ? 'Apply' : 'Locked'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mystery Challenge Modal */}
      {mysteryModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Daily Mystery Challenge"
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
                  Daily Surprise Sprint · 3 Questions
                </div>
                <h2 className="text-lg font-black text-[var(--color-text-primary)]">
                  Mystery Challenge
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMysteryModalOpen(false)}
                className="p-2 rounded-xl text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                aria-label="Close Mystery Challenge"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {mysteryResult ? (
              <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2 text-center">
                <div className="text-xl font-black text-[var(--color-text-primary)] tabular-nums">
                  {mysteryResult.correct} / {mysteryResult.total} Correct
                </div>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  {mysteryResult.alreadyCompleted
                    ? 'Reward was already claimed today.'
                    : `Verified Bonus Awarded: +${mysteryResult.xpAwarded} XP`}
                </p>
                <button
                  type="button"
                  onClick={() => setMysteryModalOpen(false)}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {mysteryQuestions.map((mq, idx) => (
                  <div
                    key={mq.id}
                    className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] space-y-2.5"
                  >
                    <div className="text-xs font-bold text-[var(--color-text-primary)]">
                      Q{idx + 1}. <FormattedMathText text={mq.questionText} inline />
                    </div>
                    {mq.options && mq.options.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {mq.options.map((opt, oIdx) => {
                          const picked = mysteryAnswers[mq.id] === opt;
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => setMysteryAnswers((prev) => ({ ...prev, [mq.id]: opt }))}
                              className={`min-h-[40px] px-3 py-2 rounded-lg border text-left text-xs font-medium cursor-pointer ${
                                picked
                                  ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 font-bold'
                                  : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                              }`}
                            >
                              <FormattedMathText text={opt} inline />
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={mysteryAnswers[mq.id] || ''}
                        onChange={(e) => setMysteryAnswers((prev) => ({ ...prev, [mq.id]: e.target.value }))}
                        placeholder="Enter answer..."
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-xs"
                      />
                    )}
                  </div>
                ))}

                {mysteryError && (
                  <div className="text-xs font-semibold text-rose-600">{mysteryError}</div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busyId === 'mystery-submit'}
                    onClick={handleSubmitMystery}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold cursor-pointer"
                  >
                    {busyId === 'mystery-submit' ? 'Grading...' : 'Submit Mystery Challenge'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
