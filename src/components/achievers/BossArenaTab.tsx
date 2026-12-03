import React, { useEffect, useState } from 'react';
import {
  Swords,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  Heart,
  Flame,
  Gift,
  Plus,
  CheckCircle2,
  Zap,
  Users,
  Timer,
} from 'lucide-react';
import { RPG_ACHIEVEMENTS, RPG_BOSSES, RPG_CLASSES, RPG_SHOP_ITEMS } from '../../data/achieversData';
import type { AchieversBounty, AchieversGlobalState, AchieversProfileState, RpgClassId } from '../../types/achievers';

interface BossArenaTabProps {
  profile: AchieversProfileState;
  globalState: AchieversGlobalState;
  busy: boolean;
  onChangeClass: (cls: RpgClassId) => Promise<void>;
  onAllocateStat: (stat: 'intelligence' | 'strength') => Promise<void>;
  onClaimDailyChest: () => Promise<void>;
  onStrikeQuest: (questId: string) => Promise<void>;
  onBuyItem: (itemId: string) => Promise<void>;
  onUseConsumable: (id: 'phoenix-feather' | 'health-potion' | 'freeze-shield') => Promise<void>;
  onGlobalStrike: (dmg: number) => Promise<void>;
  onNextGlobalRound: () => Promise<void>;
  onSiegeLoss: (round: number) => Promise<void>;
  onCreateBounty: (title: string, subject: AchieversBounty['subject'], targetDamage: number) => Promise<void>;
  onClaimBounty: (bountyId: string) => Promise<void>;
  onStrikeBounty: (bountyId: string, damage: number) => Promise<void>;
}

