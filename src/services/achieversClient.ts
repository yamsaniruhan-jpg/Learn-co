import { AuthClient } from './authClient';
import { buildApiHeaders, ensureCsrfToken } from '../utils/csrf';
import {
  createInitialAchieversGlobalState,
  createInitialAchieversProfile,
  RPG_BOSSES,
  RPG_CLASSES,
  RPG_SHOP_ITEMS,
} from '../data/achieversData';
import type {
  AchieversBounty,
  AchieversGlobalState,
  AchieversGoal,
  AchieversProfileState,
  AchieversScheduleItem,
  RpgClassId,
} from '../types/achievers';

const GUEST_PROFILE_KEY = 'learnco_guest_achievers_profile_v1';
const GUEST_GLOBAL_KEY = 'learnco_guest_achievers_global_v1';

function readGuestProfile(): AchieversProfileState {
  try {
    const raw = sessionStorage.getItem(GUEST_PROFILE_KEY);
    if (raw) return JSON.parse(raw) as AchieversProfileState;
  } catch {
    // ignore storage errors
  }
  const initial = createInitialAchieversProfile('guest_scholar', 'Guest Scholar');
  writeGuestProfile(initial);
  return initial;
}

function writeGuestProfile(profile: AchieversProfileState): AchieversProfileState {
  try {
    sessionStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota
  }
  return profile;
}

function readGuestGlobal(): AchieversGlobalState {
  try {
    const raw = sessionStorage.getItem(GUEST_GLOBAL_KEY);
    if (raw) return JSON.parse(raw) as AchieversGlobalState;
  } catch {
    // ignore
  }
  const initial = createInitialAchieversGlobalState();
  writeGuestGlobal(initial);
  return initial;
}

