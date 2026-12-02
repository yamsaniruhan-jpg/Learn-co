import React, { useEffect, useState } from 'react';
import {
  Swords,
  Target,
  Dumbbell,
  Users,
  Gamepad2,
  FileCheck2,
  Code2,
  Layers,
  FlaskConical,
  Clock,
  HelpCircle,
  Loader2,
  AlertCircle,
  Flame,
  Coins,
  Heart,
  Zap,
  Sparkles,
} from 'lucide-react';
import { AchieversClient } from '../../services/achieversClient';
import { AuthClient } from '../../services/authClient';
import { RPG_BOSSES } from '../../data/achieversData';
import type { AchieversGlobalState, AchieversProfileState, RpgClassId } from '../../types/achievers';
import { BossArenaTab } from './BossArenaTab';
import { GoalsAndScheduleTab } from './GoalsAndScheduleTab';
import { WorkoutsTab } from './WorkoutsTab';
import { NamedMentorsTab } from './NamedMentorsTab';
import { MiniGamesTab } from './MiniGamesTab';
import { GlobalTestScannerTab } from './GlobalTestScannerTab';
import { CodingAndGraphsTab } from './CodingAndGraphsTab';
import { FlashcardsVaultTab } from './FlashcardsVaultTab';

export interface AchieversHubViewProps {
  onNavigateToTab?: (tabId: string, context?: any) => void;
}

type HubTabId =
  | 'arena'
  | 'goals'
  | 'workouts'
  | 'mentors'
  | 'games'
  | 'tests'
  | 'coding'
  | 'flashcards';

