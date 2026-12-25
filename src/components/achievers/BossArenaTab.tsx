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
        <div role="tablist" aria-label="Boss Arena views" className="flex flex-wrap gap-2">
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
                role="tab"
                aria-selected={active}
                onClick={() => setSubView(tab.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-action text-white border-action dark:text-white dark:border-action'
                    : 'bg-surface text-ink-soft border-line hover:border-brand'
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
          className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-black flex items-center gap-2 cursor-pointer transition-colors ${
            chestClaimedToday
              ? 'bg-tint dark:bg-subtle text-ink-muted border-line cursor-not-allowed'
              : 'bg-[#FFB84D] text-ink border-[#D4830D] hover:bg-[#FCA92C]'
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
            <div className="p-5 rounded-2xl bg-[#191536] dark:bg-surface text-white border border-brand dark:border-line space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-caption font-black uppercase tracking-wider text-brand-text">
                    Active Boss Encounter · Weakness: {boss.weakness.toUpperCase()}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black font-display">{boss.name}</h3>
                  <p className="text-xs text-[#D7D0FF] dark:text-ink-soft">{boss.title}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-lg font-black text-brand-text">
                    {profile.currentBossHp} / {profile.currentBossMaxHp} HP
                  </div>
                  <div className="text-caption text-ink-soft">{bossPct}% Remaining</div>
                </div>
              </div>

              <div className="w-full h-3.5 rounded-sm bg-canvas border border-line overflow-hidden">
                <div
                  className="h-full bg-[#F25F5C] transition-all duration-300"
                  style={{ width: `${bossPct}%` }}
                />
              </div>

              <div className="p-3 rounded-xl bg-[#27204D] dark:bg-subtle border border-brand dark:border-line text-xs font-bold text-[#FDE68A] dark:text-[#FCD34D] flex items-center gap-2">
                <Timer className="w-4 h-4 shrink-0" />
                <span>Speed Challenge: {boss.speedChallenge}</span>
              </div>
            </div>

            {/* Boss Strike Quests */}
            <div className="p-5 rounded-2xl bg-surface border border-line space-y-3">
              <h4 className="text-sm font-black text-ink flex items-center gap-2">
                <Swords className="w-4 h-4 text-brand-text" />
                Boss Strike Quests (Chain Steps deal +15% bonus!)
              </h4>
              <div className="space-y-2.5">
                {boss.quests.map((q) => {
                  const done = profile.completedQuestIds.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-xl bg-subtle border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-caption font-black uppercase px-2 py-0.5 rounded bg-surface border border-line text-brand-text">
                            {q.category}
                          </span>
                          {q.isCritical && (
                            <span className="text-caption font-black uppercase px-2 py-0.5 rounded bg-[#FFE0E2] dark:bg-[#361116] text-[#9E1C24] dark:text-[#FCA5A5] border border-[#E53935]">
                              CRIT
                            </span>
                          )}
                          {q.chainStep && (
                            <span className="text-caption font-bold text-ink-soft">
                              Chain #{q.chainStep}
                            </span>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-ink">
                          {q.title}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onStrikeQuest(q.id)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white border border-action text-xs font-black cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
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
            <div className="p-5 rounded-2xl bg-surface border border-line space-y-3">
              <h4 className="text-sm font-black text-ink">RPG Hero Class Specialization</h4>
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
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-action text-white border-action dark:text-white dark:border-action'
                          : 'bg-subtle text-ink border-line'
                      }`}
                    >
                      <div className="text-xs font-black">{clsId}</div>
                      <div className={`text-caption font-bold ${active ? 'opacity-90' : 'text-ink-soft dark:text-ink-muted'}`}>
                        {info.subtitle}
                      </div>
                      <p className={`text-caption mt-1 leading-snug ${active ? 'opacity-95' : 'text-ink-soft'}`}>
                        {info.perk}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-surface border border-line space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-ink">Character Stats &amp; Training</h4>
                <span className="text-xs font-mono font-bold text-[#D97706] dark:text-[#FCD34D] tabular-nums">45g / +1 Stat</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-subtle border border-line space-y-2">
                  <div className="text-xs font-bold text-ink-soft">Intelligence (INT)</div>
                  <div className="text-xl font-black text-brand-text tabular-nums">{profile.intelligence}</div>
                  <button
                    type="button"
                    disabled={busy || profile.gold < 45}
                    onClick={() => void onAllocateStat('intelligence')}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-action text-white text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    +1 INT (45g)
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-subtle border border-line space-y-2">
                  <div className="text-xs font-bold text-ink-soft">Strength (STR)</div>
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

            <div className="p-5 rounded-2xl bg-surface border border-line space-y-3">
              <h4 className="text-sm font-black text-ink">Quick Consumables &amp; Loadout</h4>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={busy || profile.healthPotions <= 0}
                  onClick={() => void onUseConsumable('health-potion')}
                  className="min-h-[44px] p-2.5 rounded-xl bg-subtle border border-line text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Heart className="w-4 h-4 text-rose-600 mx-auto mb-1" />
                  Potion ({profile.healthPotions})
                </button>
                <button
                  type="button"
                  disabled={busy || profile.phoenixFeathers <= 0}
                  onClick={() => void onUseConsumable('phoenix-feather')}
                  className="min-h-[44px] p-2.5 rounded-xl bg-subtle border border-line text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Flame className="w-4 h-4 text-amber-500 mx-auto mb-1" />
                  Feather ({profile.phoenixFeathers})
                </button>
                <button
                  type="button"
                  disabled={busy || profile.freezeShields <= 0}
                  onClick={() => void onUseConsumable('freeze-shield')}
                  className="min-h-[44px] p-2.5 rounded-xl bg-subtle border border-line text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  <Shield className="w-4 h-4 text-sky-600 mx-auto mb-1" />
                  Shield ({profile.freezeShields})
                </button>
              </div>
              <div className="text-xs font-bold text-ink-soft">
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
                className="p-4 rounded-2xl bg-surface border border-line flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-caption font-black uppercase px-2 py-0.5 rounded bg-subtle border border-line text-brand-text">
                      {item.type}
                    </span>
                    <span className="text-xs font-mono font-black text-[#D97706] dark:text-[#FCD34D] tabular-nums">
                      {item.cost} Gold
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-ink">{item.name}</h4>
                  <p className="text-xs text-ink-soft">{item.effect}</p>
                </div>

                <button
                  type="button"
                  disabled={busy || owned || profile.gold < item.cost}
                  onClick={() => void onBuyItem(item.id)}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-action text-white border border-action text-xs font-black cursor-pointer disabled:opacity-50"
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
            <div className="p-5 rounded-2xl bg-[#191536] dark:bg-surface text-white border border-brand dark:border-line space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-caption font-black uppercase text-brand-text">
                    Season Round #{globalState.raid.roundNumber} · {globalState.raid.totalContributors} Strikes
                  </span>
                  <h3 className="text-xl font-black font-display">{globalState.raid.bossName}</h3>
                  <p className="text-xs text-[#D7D0FF] dark:text-ink-soft">{globalState.raid.bossTitle}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-base font-black text-brand-text">
                    {globalState.raid.currentHp.toLocaleString()} / {globalState.raid.maxHp.toLocaleString()} HP
                  </div>
                  <div className="text-caption">{raidPct}%</div>
                </div>
              </div>

              <div className="w-full h-3.5 rounded-sm bg-canvas border border-line overflow-hidden">
                <div className="h-full bg-action" style={{ width: `${raidPct}%` }} />
              </div>

              <div className="flex flex-wrap gap-2">
                {globalState.raid.currentHp === 0 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onNextGlobalRound()}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer"
                  >
                    Summon Next Round Boss
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onGlobalStrike(160 + profile.intelligence * 2)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-action border border-tint-strong text-white text-xs font-black cursor-pointer"
                  >
                    Direct Global Strike (+{160 + profile.intelligence * 2} DMG)
                  </button>
                )}
              </div>

              {/* 45s Timed Raid Siege */}
              <div className="p-4 rounded-xl bg-[#27204D] dark:bg-subtle border border-brand dark:border-line space-y-3 text-white dark:text-ink">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>45-Second Rapid Raid Siege (Target: 600 DMG)</span>
                  <span className="font-mono text-brand-text tabular-nums">{siegeTimeLeft}s</span>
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
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer"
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
          <div className="lg:col-span-6 p-5 rounded-2xl bg-surface border border-line space-y-4">
            <h4 className="text-sm font-black text-ink">Cohort Team Bounty Board</h4>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                aria-label="New team bounty title"
                placeholder="Post new team bounty..."
                value={bountyTitle}
                onChange={(e) => setBountyTitle(e.target.value)}
                className="sm:col-span-5 min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
              />
              <select
                aria-label="Bounty subject"
                value={bountySubject}
                onChange={(e) => setBountySubject(e.target.value as AchieversBounty['subject'])}
                className="sm:col-span-3 min-h-[44px] px-2.5 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
              >
                {(['physics', 'math', 'chemistry', 'coding', 'fitness'] as const).map((subj) => (
                  <option key={subj} value={subj}>
                    {subj.toUpperCase()}
                  </option>
                ))}
              </select>
              <select
                aria-label="Bounty target damage"
                value={bountyTarget}
                onChange={(e) => setBountyTarget(Number(e.target.value))}
                className="sm:col-span-2 min-h-[44px] px-2 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink tabular-nums"
              >
                {[300, 400, 600, 800, 1200].map((dmg) => (
                  <option key={dmg} value={dmg}>
                    {dmg} DMG
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy || !bountyTitle.trim()}
                onClick={async () => {
                  await onCreateBounty(bountyTitle.trim(), bountySubject, bountyTarget);
                  setBountyTitle('');
                }}
                className="sm:col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center justify-center gap-1 disabled:opacity-50"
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
                    className="p-3.5 rounded-xl bg-subtle border border-line space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-caption font-bold uppercase text-brand-text">
                          {b.subject} · +{b.goldReward}g / +{b.xpReward} XP
                        </span>
                        <h5 className="text-xs font-black text-ink">{b.title}</h5>
                      </div>
                      <span className="text-xs font-mono font-bold tabular-nums text-ink-soft">
                        {b.currentDamage}/{b.targetDamage}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-sm bg-[#DDD6FE] dark:bg-[#2A2A36] overflow-hidden">
                      <div className="h-full bg-[#00B8A9]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex gap-2">
                      {!claimed && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onClaimBounty(b.id)}
                          className="min-h-[38px] px-3 py-1 rounded-lg bg-surface border border-line text-xs font-bold cursor-pointer"
                        >
                          Claim Bounty
                        </button>
                      )}
                      {pct < 100 && claimed && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onStrikeBounty(b.id, 180)}
                          className="min-h-[38px] px-3 py-1 rounded-lg bg-action text-white text-xs font-black cursor-pointer"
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
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  unlocked
                    ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A]'
                    : 'bg-surface border-line'
                }`}
              >
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    unlocked ? 'text-[#0E5E40] dark:text-[#6EE7B7]' : 'text-ink-muted'
                  }`}
                />
                <div>
                  <div className="text-xs font-black text-ink">{ach.label}</div>
                  <p className="text-caption font-medium text-ink-soft mt-0.5">{ach.requirement}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