function writeGuestGlobal(globalState: AchieversGlobalState): AchieversGlobalState {
  try {
    sessionStorage.setItem(GUEST_GLOBAL_KEY, JSON.stringify(globalState));
  } catch {
    // ignore
  }
  return globalState;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const method = (init?.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    await ensureCsrfToken();
  }
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: buildApiHeaders(
      init?.headers as Record<string, string> | undefined,
      method !== 'GET' && method !== 'HEAD'
    ),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

function applyGuestBossStrike(p: AchieversProfileState, rawDamage: number, category = 'general') {
  const dmg = Math.max(25, Math.round(rawDamage));
  p.bossDamageDealt += dmg;
  p.currentBossHp = Math.max(0, p.currentBossHp - dmg);
  if (p.currentBossHp === 0) {
    if (!p.badges.includes('Boss Slayer')) p.badges.push('Boss Slayer');
    p.gold += p.rpgClass === 'Alchemist' ? 240 : 120;
    p.xp += 150;
    const idx = RPG_BOSSES.findIndex((b) => b.id === p.currentBossId);
    const next = RPG_BOSSES[(idx + 1) % RPG_BOSSES.length];
    p.currentBossId = next.id;
    p.currentBossHp = next.maxHp;
    p.currentBossMaxHp = next.maxHp;
    p.completedQuestIds = [];
  }
  if (category === 'workout' && !p.badges.includes('Iron Starter')) p.badges.push('Iron Starter');
  if (category !== 'workout' && !p.badges.includes('First Study Session')) p.badges.push('First Study Session');
  p.level = Math.max(1, Math.floor(p.xp / 250) + 1);
  return dmg;
}

export class AchieversClient {
  static async getState(): Promise<{ profile: AchieversProfileState; globalState: AchieversGlobalState }> {
    if (!AuthClient.hasSession()) {
      return { profile: readGuestProfile(), globalState: readGuestGlobal() };
    }
    const res = await apiJson<{ profile: AchieversProfileState; globalState: AchieversGlobalState }>(
      '/api/achievers/state'
    );
    return { profile: res.profile, globalState: res.globalState };
  }

  static async changeClass(rpgClass: RpgClassId): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      p.rpgClass = rpgClass;
      p.intelligence = Math.max(p.intelligence, RPG_CLASSES[rpgClass].baseInt);
      p.strength = Math.max(p.strength, RPG_CLASSES[rpgClass].baseStr);
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/class', {
      method: 'POST',
      body: JSON.stringify({ rpgClass }),
    });
    return res.profile;
  }

  static async allocateStat(stat: 'intelligence' | 'strength'): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      if (p.gold < 45) throw new Error('Need 45 Gold to train stats.');
      p.gold -= 45;
      p[stat] += 1;
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/allocate-stat', {
      method: 'POST',
      body: JSON.stringify({ stat }),
    });
    return res.profile;
  }

  static async claimDailyChest(): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const today = new Date().toISOString().split('T')[0];
      if (p.dailyChestClaimedDate === today) throw new Error('Daily chest already claimed today.');
      p.dailyChestClaimedDate = today;
      p.gold += 65;
      p.xp += 50;
      p.streakDays += 1;
      if (!p.badges.includes('Daily Devotee')) p.badges.push('Daily Devotee');
      p.level = Math.max(1, Math.floor(p.xp / 250) + 1);
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/daily-chest', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return res.profile;
  }

  static async strikeBoss(payload: {
    questId?: string;
    damage?: number;
    category?: string;
    isCritical?: boolean;
    reason?: string;
    xpReward?: number;
    goldReward?: number;
  }): Promise<{ profile: AchieversProfileState; finalDamage: number; xpGain?: number; goldGain?: number }> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const boss = RPG_BOSSES.find((b) => b.id === p.currentBossId) || RPG_BOSSES[0];
      const quest = payload.questId ? boss.quests.find((q) => q.id === payload.questId) : null;
      if (quest && !p.completedQuestIds.includes(quest.id)) {
        p.completedQuestIds.push(quest.id);
      }
      const baseDmg = quest ? quest.damage : payload.damage || 110;
      const finalDamage = applyGuestBossStrike(p, baseDmg, quest?.category || payload.category);
      p.xp += payload.xpReward ?? 45;
      p.gold += payload.goldReward ?? 30;
      p.level = Math.max(1, Math.floor(p.xp / 250) + 1);
      return { profile: writeGuestProfile(p), finalDamage };
    }
    const res = await apiJson<{
      profile: AchieversProfileState;
      finalDamage: number;
      xpGain?: number;
      goldGain?: number;
    }>('/api/achievers/boss-strike', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { profile: res.profile, finalDamage: res.finalDamage, xpGain: res.xpGain, goldGain: res.goldGain };
  }

  static async buyShopItem(itemId: string): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const item = RPG_SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) throw new Error('Item not found.');
      if (p.gold < item.cost) throw new Error(`Need ${item.cost} Gold.`);
      p.gold -= item.cost;
      if (item.id === 'phoenix-feather') p.phoenixFeathers += 1;
      else if (item.id === 'health-potion') p.healthPotions += 1;
      else if (item.id === 'freeze-shield') p.freezeShields += 1;
      else if (item.type === 'gear' && !p.equippedGear.includes(item.id)) p.equippedGear.push(item.id);
      else if (item.type === 'pet') p.activePet = item.id;
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/shop/buy', {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    });
    return res.profile;
  }

  static async useConsumable(consumableId: 'phoenix-feather' | 'health-potion' | 'freeze-shield'): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      if (consumableId === 'health-potion' && p.healthPotions > 0) {
        p.healthPotions -= 1;
        p.hp = Math.min(p.maxHp, p.hp + 45);
      } else if (consumableId === 'phoenix-feather' && p.phoenixFeathers > 0) {
        p.phoenixFeathers -= 1;
        p.streakDays += 1;
      } else if (consumableId === 'freeze-shield' && p.freezeShields > 0) {
        p.freezeShields -= 1;
        p.hp = Math.min(p.maxHp, p.hp + 10);
      }
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/consumable/use', {
      method: 'POST',
      body: JSON.stringify({ consumableId }),
    });
    return res.profile;
  }

  static async mutateGoal(
    action: 'add' | 'toggle' | 'sacrifice' | 'delete',
    payload: { id?: string; title?: string; timeframe?: AchieversGoal['timeframe']; category?: AchieversGoal['category'] }
  ): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      if (action === 'add' && payload.title?.trim()) {
        p.goals.unshift({
          id: `goal-${Date.now()}`,
          title: payload.title.trim(),
          timeframe: payload.timeframe || 'daily',
          category: payload.category || 'study',
          completed: false,
          xpReward: 40,
          goldReward: 25,
          bossDamage: 95,
          createdAt: new Date().toISOString(),
        });
      } else {
        const idx = p.goals.findIndex((g) => g.id === payload.id);
        if (idx >= 0) {
          const g = p.goals[idx];
          if (action === 'delete') p.goals.splice(idx, 1);
          else if (action === 'toggle') {
            if (!g.completed) {
              g.completed = true;
              g.sacrificed = false;
              p.xp += g.xpReward;
              p.gold += g.goldReward;
              applyGuestBossStrike(p, g.bossDamage, g.category);
            } else {
              g.completed = false;
            }
          } else if (action === 'sacrifice' && !g.completed) {
            g.sacrificed = true;
            if (p.freezeShields > 0) p.freezeShields -= 1;
            else p.hp = Math.max(10, p.hp - 15);
          }
        }
      }
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/goals', {
      method: 'POST',
      body: JSON.stringify({ action, ...payload }),
    });
    return res.profile;
  }

  static async mutateSchedule(action: 'add' | 'delete', payload: Partial<AchieversScheduleItem>): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      if (action === 'add' && payload.title?.trim()) {
        p.schedule.push({
          id: `sch-${Date.now()}`,
          day: (payload.day || 'Mon') as AchieversScheduleItem['day'],
          time: payload.time || '09:00',
          title: payload.title.trim(),
          category: (payload.category || 'study') as AchieversScheduleItem['category'],
          durationMin: Number(payload.durationMin || 45),
        });
      } else if (action === 'delete' && payload.id) {
        p.schedule = p.schedule.filter((s) => s.id !== payload.id);
      }
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/schedule', {
      method: 'POST',
      body: JSON.stringify({ action, ...payload }),
    });
    return res.profile;
  }

  static async mutateFlashcard(
    action: 'add' | 'review' | 'delete',
    payload: { id?: string; front?: string; back?: string; subject?: string; quality?: number }
  ): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      if (action === 'add' && payload.front?.trim() && payload.back?.trim()) {
        p.flashcards.unshift({
          id: `fc-${Date.now()}`,
          front: payload.front.trim(),
          back: payload.back.trim(),
          subject: payload.subject || 'STEM',
          intervalDays: 1,
          easeFactor: 2.5,
          reps: 0,
          nextReviewAt: new Date().toISOString(),
          source: 'manual',
        });
      } else if (action === 'review' && payload.id) {
        const card = p.flashcards.find((c) => c.id === payload.id);
        if (card) {
          card.reps += 1;
          card.intervalDays = card.reps === 1 ? 1 : card.reps === 2 ? 6 : card.intervalDays * 2;
          card.nextReviewAt = new Date(Date.now() + card.intervalDays * 86400_000).toISOString();
          p.xp += 12;
          p.gold += 8;
        }
      } else if (action === 'delete' && payload.id) {
        p.flashcards = p.flashcards.filter((c) => c.id !== payload.id);
      }
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/flashcards', {
      method: 'POST',
      body: JSON.stringify({ action, ...payload }),
    });
    return res.profile;
  }

  static async logWorkout(payload: {
    title: string;
    caloriesBurned: number;
    proteinGrams?: number;
    carbsGrams?: number;
    fatsGrams?: number;
    mealNote?: string;
  }): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      p.workoutLogs.unshift({ id: `wo-${Date.now()}`, ...payload, createdAt: new Date().toISOString() });
      applyGuestBossStrike(p, Math.max(90, Math.round(payload.caloriesBurned * 0.6)), 'workout');
      p.xp += 55;
      p.gold += 35;
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/workout-log', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.profile;
  }

  static async toggleLowEnergy(isLowEnergy: boolean): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      p.isLowEnergy = isLowEnergy;
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/toggle-low-energy', {
      method: 'POST',
      body: JSON.stringify({ isLowEnergy }),
    });
    return res.profile;
  }

  static async completeCodingLesson(
    lessonId: string,
    checkpointIndex?: number
  ): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      if (!p.completedCodingLessons.includes(lessonId)) {
        p.completedCodingLessons.push(lessonId);
        p.xp += 45;
        p.gold += 30;
      }
      if (!p.badges.includes('Code Architect')) p.badges.push('Code Architect');
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/coding-lesson', {
      method: 'POST',
      body: JSON.stringify({ lessonId, checkpointIndex }),
    });
    return res.profile;
  }

  static async awardMiniGameReward(payload: {
    game: 'blitz' | 'memory' | 'reflex' | 'sniper' | 'code';
    score: number;
    moves?: number;
  }): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      if (payload.score > (p.miniGamePbs[payload.game] || 0)) p.miniGamePbs[payload.game] = payload.score;
      p.arenaStreak += 1;
      p.xp += 35;
      p.gold += 25;
      applyGuestBossStrike(p, Math.max(65, Math.min(200, payload.score)), 'math');
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/minigame-reward', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.profile;
  }

  static async awardBadge(badgeId: string): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      if (!p.badges.includes(badgeId)) p.badges.push(badgeId);
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/badge', {
      method: 'POST',
      body: JSON.stringify({ badgeId }),
    });
    return res.profile;
  }

  static async resolveMistake(mistakeId: string): Promise<AchieversProfileState> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const target = p.mistakes.find((m) => m.id === mistakeId);
      if (target) target.resolved = true;
      p.xp += 20;
      p.gold += 15;
      return writeGuestProfile(p);
    }
    const res = await apiJson<{ profile: AchieversProfileState }>('/api/achievers/mistakes/resolve', {
      method: 'POST',
      body: JSON.stringify({ mistakeId }),
    });
    return res.profile;
  }

  static async strikeGlobalRaid(damage: number): Promise<{ profile: AchieversProfileState; globalState: AchieversGlobalState }> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const g = readGuestGlobal();
      g.raid.currentHp = Math.max(0, g.raid.currentHp - damage);
      if (g.raid.currentHp === 0) g.raid.lastOutcome = 'victory';
      g.raid.recentStrikes.unshift({ userId: p.userId, displayName: p.displayName, damage, at: new Date().toISOString() });
      p.gold += 25;
      p.xp += 35;
      if (!p.badges.includes('Global Raider')) p.badges.push('Global Raider');
      return { profile: writeGuestProfile(p), globalState: writeGuestGlobal(g) };
    }
    const res = await apiJson<{ profile: AchieversProfileState; globalState: AchieversGlobalState }>(
      '/api/achievers/global/strike',
      { method: 'POST', body: JSON.stringify({ damage }) }
    );
    return { profile: res.profile, globalState: res.globalState };
  }

  static async nextGlobalRound(): Promise<{ globalState: AchieversGlobalState }> {
    if (!AuthClient.hasSession()) {
      const g = readGuestGlobal();
      g.raid.roundNumber += 1;
      g.raid.maxHp += 3500;
      g.raid.currentHp = g.raid.maxHp;
      g.raid.lastOutcome = 'active';
      return { globalState: writeGuestGlobal(g) };
    }
    return apiJson<{ globalState: AchieversGlobalState }>('/api/achievers/global/next-round', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }

  static async globalSiegeLoss(roundNumber: number): Promise<{ profile: AchieversProfileState; globalState: AchieversGlobalState }> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const g = readGuestGlobal();
      g.raid.lastOutcome = 'failed';
      p.hp = Math.max(15, p.hp - 10);
      return { profile: writeGuestProfile(p), globalState: writeGuestGlobal(g) };
    }
    return apiJson<{ profile: AchieversProfileState; globalState: AchieversGlobalState }>('/api/achievers/global/loss', {
      method: 'POST',
      body: JSON.stringify({ roundNumber }),
    });
  }

  static async mutateBounty(
    action: 'create' | 'claim' | 'strike',
    payload: { bountyId?: string; title?: string; subject?: AchieversBounty['subject']; targetDamage?: number; damage?: number }
  ): Promise<{ profile: AchieversProfileState; globalState: AchieversGlobalState }> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const g = readGuestGlobal();
      if (action === 'create' && payload.title?.trim()) {
        g.bounties.unshift({
          id: `bounty-${Date.now()}`,
          title: payload.title.trim(),
          subject: payload.subject || 'physics',
          targetDamage: payload.targetDamage || 400,
          currentDamage: 0,
          goldReward: 80,
          xpReward: 110,
          claimedByUserIds: [p.userId],
          completedByUserIds: [],
          createdBy: p.displayName,
          createdAt: new Date().toISOString(),
        });
      } else {
        const b = g.bounties.find((x) => x.id === payload.bountyId);
        if (b) {
          if (action === 'claim' && !b.claimedByUserIds.includes(p.userId)) b.claimedByUserIds.push(p.userId);
          if (action === 'strike') {
            b.currentDamage = Math.min(b.targetDamage, b.currentDamage + (payload.damage || 150));
            if (b.currentDamage >= b.targetDamage && !b.completedByUserIds.includes(p.userId)) {
              b.completedByUserIds.push(p.userId);
              p.gold += b.goldReward;
              p.xp += b.xpReward;
            }
          }
        }
      }
      return { profile: writeGuestProfile(p), globalState: writeGuestGlobal(g) };
    }
    return apiJson<{ profile: AchieversProfileState; globalState: AchieversGlobalState }>('/api/achievers/bounties', {
      method: 'POST',
      body: JSON.stringify({ action, ...payload }),
    });
  }

  static async voteTopic(topicId: string): Promise<{ profile: AchieversProfileState; globalState: AchieversGlobalState }> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const g = readGuestGlobal();
      const t = g.weeklyTopics.find((x) => x.id === topicId);
      if (t && !t.voterIds.includes(p.userId)) {
        t.voterIds.push(p.userId);
        t.votes += 1;
      }
      if (!p.badges.includes('Weekly Voter')) p.badges.push('Weekly Voter');
      return { profile: writeGuestProfile(p), globalState: writeGuestGlobal(g) };
    }
    return apiJson<{ profile: AchieversProfileState; globalState: AchieversGlobalState }>('/api/achievers/weekly/vote', {
      method: 'POST',
      body: JSON.stringify({ topicId }),
    });
  }

  static async proposeTopic(title: string): Promise<{ profile: AchieversProfileState; globalState: AchieversGlobalState }> {
    if (!AuthClient.hasSession()) {
      const p = readGuestProfile();
      const g = readGuestGlobal();
      g.weeklyTopics.unshift({ id: `topic-${Date.now()}`, title, votes: 1, voterIds: [p.userId], proposedBy: p.displayName });
      return { profile: writeGuestProfile(p), globalState: writeGuestGlobal(g) };
    }
    return apiJson<{ profile: AchieversProfileState; globalState: AchieversGlobalState }>('/api/achievers/weekly/propose', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  }

  // Server-backed Gemini AI capabilities (require signed-in session)
  private static ensureSignedInForAi() {
    if (!AuthClient.hasSession()) {
      throw new Error('Sign in with an account to run live Gemini AI generation, code debugging, and vision checks.');
    }
  }

  static async mentorChat(payload: { mentorId: string; message: string; history: Array<{ role: 'user' | 'assistant'; content: string }> }) {
    this.ensureSignedInForAi();
    return apiJson<{ reply: string; suggestedTask: string }>('/api/achievers/mentor-chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async generateWorkoutPlan(payload: { energyLevel: string; sorenessNote: string; goalFocus: string }) {
    this.ensureSignedInForAi();
    return apiJson<{ plan: { coachNote: string; dailyWorkout: any[]; weeklyWorkout: any[] } }>('/api/achievers/workout-plan', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async checkExerciseForm(payload: { imageBase64: string; exercise: string }) {
    this.ensureSignedInForAi();
    return apiJson<{ feedback: string }>('/api/achievers/form-check', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async generateAiGoals(payload: { focusTopic: string; timeframe: AchieversGoal['timeframe'] }) {
    this.ensureSignedInForAi();
    return apiJson<{ goals: AchieversGoal[]; profile: AchieversProfileState }>('/api/achievers/ai-goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async generateCode(payload: { language: string; prompt: string }) {
    this.ensureSignedInForAi();
    return apiJson<{ generated: { code: string; explanation: string; sampleStdin: string } }>('/api/achievers/code-generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async debugCode(payload: { language: string; code: string; stderr: string }) {
    this.ensureSignedInForAi();
    return apiJson<{ fix: { rootCause: string; fixedCode: string; explanation: string } }>('/api/achievers/code-debug', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async runCode(payload: { language: string; code: string; stdin?: string }) {
    this.ensureSignedInForAi();
    return apiJson<{ stdout: string; stderr: string; exitCode: number; runtime: string; durationMs: number }>(
      '/api/achievers/code-run',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  }

  static async scanTextbook(payload: { imageBase64?: string; noteText?: string; subject?: string }) {
    this.ensureSignedInForAi();
    return apiJson<{ scan: { summary: string; keyEquations: string[]; flashcards: Array<{ front: string; back: string }> }; profile: AchieversProfileState }>(
      '/api/achievers/scan-textbook',
      { method: 'POST', body: JSON.stringify(payload) }
    );
  }

  static async generateCustomTest(payload: { topic: string; difficulty?: string }) {
    this.ensureSignedInForAi();
    return apiJson<{ testId: string; questions: any[] }>('/api/achievers/custom-test', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  static async submitCustomTest(testId: string, answers: Record<string, number>) {
    this.ensureSignedInForAi();
    return apiJson<{
      profile: AchieversProfileState;
      score: number;
      total: number;
      finalDamage: number;
      xpGain: number;
      goldGain: number;
      reviewBreakdown?: Array<{
        id: string;
        selectedIndex: number | null;
        correctIndex: number;
        isCorrect: boolean;
        explanation: string;
      }>;
    }>('/api/achievers/custom-test/submit', {
      method: 'POST',
      body: JSON.stringify({ testId, answers }),
    });
  }

  static async generateWeeklyExam(customTopic?: string) {
    this.ensureSignedInForAi();
    return apiJson<{ globalState: AchieversGlobalState }>('/api/achievers/weekly/generate-exam', {
      method: 'POST',
      body: JSON.stringify({ customTopic }),
    });
  }

  static async submitWeeklyExam(answers: Record<string, number>) {
    this.ensureSignedInForAi();
    return apiJson<{ score: number; total: number; xpGain: number; goldGain: number; profile: AchieversProfileState; globalState: AchieversGlobalState }>(
      '/api/achievers/weekly/submit-exam',
      { method: 'POST', body: JSON.stringify({ answers }) }
    );
  }

  static async generateAiFlashcards(topic: string) {
    this.ensureSignedInForAi();
    return apiJson<{ profile: AchieversProfileState }>('/api/achievers/flashcards-generate', {
      method: 'POST',
      body: JSON.stringify({ topic }),
    });
  }
}