export const AchieversHubView: React.FC<AchieversHubViewProps> = ({ onNavigateToTab }) => {
  const [activeSubTab, setActiveSubTab] = useState<HubTabId>('arena');
  const [profile, setProfile] = useState<AchieversProfileState | null>(null);
  const [globalState, setGlobalState] = useState<AchieversGlobalState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await AchieversClient.getState();
        if (!cancelled) {
          setProfile(res.profile);
          setGlobalState(res.globalState);
        }
      } catch (err: any) {
        if (!cancelled) setErrorMsg(err?.message || 'Unable to load Achievers RPG state.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await fn();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading || !profile || !globalState) {
    return (
      <div className="max-w-6xl mx-auto p-12 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#6C5CE7] dark:text-[#CCFF00] animate-spin" />
        <p className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">
          Loading Achievers RPG Arena, 6 AI Mentors &amp; Coding Studio...
        </p>
      </div>
    );
  }

  const activeBoss = RPG_BOSSES.find((b) => b.id === profile.currentBossId) || RPG_BOSSES[0];
  const isGuestPreview = !AuthClient.hasSession();

  const tabs: Array<{ id: HubTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'arena', label: 'Boss Arena & Raid', icon: Swords },
    { id: 'goals', label: 'Goals & Schedule', icon: Target },
    { id: 'workouts', label: 'Workouts & Form', icon: Dumbbell },
    { id: 'mentors', label: 'AI Mentors (6)', icon: Users },
    { id: 'games', label: 'Mini Games (5)', icon: Gamepad2 },
    { id: 'tests', label: 'Weekly Ballot & Scanner', icon: FileCheck2 },
    { id: 'coding', label: 'Coding & Graphs', icon: Code2 },
    { id: 'flashcards', label: 'Flashcards Vault', icon: Layers },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5 animate-in fade-in duration-200 pb-12">
      {/* Studio-Craft Opaque RPG HUD Banner */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#2D2A4A] dark:border-[#3A3A4A] shadow-[0_4px_0_#D8D0F5] dark:shadow-[0_4px_0_#1D1D24] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black uppercase">
                Lv {profile.level} {profile.rpgClass}
              </span>
              {isGuestPreview && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#FFF0C7] dark:bg-[#2F2107] text-[#78350F] dark:text-[#FCD34D] border border-[#D97706] text-[11px] font-black">
                  Guest Local Preview
                </span>
              )}
              {profile.insightBuffActive && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#DDF7ED] dark:bg-[#113325] text-[#0E5E40] dark:text-[#6EE7B7] border border-[#2FA87A] text-[11px] font-black flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  +20% Insight Buff
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black font-display text-[#191536] dark:text-[#FFFFFF]">
              Achievers Study &amp; Fitness RPG Hub
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-[#48436E] dark:text-[#B8B8C6]">
              Unified boss battles, 6 specialist AI mentors, workout form vision, 5 STEM mini-games, 6-language coding &amp; SM-2 flashcards.
            </p>
          </div>

          {/* Quick Jump to Companion Modules */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onNavigateToTab && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateToTab('simulations')}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <FlaskConical className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  <span>3D Chem &amp; Physics Labs</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToTab('focus')}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-xs font-black cursor-pointer flex items-center gap-1.5"
                >
                  <Clock className="w-4 h-4 text-[#00B8A9]" />
                  <span>Focus Timer</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToTab('user-guide')}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-black cursor-pointer flex items-center gap-1"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Guide</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live RPG HUD Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-3 border-t-2 border-[#EAE5FC] dark:border-[#24242E]">
          <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="text-[10px] font-mono font-bold uppercase text-[#48436E] dark:text-[#9494A3]">Hero HP</div>
            <div className="text-base font-black text-rose-600 dark:text-[#FCA5A5] tabular-nums flex items-center gap-1.5">
              <Heart className="w-4 h-4" />
              {profile.hp}/{profile.maxHp}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="text-[10px] font-mono font-bold uppercase text-[#48436E] dark:text-[#9494A3]">Total XP</div>
            <div className="text-base font-black text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums flex items-center gap-1.5">
              <Zap className="w-4 h-4" />
              {profile.xp.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="text-[10px] font-mono font-bold uppercase text-[#48436E] dark:text-[#9494A3]">Gold Treasury</div>
            <div className="text-base font-black text-[#D97706] dark:text-[#FCD34D] tabular-nums flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              {profile.gold}g
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="text-[10px] font-mono font-bold uppercase text-[#48436E] dark:text-[#9494A3]">Streak</div>
            <div className="text-base font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#FFB84D]" />
              {profile.streakDays}d ({profile.arenaStreak}x)
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-[#191536] text-white border border-[#6C5CE7]">
            <div className="text-[10px] font-mono font-bold uppercase text-[#CCFF00] truncate">{activeBoss.name}</div>
            <div className="text-base font-black tabular-nums">
              {profile.currentBossHp} / {profile.currentBossMaxHp} HP
            </div>
          </div>
        </div>
      </div>

      {/* Error Alert Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-black underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 8 Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-xs font-black flex items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
                  : 'bg-[#FFFFFF] dark:bg-[#111114] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Stage */}
      {activeSubTab === 'arena' && (
        <BossArenaTab
          profile={profile}
          globalState={globalState}
          busy={busy}
          onChangeClass={(cls: RpgClassId) =>
            runAction(async () => setProfile(await AchieversClient.changeClass(cls)))
          }
          onAllocateStat={(stat) =>
            runAction(async () => setProfile(await AchieversClient.allocateStat(stat)))
          }
          onClaimDailyChest={() =>
            runAction(async () => setProfile(await AchieversClient.claimDailyChest()))
          }
          onStrikeQuest={(questId) =>
            runAction(async () => {
              const res = await AchieversClient.strikeBoss({ questId });
              setProfile(res.profile);
            })
          }
          onBuyItem={(itemId) =>
            runAction(async () => setProfile(await AchieversClient.buyShopItem(itemId)))
          }
          onUseConsumable={(cid) =>
            runAction(async () => setProfile(await AchieversClient.useConsumable(cid)))
          }
          onGlobalStrike={(dmg) =>
            runAction(async () => {
              const res = await AchieversClient.strikeGlobalRaid(dmg);
              setProfile(res.profile);
              setGlobalState(res.globalState);
            })
          }
          onNextGlobalRound={() =>
            runAction(async () => {
              const res = await AchieversClient.nextGlobalRound();
              setGlobalState(res.globalState);
            })
          }
          onSiegeLoss={(round) =>
            runAction(async () => {
              const res = await AchieversClient.globalSiegeLoss(round);
              setProfile(res.profile);
              setGlobalState(res.globalState);
            })
          }
          onCreateBounty={(title, subject, targetDamage) =>
            runAction(async () => {
              const res = await AchieversClient.mutateBounty('create', { title, subject, targetDamage });
              setProfile(res.profile);
              setGlobalState(res.globalState);
            })
          }
          onClaimBounty={(bountyId) =>
            runAction(async () => {
              const res = await AchieversClient.mutateBounty('claim', { bountyId });
              setProfile(res.profile);
              setGlobalState(res.globalState);
            })
          }
          onStrikeBounty={(bountyId, damage) =>
            runAction(async () => {
              const res = await AchieversClient.mutateBounty('strike', { bountyId, damage });
              setProfile(res.profile);
              setGlobalState(res.globalState);
            })
          }
        />
      )}

      {activeSubTab === 'goals' && (
        <GoalsAndScheduleTab
          profile={profile}
          busy={busy}
          onProfileUpdate={setProfile}
          onError={setErrorMsg}
        />
      )}

      {activeSubTab === 'workouts' && (
        <WorkoutsTab
          profile={profile}
          onProfileUpdate={setProfile}
          onError={setErrorMsg}
        />
      )}

      {activeSubTab === 'mentors' && (
        <NamedMentorsTab
          onAddGoalFromMentor={(title, category) =>
            runAction(async () => {
              const updated = await AchieversClient.mutateGoal('add', {
                title,
                timeframe: 'daily',
                category,
              });
              setProfile(updated);
            })
          }
          onError={setErrorMsg}
        />
      )}

      {activeSubTab === 'games' && (
        <MiniGamesTab
          profile={profile}
          busy={busy}
          onCompleteGame={(payload) =>
            runAction(async () => setProfile(await AchieversClient.awardMiniGameReward(payload)))
          }
        />
      )}

      {activeSubTab === 'tests' && (
        <GlobalTestScannerTab
          profile={profile}
          globalState={globalState}
          busy={busy}
          onUpdateBoth={(p, g) => {
            setProfile(p);
            setGlobalState(g);
          }}
          onProfileUpdate={setProfile}
          onGlobalUpdate={setGlobalState}
          onError={setErrorMsg}
        />
      )}

      {activeSubTab === 'coding' && (
        <CodingAndGraphsTab
          profile={profile}
          onProfileUpdate={setProfile}
          onError={setErrorMsg}
        />
      )}

      {activeSubTab === 'flashcards' && (
        <FlashcardsVaultTab
          profile={profile}
          onProfileUpdate={setProfile}
          onError={setErrorMsg}
        />
      )}
    </div>
  );
};