export const BossArenaTab: React.FC<BossArenaTabProps> = ({
  profile,
  globalState,
  busy,
  onChangeClass,
  onAllocateStat,
  onClaimDailyChest,
  onStrikeQuest,
  onBuyItem,
  onUseConsumable,
  onGlobalStrike,
  onNextGlobalRound,
  onSiegeLoss,
  onCreateBounty,
  onClaimBounty,
  onStrikeBounty,
}) => {
  const [subView, setSubView] = useState<'solo' | 'shop' | 'raid' | 'badges'>('solo');

  // 45s Timed Siege state
  const [siegeActive, setSiegeActive] = useState(false);
  const [siegeTimeLeft, setSiegeTimeLeft] = useState(45);
  const [siegeDamage, setSiegeDamage] = useState(0);
  const [siegeStatus, setSiegeStatus] = useState<'idle' | 'won' | 'lost'>('idle');

  // Bounty form
  const [bountyTitle, setBountyTitle] = useState('');
  const [bountySubject, setBountySubject] = useState<AchieversBounty['subject']>('physics');
  const [bountyTarget, setBountyTarget] = useState(400);

  useEffect(() => {
    if (!siegeActive) return;
    const id = window.setInterval(() => {
      setSiegeTimeLeft((prev) => {
        if (prev <= 1) {
          setSiegeActive(false);
          setSiegeStatus('lost');
          void onSiegeLoss(globalState.raid.roundNumber);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [siegeActive, globalState.raid.roundNumber, onSiegeLoss]);

  const startSiege = () => {
    setSiegeDamage(0);
    setSiegeTimeLeft(45);
    setSiegeStatus('idle');
    setSiegeActive(true);
  };

  const strikeSiege = async () => {
    if (!siegeActive) return;
    const stepDmg = 75 + profile.intelligence * 2 + profile.strength * 2;
    const nextDmg = siegeDamage + stepDmg;
    setSiegeDamage(nextDmg);
    if (nextDmg >= 600) {
      setSiegeActive(false);
      setSiegeStatus('won');
      await onGlobalStrike(nextDmg);
    }
  };

  const boss = RPG_BOSSES.find((b) => b.id === profile.currentBossId) || RPG_BOSSES[0];
  const bossPct = Math.max(0, Math.round((profile.currentBossHp / profile.currentBossMaxHp) * 100));
  const raidPct = Math.max(0, Math.round((globalState.raid.currentHp / globalState.raid.maxHp) * 100));
  const todayStr = new Date().toISOString().split('T')[0];
  const chestClaimedToday = profile.dailyChestClaimedDate === todayStr;

  return (
    <div className="space-y-6">
      {/* Sub-view Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'solo' as const, label: 'Solo Boss & Class', icon: Swords },
            { id: 'shop' as const, label: `Armory & Shop (${profile.gold}g)`, icon: ShoppingBag },
            { id: 'raid' as const, label: 'Global Co-Op Raid & Bounties', icon: Users },
            { id: 'badges' as const, label: `Badges (${profile.badges.length}/${RPG_ACHIEVEMENTS.length})`, icon: Trophy },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubView(tab.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 flex items-center gap-2 cursor-pointer transition-colors ${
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

        <button
          type="button"
          disabled={busy || chestClaimedToday}
          onClick={() => void onClaimDailyChest()}
          className={`min-h-[44px] px-4 py-2 rounded-xl border-2 text-xs font-black flex items-center gap-2 cursor-pointer transition-colors ${
            chestClaimedToday
              ? 'bg-[#ECE8FF] dark:bg-[#18181F] text-[#5F5A88] dark:text-[#9494A3] border-[#C8BFEB] dark:border-[#2C2C38] cursor-not-allowed'
              : 'bg-[#FFB84D] text-[#191536] border-[#D4830D] hover:bg-[#FCA92C]'
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>{chestClaimedToday ? 'Daily Chest Claimed' : 'Claim Daily Chest (+65g)'}</span>
        </button>
      </div>

      {/* SOLO BOSS & CLASS */}
      {subView === 'solo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            {/* Active Boss Card */}
            <div className="p-5 rounded-2xl bg-[#191536] dark:bg-[#111114] text-white border-2 border-[#6C5CE7] dark:border-[#2C2C38] space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-[10px] font-mono font-black uppercase tracking-wider text-[#CCFF00]">
                    Active Boss Encounter · Weakness: {boss.weakness.toUpperCase()}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black font-display">{boss.name}</h3>
                  <p className="text-xs text-[#D7D0FF] dark:text-[#B8B8C6]">{boss.title}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-lg font-black text-[#CCFF00]">
                    {profile.currentBossHp} / {profile.currentBossMaxHp} HP
                  </div>
                  <div className="text-[11px] text-[#B8B8C6]">{bossPct}% Remaining</div>
                </div>
              </div>

              <div className="w-full h-3.5 rounded-sm bg-[#09090B] border border-[#3A3A4A] overflow-hidden">
                <div
                  className="h-full bg-[#F25F5C] transition-all duration-300"
                  style={{ width: `${bossPct}%` }}
                />
              </div>

              <div className="p-3 rounded-xl bg-[#25204D] dark:bg-[#18181F] border border-[#5547B8] dark:border-[#2C2C38] text-xs font-bold text-[#FDE68A] flex items-center gap-2">
                <Timer className="w-4 h-4 shrink-0" />
                <span>Speed Challenge: {boss.speedChallenge}</span>
              </div>
            </div>

            {/* Boss Strike Quests */}
            <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
              <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                Boss Strike Quests (Chain Steps deal +15% bonus!)
              </h4>
              <div className="space-y-2.5">
                {boss.quests.map((q) => {
                  const done = profile.completedQuestIds.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#6C5CE7] dark:text-[#CCFF00]">
                            {q.category}
                          </span>
                          {q.isCritical && (
                            <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#FFE0E2] dark:bg-[#361116] text-[#9E1C24] dark:text-[#FCA5A5] border border-[#E53935]">
                              CRIT
                            </span>
                          )}
                          {q.chainStep && (
                            <span className="text-[10px] font-mono font-bold text-[#48436E] dark:text-[#B8B8C6]">
                              Chain #{q.chainStep}
                            </span>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-[#191536] dark:text-[#FFFFFF]">
                          {q.title}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onStrikeQuest(q.id)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#6C5CE7] hover:bg-[#5645D4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-black cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>{done ? `Re-Strike (${q.damage} DMG)` : `Complete & Strike (${q.damage} DMG)`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Class Selection, Attributes & Consumables */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
              <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">RPG Hero Class Specialization</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(Object.keys(RPG_CLASSES) as RpgClassId[]).map((clsId) => {
                  const info = RPG_CLASSES[clsId];
                  const active = profile.rpgClass === clsId;
                  return (
                    <button
                      key={clsId}
                      type="button"
                      disabled={busy}
                      onClick={() => void onChangeClass(clsId)}
                      className={`p-3 rounded-xl border-2 text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
                          : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] border-[#C8BFEB] dark:border-[#2C2C38]'
                      }`}
                    >
                      <div className="text-xs font-black">{clsId}</div>
                      <div className={`text-[10px] font-bold ${active ? 'opacity-90' : 'text-[#48436E] dark:text-[#9494A3]'}`}>
                        {info.subtitle}
                      </div>
                      <p className={`text-[11px] mt-1 leading-snug ${active ? 'opacity-95' : 'text-[#48436E] dark:text-[#B8B8C6]'}`}>
                        {info.perk}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">Character Stats &amp; Training</h4>
                <span className="text-xs font-mono font-bold text-[#D97706] dark:text-[#FCD34D] tabular-nums">45g / +1 Stat</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2">
                  <div className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">Intelligence (INT)</div>
                  <div className="text-xl font-black text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">{profile.intelligence}</div>
                  <button
                    type="button"
                    disabled={busy || profile.gold < 45}
                    onClick={() => void onAllocateStat('intelligence')}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    +1 INT (45g)
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2">
                  <div className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">Strength (STR)</div>
                  <div className="text-xl font-black text-rose-600 dark:text-[#FCA5A5] tabular-nums">{profile.strength}</div>
                  <button
                    type="button"
                    disabled={busy || profile.gold < 45}
                    onClick={() => void onAllocateStat('strength')}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    +1 STR (45g)
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
              <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">Quick Consumables &amp; Loadout</h4>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={busy || profile.healthPotions <= 0}
                  onClick={() => void onUseConsumable('health-potion')}
                  className="min-h-[44px] p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Heart className="w-4 h-4 text-rose-600 mx-auto mb-1" />
                  Potion ({profile.healthPotions})
                </button>
                <button
                  type="button"
                  disabled={busy || profile.phoenixFeathers <= 0}
                  onClick={() => void onUseConsumable('phoenix-feather')}
                  className="min-h-[44px] p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Flame className="w-4 h-4 text-amber-500 mx-auto mb-1" />
                  Feather ({profile.phoenixFeathers})
                </button>
                <button
                  type="button"
                  disabled={busy || profile.freezeShields <= 0}
                  onClick={() => void onUseConsumable('freeze-shield')}
                  className="min-h-[44px] p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Shield className="w-4 h-4 text-sky-600 mx-auto mb-1" />
                  Shield ({profile.freezeShields})
                </button>
              </div>
              <div className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">
                Equipped Gear ({profile.equippedGear.length}):{' '}
                {profile.equippedGear.length > 0 ? profile.equippedGear.join(', ') : 'None yet — visit Armory'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SHOP */}
      {subView === 'shop' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {RPG_SHOP_ITEMS.map((item) => {
            const ownedGear = item.type === 'gear' && profile.equippedGear.includes(item.id);
            const ownedPet = item.type === 'pet' && profile.activePet === item.id;
            const owned = ownedGear || ownedPet;
            return (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#6C5CE7] dark:text-[#CCFF00]">
                      {item.type}
                    </span>
                    <span className="text-xs font-mono font-black text-[#D97706] dark:text-[#FCD34D] tabular-nums">
                      {item.cost} Gold
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">{item.name}</h4>
                  <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">{item.effect}</p>
                </div>

                <button
                  type="button"
                  disabled={busy || owned || profile.gold < item.cost}
                  onClick={() => void onBuyItem(item.id)}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {owned ? 'Equipped' : `Buy for ${item.cost}g`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* GLOBAL CO-OP RAID & BOUNTIES */}
      {subView === 'raid' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-4">
            <div className="p-5 rounded-2xl bg-[#191536] dark:bg-[#111114] text-white border-2 border-[#6C5CE7] dark:border-[#2C2C38] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono font-black uppercase text-[#CCFF00]">
                    Season Round #{globalState.raid.roundNumber} · {globalState.raid.totalContributors} Strikes
                  </span>
                  <h3 className="text-xl font-black font-display">{globalState.raid.bossName}</h3>
                  <p className="text-xs text-[#D7D0FF] dark:text-[#B8B8C6]">{globalState.raid.bossTitle}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-base font-black text-[#CCFF00]">
                    {globalState.raid.currentHp.toLocaleString()} / {globalState.raid.maxHp.toLocaleString()} HP
                  </div>
                  <div className="text-[11px]">{raidPct}%</div>
                </div>
              </div>

              <div className="w-full h-3.5 rounded-sm bg-[#09090B] border border-[#3A3A4A] overflow-hidden">
                <div className="h-full bg-[#CCFF00]" style={{ width: `${raidPct}%` }} />
              </div>

              <div className="flex flex-wrap gap-2">
                {globalState.raid.currentHp === 0 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onNextGlobalRound()}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#CCFF00] text-[#09090B] text-xs font-black cursor-pointer"
                  >
                    Summon Next Round Boss
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onGlobalStrike(160 + profile.intelligence * 2)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#6C5CE7] border-2 border-[#8C7DF2] text-white text-xs font-black cursor-pointer"
                  >
                    Direct Global Strike (+{160 + profile.intelligence * 2} DMG)
                  </button>
                )}
              </div>

              {/* 45s Timed Raid Siege */}
              <div className="p-4 rounded-xl bg-[#25204D] dark:bg-[#18181F] border-2 border-[#5547B8] dark:border-[#2C2C38] space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>45-Second Rapid Raid Siege (Target: 600 DMG)</span>
                  <span className="font-mono text-[#CCFF00] tabular-nums">{siegeTimeLeft}s</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span>Siege Damage: {siegeDamage} / 600</span>
                  {siegeStatus === 'won' && <span className="text-emerald-400 font-black">VICTORY! Strike Committed</span>}
                  {siegeStatus === 'lost' && <span className="text-rose-400 font-black">TIMED OUT! -10 HP Penalty</span>}
                </div>
                <div className="flex gap-2">
                  {!siegeActive ? (
                    <button
                      type="button"
                      onClick={startSiege}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#CCFF00] text-[#09090B] text-xs font-black cursor-pointer"
                    >
                      Start 45s Siege Sprint
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void strikeSiege()}
                      className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#F25F5C] text-white text-xs font-black cursor-pointer"
                    >
                      STRIKE SIEGE (+{75 + profile.intelligence * 2 + profile.strength * 2} DMG)
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Team Bounty Board */}
          <div className="lg:col-span-6 p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
            <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">Cohort Team Bounty Board</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Post new team bounty..."
                value={bountyTitle}
                onChange={(e) => setBountyTitle(e.target.value)}
                className="sm:col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF]"
              />
              <button
                type="button"
                disabled={busy || !bountyTitle.trim()}
                onClick={async () => {
                  await onCreateBounty(bountyTitle.trim(), bountySubject, bountyTarget);
                  setBountyTitle('');
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black cursor-pointer flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Post
              </button>
            </div>

            <div className="space-y-3">
              {globalState.bounties.map((b) => {
                const pct = Math.min(100, Math.round((b.currentDamage / b.targetDamage) * 100));
                const claimed = b.claimedByUserIds.includes(profile.userId);
                return (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold uppercase text-[#6C5CE7] dark:text-[#CCFF00]">
                          {b.subject} · +{b.goldReward}g / +{b.xpReward} XP
                        </span>
                        <h5 className="text-xs font-black text-[#191536] dark:text-[#FFFFFF]">{b.title}</h5>
                      </div>
                      <span className="text-xs font-mono font-bold tabular-nums text-[#48436E] dark:text-[#B8B8C6]">
                        {b.currentDamage}/{b.targetDamage}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-sm bg-[#DDD6FE] dark:bg-[#2C2C38] overflow-hidden">
                      <div className="h-full bg-[#00B8A9]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex gap-2">
                      {!claimed && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onClaimBounty(b.id)}
                          className="min-h-[38px] px-3 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold cursor-pointer"
                        >
                          Claim Bounty
                        </button>
                      )}
                      {pct < 100 && claimed && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onStrikeBounty(b.id, 180)}
                          className="min-h-[38px] px-3 py-1 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-xs font-black cursor-pointer"
                        >
                          Contribute +180 DMG
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 22 ACHIEVEMENTS */}
      {subView === 'badges' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {RPG_ACHIEVEMENTS.map((ach) => {
            const unlocked = profile.badges.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`p-4 rounded-xl border-2 flex items-start gap-3 ${
                  unlocked
                    ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A]'
                    : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38]'
                }`}
              >
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    unlocked ? 'text-[#0E5E40] dark:text-[#6EE7B7]' : 'text-[#9494A3]'
                  }`}
                />
                <div>
                  <div className="text-xs font-black text-[#191536] dark:text-[#FFFFFF]">{ach.label}</div>
                  <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] mt-0.5">{ach.requirement}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
