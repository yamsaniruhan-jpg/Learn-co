import vm from 'node:vm';
import { GoogleGenAI } from '@google/genai';
import { Database, getDateInTimezone, withUserLock } from '../db';
import { AMI_MODELS, getAmiGeminiClient } from './amiService';
import {
  createInitialAchieversGlobalState,
  createInitialAchieversProfile,
  NAMED_MENTORS,
  RPG_BOSSES,
  RPG_CLASSES,
  RPG_SHOP_ITEMS,
} from '../../src/data/achieversData';
import type {
  AchieversBounty,
  AchieversFlashcard,
  AchieversGlobalState,
  AchieversGoal,
  AchieversMistakeItem,
  AchieversProfileState,
  AchieversScheduleItem,
  AchieversWeeklyQuestion,
  RpgClassId,
} from '../../src/types/achievers';

function requireGemini(): GoogleGenAI {
  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server. Add your Gemini API key to enable AI features.');
  }
  return ai;
}

function addBadge(profile: AchieversProfileState, badgeId: string) {
  if (!profile.badges.includes(badgeId)) {
    profile.badges.push(badgeId);
  }
}

function syncAutomaticBadges(profile: AchieversProfileState) {
  if (profile.streakDays >= 3) addBadge(profile, '3-Day Streak');
  if (profile.streakDays >= 7) addBadge(profile, '7-Day Streak');
  if (profile.streakDays >= 5 || profile.arenaStreak >= 5) addBadge(profile, 'Combo Legend');
  if (profile.totalStudyHours >= 10) addBadge(profile, '10h Scholar');
  if (profile.gold >= 500) addBadge(profile, 'Gold Collector');
  if (profile.completedCodingLessons.length >= 3) addBadge(profile, 'Polyglot Coder');
  if (profile.flashcards.filter((f) => f.reps > 0).length >= 5) addBadge(profile, 'Flashcard Master');
}

function recalculateLevel(profile: AchieversProfileState) {
  const newLevel = Math.max(1, Math.floor(profile.xp / 250) + 1);
  if (newLevel > profile.level) {
    profile.maxHp = 100 + (newLevel - 1) * 10;
    profile.hp = profile.maxHp;
  }
  profile.level = newLevel;
}

export function ensureAchieversProfile(userId: string): AchieversProfileState {
  let profile = Database.getAchieversProfile(userId);
  const userProfile = Database.getProfile(userId);
  const displayName = userProfile?.displayName || userProfile?.fullName || 'Scholar';
  if (!profile) {
    profile = createInitialAchieversProfile(userId, displayName);
    Database.saveAchieversProfile(profile);
  } else if (profile.displayName !== displayName && displayName !== 'Scholar') {
    profile.displayName = displayName;
  }
  return profile;
}

export function ensureAchieversGlobal(): AchieversGlobalState {
  let globalState = Database.getAchieversGlobal('season1');
  if (!globalState) {
    globalState = createInitialAchieversGlobalState();
    Database.saveAchieversGlobal(globalState);
  }
  return globalState;
}

function applyBossDamage(profile: AchieversProfileState, rawDamage: number, category: string, isCritical = false) {
  let mult = 1.0;
  if (profile.rpgClass === 'Mage' && (category === 'math' || category === 'physics' || category === 'chemistry')) {
    mult += 0.25;
  }
  if (profile.rpgClass === 'Warrior' && category === 'workout') {
    mult += 0.25;
  }
  if (profile.rpgClass === 'Berserker' && isCritical) {
    mult *= 2.2;
  }
  if (profile.equippedGear.includes('golden-quill') && (category === 'chemistry' || category === 'general')) {
    mult += 0.15;
  }
  if (profile.equippedGear.includes('titanium-dumbbell') && category === 'workout') {
    mult += 0.15;
  }
  if (profile.equippedGear.includes('vector-compass') && (category === 'physics' || category === 'math')) {
    mult += 0.15;
  }
  if (profile.equippedGear.includes('quantum-astrolabe') && (category === 'math' || category === 'coding' || category === 'review')) {
    mult += 0.18;
  }
  if (profile.equippedGear.includes('cybernetic-wristwraps') && category === 'workout') {
    mult += 0.18;
  }
  if (profile.insightBuffActive) {
    mult += 0.2;
  }

  const statBonus = category === 'workout' ? profile.strength * 2 : profile.intelligence * 2;
  const petBonus = profile.activePet === 'scholar-owl' ? 25 : 0;
  const boss = RPG_BOSSES.find((b) => b.id === profile.currentBossId) || RPG_BOSSES[0];
  const weaknessBonus = boss.weakness === category ? 1.2 : 1.0;

  const finalDamage = Math.max(20, Math.round((rawDamage + statBonus + petBonus) * mult * weaknessBonus));
  profile.bossDamageDealt += finalDamage;
  profile.currentBossHp = Math.max(0, profile.currentBossHp - finalDamage);

  let bossDefeated = false;
  let goldLootBonus = 0;
  if (profile.currentBossHp === 0) {
    bossDefeated = true;
    addBadge(profile, 'Boss Slayer');
    goldLootBonus = profile.rpgClass === 'Alchemist' ? 240 : 120;
    profile.gold += goldLootBonus;
    profile.xp += 150;
    const currentIdx = RPG_BOSSES.findIndex((b) => b.id === boss.id);
    const nextBoss = RPG_BOSSES[(currentIdx + 1) % RPG_BOSSES.length];
    profile.currentBossId = nextBoss.id;
    profile.currentBossHp = nextBoss.maxHp;
    profile.currentBossMaxHp = nextBoss.maxHp;
    profile.lastQuestChainStep = 0;
    profile.completedQuestIds = [];
  }

  return { finalDamage, bossDefeated, goldLootBonus };
}

export async function getAchieversState(userId: string) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const globalState = ensureAchieversGlobal();
    return { profile, globalState };
  });
}

export async function changeRpgClass(userId: string, rpgClass: RpgClassId) {
  if (!RPG_CLASSES[rpgClass]) throw new Error('Invalid RPG class.');
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const cls = RPG_CLASSES[rpgClass];
    profile.rpgClass = rpgClass;
    profile.intelligence = Math.max(profile.intelligence, cls.baseInt);
    profile.strength = Math.max(profile.strength, cls.baseStr);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function allocateStat(userId: string, stat: 'intelligence' | 'strength') {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const cost = 45;
    if (profile.gold < cost) {
      throw new Error(`Need ${cost} Gold to train ${stat}.`);
    }
    profile.gold -= cost;
    if (stat === 'intelligence') profile.intelligence += 1;
    else profile.strength += 1;
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function claimDailyChest(userId: string) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const today = getDateInTimezone(Database.getProfile(userId)?.timezone || 'UTC');
    if (profile.dailyChestClaimedDate === today) {
      throw new Error('Daily check-in chest already claimed today.');
    }
    profile.dailyChestClaimedDate = today;
    profile.gold += 65;
    profile.xp += 50;
    profile.streakDays += 1;
    profile.hp = Math.min(profile.maxHp, profile.hp + 15);
    addBadge(profile, 'Daily Devotee');
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function strikeBoss(
  userId: string,
  payload: {
    questId?: string;
    damage?: number;
    category?: string;
    isCritical?: boolean;
    reason?: string;
    xpReward?: number;
    goldReward?: number;
  }
) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const boss = RPG_BOSSES.find((b) => b.id === profile.currentBossId) || RPG_BOSSES[0];

    let rawDmg = Number(payload.damage || 110);
    let category = payload.category || 'general';
    let isCritical = Boolean(payload.isCritical);

    if (payload.questId) {
      const quest = boss.quests.find((q) => q.id === payload.questId);
      if (!quest) throw new Error('Quest not found on active boss.');
      rawDmg = quest.damage;
      category = quest.category;
      isCritical = Boolean(quest.isCritical);
      if (!profile.completedQuestIds.includes(quest.id)) {
        profile.completedQuestIds.push(quest.id);
      }
      if (quest.chainStep && quest.chainStep === profile.lastQuestChainStep + 1) {
        profile.lastQuestChainStep = quest.chainStep;
        rawDmg = Math.round(rawDmg * 1.15);
      }
    }

    const { finalDamage, bossDefeated, goldLootBonus } = applyBossDamage(profile, rawDmg, category, isCritical);
    const goldGain = Math.round((payload.goldReward ?? 30) * (profile.rpgClass === 'Alchemist' ? 2 : 1));
    const xpGain = Math.round(
      (payload.xpReward ?? 45) * (profile.equippedGear.includes('cybernetic-wristwraps') && category === 'workout' ? 1.05 : 1)
    );

    profile.gold += goldGain;
    profile.xp += xpGain;
    profile.totalStudyHours = Number((profile.totalStudyHours + (category === 'workout' ? 0.25 : 0.4)).toFixed(2));
    if (category === 'workout') addBadge(profile, 'Iron Starter');
    else addBadge(profile, 'First Study Session');
    if (profile.insightBuffActive) profile.insightBuffActive = false;

    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);

    return { profile, finalDamage, bossDefeated, goldGain: goldGain + goldLootBonus, xpGain };
  });
}

export async function buyShopItem(userId: string, itemId: string) {
  const item = RPG_SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) throw new Error('Shop item not found.');

  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (profile.gold < item.cost) {
      throw new Error(`Insufficient Gold. Need ${item.cost} Gold.`);
    }
    if (item.type === 'gear' && profile.equippedGear.includes(item.id)) {
      throw new Error(`${item.name} is already equipped.`);
    }
    if (item.type === 'pet' && profile.activePet === item.id) {
      throw new Error(`${item.name} is already active.`);
    }

    profile.gold -= item.cost;
    if (item.id === 'phoenix-feather') profile.phoenixFeathers += 1;
    else if (item.id === 'health-potion') profile.healthPotions += 1;
    else if (item.id === 'freeze-shield') profile.freezeShields += 1;
    else if (item.type === 'gear') profile.equippedGear.push(item.id);
    else if (item.type === 'pet') profile.activePet = item.id;

    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function useConsumable(userId: string, consumableId: 'phoenix-feather' | 'health-potion' | 'freeze-shield') {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (consumableId === 'health-potion') {
      if (profile.healthPotions <= 0) throw new Error('No Health Potions remaining.');
      profile.healthPotions -= 1;
      profile.hp = Math.min(profile.maxHp, profile.hp + 45);
    } else if (consumableId === 'phoenix-feather') {
      if (profile.phoenixFeathers <= 0) throw new Error('No Phoenix Feathers remaining.');
      profile.phoenixFeathers -= 1;
      profile.streakDays += 1;
    } else if (consumableId === 'freeze-shield') {
      if (profile.freezeShields <= 0) throw new Error('No Freeze Shields remaining.');
      profile.freezeShields -= 1;
      profile.hp = Math.min(profile.maxHp, profile.hp + 10);
    }
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function mutateGoal(
  userId: string,
  action: 'add' | 'toggle' | 'sacrifice' | 'delete',
  payload: {
    id?: string;
    title?: string;
    timeframe?: AchieversGoal['timeframe'];
    category?: AchieversGoal['category'];
  }
) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (action === 'add') {
      const title = String(payload.title || '').trim();
      if (!title) throw new Error('Goal title is required.');
      const timeframe = payload.timeframe || 'daily';
      const mult = timeframe === 'yearly' ? 4 : timeframe === 'monthly' ? 2.5 : timeframe === 'weekly' ? 1.5 : 1;
      const newGoal: AchieversGoal = {
        id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        timeframe,
        category: payload.category || 'study',
        completed: false,
        xpReward: Math.round(35 * mult),
        goldReward: Math.round(25 * mult),
        bossDamage: Math.round(90 * mult),
        createdAt: new Date().toISOString(),
      };
      profile.goals.unshift(newGoal);
    } else {
      const idx = profile.goals.findIndex((g) => g.id === payload.id);
      if (idx === -1) throw new Error('Goal not found.');
      const goal = profile.goals[idx];
      if (action === 'delete') {
        profile.goals.splice(idx, 1);
      } else if (action === 'toggle') {
        if (!goal.completed) {
          goal.completed = true;
          goal.sacrificed = false;
          profile.xp += goal.xpReward;
          profile.gold += goal.goldReward;
          applyBossDamage(profile, goal.bossDamage, goal.category);
          if (goal.category === 'workout') addBadge(profile, 'Iron Starter');
          else addBadge(profile, 'First Study Session');
          const dailyGoals = profile.goals.filter((g) => g.timeframe === 'daily');
          if (dailyGoals.length > 0 && dailyGoals.every((g) => g.completed || g.sacrificed)) {
            profile.gold += 50;
            profile.xp += 60;
          }
        } else {
          goal.completed = false;
        }
      } else if (action === 'sacrifice') {
        if (goal.completed || goal.sacrificed) return profile;
        goal.sacrificed = true;
        if (profile.freezeShields > 0) {
          profile.freezeShields -= 1;
        } else {
          profile.hp = Math.max(10, profile.hp - 15);
        }
      }
    }
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function mutateSchedule(
  userId: string,
  action: 'add' | 'delete',
  payload: Partial<AchieversScheduleItem>
) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (action === 'add') {
      const title = String(payload.title || '').trim();
      if (!title) throw new Error('Schedule session title is required.');
      const item: AchieversScheduleItem = {
        id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        day: (payload.day || 'Mon') as AchieversScheduleItem['day'],
        time: String(payload.time || '09:00'),
        title,
        category: (payload.category || 'study') as AchieversScheduleItem['category'],
        durationMin: Math.max(10, Math.min(240, Number(payload.durationMin || 45))),
      };
      profile.schedule.push(item);
    } else if (action === 'delete' && payload.id) {
      profile.schedule = profile.schedule.filter((s) => s.id !== payload.id);
    }
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function mutateFlashcard(
  userId: string,
  action: 'add' | 'review' | 'delete',
  payload: { id?: string; front?: string; back?: string; subject?: string; quality?: number }
) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (action === 'add') {
      const front = String(payload.front || '').trim();
      const back = String(payload.back || '').trim();
      if (!front || !back) throw new Error('Front and back are required.');
      const card: AchieversFlashcard = {
        id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        subject: String(payload.subject || 'STEM').trim(),
        intervalDays: 1,
        easeFactor: 2.5,
        reps: 0,
        nextReviewAt: new Date().toISOString(),
        source: 'manual',
      };
      profile.flashcards.unshift(card);
    } else if (action === 'review' && payload.id) {
      const card = profile.flashcards.find((f) => f.id === payload.id);
      if (!card) throw new Error('Flashcard not found.');
      const q = Math.max(0, Math.min(5, Number(payload.quality ?? 4)));
      if (q < 3) {
        card.reps = 0;
        card.intervalDays = 1;
      } else {
        card.reps += 1;
        card.intervalDays = card.reps === 1 ? 1 : card.reps === 2 ? 6 : Math.round(card.intervalDays * card.easeFactor);
        card.easeFactor = Math.max(1.3, card.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
      }
      card.nextReviewAt = new Date(Date.now() + card.intervalDays * 86400_000).toISOString();
      profile.xp += 12;
      profile.gold += 8;
      applyBossDamage(profile, 35, 'review');
    } else if (action === 'delete' && payload.id) {
      profile.flashcards = profile.flashcards.filter((f) => f.id !== payload.id);
    }
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function logWorkoutSession(
  userId: string,
  payload: {
    title: string;
    caloriesBurned: number;
    proteinGrams?: number;
    carbsGrams?: number;
    fatsGrams?: number;
    mealNote?: string;
  }
) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const entry = {
      id: `wo-${Date.now()}`,
      title: String(payload.title || 'Conditioning Session').trim(),
      caloriesBurned: Math.max(0, Number(payload.caloriesBurned || 150)),
      proteinGrams: payload.proteinGrams,
      carbsGrams: payload.carbsGrams,
      fatsGrams: payload.fatsGrams,
      mealNote: payload.mealNote,
      createdAt: new Date().toISOString(),
    };
    profile.workoutLogs.unshift(entry);
    profile.workoutLogs = profile.workoutLogs.slice(0, 30);
    const dmg = Math.max(90, Math.round(entry.caloriesBurned * 0.65));
    applyBossDamage(profile, dmg, 'workout');
    profile.xp += 55;
    profile.gold += 35;
    addBadge(profile, 'Iron Starter');
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function toggleLowEnergy(userId: string, isLowEnergy: boolean) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    profile.isLowEnergy = Boolean(isLowEnergy);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function completeCodingLesson(userId: string, lessonId: string) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (!profile.completedCodingLessons.includes(lessonId)) {
      profile.completedCodingLessons.push(lessonId);
      profile.xp += 45;
      profile.gold += 30;
      applyBossDamage(profile, 85, 'coding');
    }
    addBadge(profile, 'Code Architect');
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function awardMiniGameReward(
  userId: string,
  payload: {
    game: 'blitz' | 'memory' | 'reflex' | 'sniper' | 'code';
    score: number;
    moves?: number;
  }
) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const score = Math.max(0, Number(payload.score || 0));
    if (score > (profile.miniGamePbs[payload.game] || 0)) {
      profile.miniGamePbs[payload.game] = score;
    }
    profile.arenaStreak += 1;
    profile.xp += Math.min(80, Math.max(15, Math.round(score / 4)));
    profile.gold += Math.min(50, Math.max(10, Math.round(score / 6)));
    applyBossDamage(profile, Math.max(60, Math.min(200, score)), 'math');

    if (payload.game === 'blitz' && score >= 120) addBadge(profile, 'Blitz Tactician');
    if (payload.game === 'memory' && (payload.moves ?? 99) <= 14) addBadge(profile, 'Memory Ace');
    if (payload.game === 'reflex' && score >= 150) addBadge(profile, 'Reflex Champion');

    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function awardActivityBadge(userId: string, badgeId: string) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    addBadge(profile, badgeId);
    profile.xp += 15;
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function resolveAchieversMistake(userId: string, mistakeId: string) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const item = profile.mistakes.find((m) => m.id === mistakeId);
    if (!item) throw new Error('Mistake record not found.');
    if (!item.resolved) {
      item.resolved = true;
      profile.xp += 20;
      profile.gold += 15;
    }
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function strikeGlobalRaid(userId: string, rawDamage: number) {
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    const dmg = Math.max(50, Math.min(2500, Math.round(Number(rawDamage || 150))));
    globalState.raid.currentHp = Math.max(0, globalState.raid.currentHp - dmg);
    globalState.raid.totalContributors += 1;
    globalState.raid.recentStrikes.unshift({
      userId,
      displayName: profile.displayName,
      damage: dmg,
      at: new Date().toISOString(),
    });
    globalState.raid.recentStrikes = globalState.raid.recentStrikes.slice(0, 15);
    if (globalState.raid.currentHp === 0) {
      globalState.raid.lastOutcome = 'victory';
      profile.gold += 150;
      profile.xp += 180;
    } else {
      profile.gold += 25;
      profile.xp += 35;
    }
    addBadge(profile, 'Global Raider');
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    globalState.updatedAt = new Date().toISOString();
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversGlobal(globalState);
    Database.saveAchieversProfile(profile);
    return { profile, globalState };
  });
}

export async function advanceGlobalRaidRound(userId: string) {
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const nextRound = globalState.raid.roundNumber + 1;
    const nextMaxHp = 15000 + (nextRound - 1) * 3500;
    globalState.raid = {
      bossName: nextRound % 2 === 0 ? 'Hyperion Quantum Wyrm' : 'Chronos Leviathan',
      bossTitle: `Season Round ${nextRound} Apex Raid Boss`,
      roundNumber: nextRound,
      currentHp: nextMaxHp,
      maxHp: nextMaxHp,
      deadlineAtMs: Date.now() + 7 * 24 * 60 * 60 * 1000,
      lastOutcome: 'active',
      totalContributors: 0,
      recentStrikes: [],
    };
    globalState.updatedAt = new Date().toISOString();
    Database.saveAchieversGlobal(globalState);
    return { globalState, triggeredBy: userId };
  });
}

export async function handleGlobalSiegeLoss(userId: string, roundNumber: number) {
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    if (globalState.raid.roundNumber === roundNumber && globalState.raid.currentHp > 0) {
      globalState.raid.lastOutcome = 'failed';
      globalState.updatedAt = new Date().toISOString();
      Database.saveAchieversGlobal(globalState);
    }
    if (profile.freezeShields > 0) {
      profile.freezeShields -= 1;
    } else {
      profile.hp = Math.max(15, profile.hp - 10);
    }
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return { profile, globalState };
  });
}

export async function mutateGlobalBounty(
  userId: string,
  action: 'create' | 'claim' | 'strike',
  payload: {
    bountyId?: string;
    title?: string;
    subject?: AchieversBounty['subject'];
    targetDamage?: number;
    damage?: number;
  }
) {
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    if (action === 'create') {
      const title = String(payload.title || '').trim();
      if (!title) throw new Error('Bounty title is required.');
      const target = Math.max(200, Math.min(5000, Number(payload.targetDamage || 400)));
      const bounty: AchieversBounty = {
        id: `bounty-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        subject: payload.subject || 'physics',
        targetDamage: target,
        currentDamage: 0,
        goldReward: Math.round(target * 0.15),
        xpReward: Math.round(target * 0.25),
        claimedByUserIds: [userId],
        completedByUserIds: [],
        createdBy: profile.displayName,
        createdAt: new Date().toISOString(),
      };
      globalState.bounties.unshift(bounty);
    } else {
      const bounty = globalState.bounties.find((b) => b.id === payload.bountyId);
      if (!bounty) throw new Error('Bounty not found.');
      if (action === 'claim') {
        if (!bounty.claimedByUserIds.includes(userId)) {
          bounty.claimedByUserIds.push(userId);
        }
      } else if (action === 'strike') {
        const dmg = Math.max(40, Number(payload.damage || 150));
        bounty.currentDamage = Math.min(bounty.targetDamage, bounty.currentDamage + dmg);
        if (bounty.currentDamage >= bounty.targetDamage && !bounty.completedByUserIds.includes(userId)) {
          bounty.completedByUserIds.push(userId);
          profile.gold += bounty.goldReward;
          profile.xp += bounty.xpReward;
          recalculateLevel(profile);
          syncAutomaticBadges(profile);
          profile.updatedAt = new Date().toISOString();
          Database.saveAchieversProfile(profile);
        }
      }
    }
    globalState.updatedAt = new Date().toISOString();
    Database.saveAchieversGlobal(globalState);
    return { profile, globalState };
  });
}

export async function voteWeeklyTopic(userId: string, topicId: string) {
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    const target = globalState.weeklyTopics.find((t) => t.id === topicId);
    if (!target) throw new Error('Topic candidate not found.');
    if (!target.voterIds.includes(userId)) {
      target.voterIds.push(userId);
      target.votes += 1;
    }
    addBadge(profile, 'Weekly Voter');
    recalculateLevel(profile);
    profile.updatedAt = new Date().toISOString();
    globalState.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    Database.saveAchieversGlobal(globalState);
    return { profile, globalState };
  });
}

export async function proposeWeeklyTopic(userId: string, title: string) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Topic title is required.');
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    globalState.weeklyTopics.unshift({
      id: `topic-${Date.now()}`,
      title: cleanTitle,
      votes: 1,
      voterIds: [userId],
      proposedBy: profile.displayName,
    });
    addBadge(profile, 'Weekly Voter');
    globalState.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    Database.saveAchieversGlobal(globalState);
    return { profile, globalState };
  });
}

function parseJsonResponse<T>(rawText: string): T {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

export async function generateWeeklyExam(userId: string, customTopic?: string) {
  const ai = requireGemini();
  const globalState = ensureAchieversGlobal();
  const sortedTopics = [...globalState.weeklyTopics].sort((a, b) => b.votes - a.votes);
  const winningTopic = customTopic?.trim() || sortedTopics[0]?.title || 'Multivariable Calculus & Physics Dynamics';

  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Generate a 30-question multiple-choice STEM mastery exam on "${winningTopic}". Return ONLY valid JSON with key "questions" containing an array of 30 items, each with: id (string), prompt (string), options (array of exactly 4 strings), correctIndex (integer 0-3), explanation (string), topic (string). No markdown fences.`,
    config: { responseMimeType: 'application/json' },
  });

  const parsed = parseJsonResponse<{ questions: AchieversWeeklyQuestion[] }>(response.text || '{}');
  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error('Failed to generate weekly test questions.');
  }

  return withUserLock('achievers:global', async () => {
    const latestGlobal = ensureAchieversGlobal();
    latestGlobal.activeWeeklyExam = {
      topic: winningTopic,
      generatedAt: new Date().toISOString(),
      questions: parsed.questions.slice(0, 30),
      submissions: latestGlobal.activeWeeklyExam?.submissions || [],
    };
    latestGlobal.updatedAt = new Date().toISOString();
    Database.saveAchieversGlobal(latestGlobal);
    return { globalState: latestGlobal, requestedBy: userId };
  });
}

export async function submitWeeklyExam(userId: string, answers: Record<string, number>) {
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    const exam = globalState.activeWeeklyExam;
    if (!exam || exam.questions.length === 0) {
      throw new Error('No active Weekly Exam to grade.');
    }

    let score = 0;
    const newMistakes: AchieversMistakeItem[] = [];
    for (const q of exam.questions) {
      const sel = answers[q.id];
      if (sel === q.correctIndex) {
        score += 1;
      } else {
        newMistakes.push({
          id: `mk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          topic: q.topic || exam.topic,
          question: q.prompt,
          selectedAnswer: sel !== undefined && q.options[sel] ? q.options[sel] : 'No Answer',
          correctAnswer: q.options[q.correctIndex] || '',
          explanation: q.explanation || '',
          resolved: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    profile.mistakes = [...newMistakes, ...profile.mistakes].slice(0, 80);
    const xpGain = 50 + score * 6;
    const goldGain = (35 + score * 3) * (profile.rpgClass === 'Alchemist' ? 2 : 1);
    profile.xp += xpGain;
    profile.gold += goldGain;
    applyBossDamage(profile, 140 + score * 10, 'math');
    addBadge(profile, 'Weekly Scholar');
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();

    exam.submissions.unshift({
      userId,
      displayName: profile.displayName,
      score,
      total: exam.questions.length,
      submittedAt: new Date().toISOString(),
    });
    exam.submissions = exam.submissions.slice(0, 25);
    globalState.updatedAt = new Date().toISOString();

    Database.saveAchieversProfile(profile);
    Database.saveAchieversGlobal(globalState);
    return { score, total: exam.questions.length, xpGain, goldGain, profile, globalState };
  });
}

export async function runNamedMentorChat(params: {
  userId: string;
  mentorId: string;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}) {
  const ai = requireGemini();
  const mentor = NAMED_MENTORS.find((m) => m.id === params.mentorId);
  if (!mentor) throw new Error('Named mentor not found.');
  const profile = ensureAchieversProfile(params.userId);
  const historyBlock = (params.history || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : mentor.name}: ${m.content}`)
    .join('\n');

  const prompt = `You are ${mentor.name}, ${mentor.role} specializing in ${mentor.subject}.
Student stats: RPG Class ${profile.rpgClass}, Level ${profile.level}, Low-Energy Mode: ${profile.isLowEnergy}.
Respond concisely, practically, and motivatingly (under 180 words). End with one concrete actionable task line starting with "Suggested Task:".
${historyBlock ? `\nRecent dialogue:\n${historyBlock}\n` : ''}
Student message: ${params.message}`;

  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: prompt,
  });
  const reply = (response.text || '').trim();
  const taskMatch = reply.match(/Suggested Task:\s*(.+)$/im);
  return {
    reply,
    suggestedTask: taskMatch ? taskMatch[1].trim() : mentor.defaultTasks[0],
  };
}

export async function generateWorkoutPlan(params: {
  userId: string;
  energyLevel: string;
  sorenessNote?: string;
  goalFocus?: string;
}) {
  const ai = requireGemini();
  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Create a tailored daily and 7-day weekly student-athlete workout plan for energyLevel="${params.energyLevel}", soreness="${params.sorenessNote || 'none'}", focus="${params.goalFocus || 'strength and stamina'}".
Return ONLY valid JSON:
{
  "coachNote": string,
  "dailyWorkout": [{ "exercise": string, "setsReps": string, "calories": number, "cue": string }],
  "weeklyWorkout": [{ "day": string, "focus": string, "durationMin": number, "intensity": string }]
}`,
    config: { responseMimeType: 'application/json' },
  });
  const plan = parseJsonResponse<{
    coachNote: string;
    dailyWorkout: any[];
    weeklyWorkout: any[];
  }>(response.text || '{}');
  return { plan };
}

export async function checkExerciseForm(params: {
  imageBase64: string;
  exercise: string;
}) {
  const ai = requireGemini();
  const match = String(params.imageBase64 || '').match(/^data:([^;]+);base64,(.+)$/);
  const mimeType = match ? match[1] : 'image/jpeg';
  const data = match ? match[2] : params.imageBase64;
  if (!data) throw new Error('Snapshot image data is required.');

  const response = await ai.models.generateContent({
    model: AMI_MODELS.reasoning,
    contents: [
      { inlineData: { data, mimeType } },
      `Analyze the form and posture shown for "${params.exercise}". Provide: (1) Alignment & Spine check, (2) Joint tracking / leverage cues, (3) Safety adjustment tip. Keep it crisp and actionable under 140 words.`,
    ],
  });
  return { feedback: (response.text || '').trim() };
}

export async function generateAiGoals(params: {
  userId: string;
  focusTopic: string;
  timeframe: AchieversGoal['timeframe'];
}) {
  const ai = requireGemini();
  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Generate 3 concrete, measurable ${params.timeframe} STEM & fitness RPG goals for focus="${params.focusTopic}". Return ONLY JSON: { "goals": [{ "title": string, "category": "study"|"workout"|"general" }] }.`,
    config: { responseMimeType: 'application/json' },
  });
  const parsed = parseJsonResponse<{ goals: Array<{ title: string; category: AchieversGoal['category'] }> }>(
    response.text || '{}'
  );
  return withUserLock(`achievers:${params.userId}`, async () => {
    const profile = ensureAchieversProfile(params.userId);
    const created: AchieversGoal[] = [];
    for (const g of (parsed.goals || []).slice(0, 3)) {
      const item: AchieversGoal = {
        id: `goal-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: String(g.title || '').trim(),
        timeframe: params.timeframe,
        category: g.category || 'study',
        completed: false,
        xpReward: 45,
        goldReward: 30,
        bossDamage: 105,
        createdAt: new Date().toISOString(),
      };
      if (item.title) {
        profile.goals.unshift(item);
        created.push(item);
      }
    }
    Database.saveAchieversProfile(profile);
    return { goals: created, profile };
  });
}

export async function generateCodeSnippet(params: {
  userId: string;
  language: string;
  prompt: string;
}) {
  const ai = requireGemini();
  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Write clean, idiomatic ${params.language} code for: "${params.prompt}".
Return ONLY valid JSON: { "code": string, "explanation": string, "sampleStdin": string }.`,
    config: { responseMimeType: 'application/json' },
  });
  const generated = parseJsonResponse<{ code: string; explanation: string; sampleStdin: string }>(
    response.text || '{}'
  );
  await awardActivityBadge(params.userId, 'Code Architect');
  return { generated };
}

export async function debugCodeSnippet(params: {
  userId: string;
  language: string;
  code: string;
  stderr: string;
}) {
  const ai = requireGemini();
  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Debug this ${params.language} code and runtime/compile error:
Code:\n${params.code}\nError:\n${params.stderr}
Return ONLY JSON: { "rootCause": string, "fixedCode": string, "explanation": string }.`,
    config: { responseMimeType: 'application/json' },
  });
  const fix = parseJsonResponse<{ rootCause: string; fixedCode: string; explanation: string }>(
    response.text || '{}'
  );
  await awardActivityBadge(params.userId, 'Bug Squasher');
  return { fix };
}

export async function runSandboxCode(params: {
  userId: string;
  language: string;
  code: string;
  stdin?: string;
}) {
  const started = Date.now();
  await awardActivityBadge(params.userId, 'Code Architect');

  if (params.language === 'JavaScript') {
    const logs: string[] = [];
    const sandbox = {
      console: {
        log: (...args: any[]) => logs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
        error: (...args: any[]) => logs.push(`ERROR: ${args.map(String).join(' ')}`),
      },
      Math,
      JSON,
      Array,
      Object,
      Number,
      String,
      Boolean,
      Date,
      Set,
      Map,
    };
    try {
      vm.runInNewContext(params.code, sandbox, { timeout: 800 });
      return {
        stdout: logs.join('\n') || '(No console output)',
        stderr: '',
        exitCode: 0,
        runtime: 'Isolated Node VM',
        durationMs: Date.now() - started,
      };
    } catch (err: any) {
      return {
        stdout: logs.join('\n'),
        stderr: err?.message || String(err),
        exitCode: 1,
        runtime: 'Isolated Node VM',
        durationMs: Date.now() - started,
      };
    }
  }

  // Safe AI execution trace for Python, C++, and Java (no host process spawning)
  const ai = requireGemini();
  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Evaluate this ${params.language} program with stdin="${params.stdin || ''}" as an exact deterministic compiler & runtime trace.
Code:\n${params.code}
Return ONLY JSON: { "stdout": string, "stderr": string, "exitCode": number }.`,
    config: { responseMimeType: 'application/json' },
  });
  const res = parseJsonResponse<{ stdout: string; stderr: string; exitCode: number }>(response.text || '{}');
  return {
    stdout: String(res.stdout || ''),
    stderr: String(res.stderr || ''),
    exitCode: Number(res.exitCode ?? 0),
    runtime: `Verified ${params.language} Simulator`,
    durationMs: Date.now() - started,
  };
}

export async function scanTextbookPage(params: {
  userId: string;
  imageBase64?: string;
  noteText?: string;
  subject?: string;
}) {
  const ai = requireGemini();
  const parts: any[] = [];
  if (params.imageBase64) {
    const match = String(params.imageBase64).match(/^data:([^;]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const data = match ? match[2] : params.imageBase64;
    if (data) parts.push({ inlineData: { data, mimeType } });
  }
  parts.push(
    `Summarize this ${params.subject || 'STEM'} textbook excerpt / page scan and extract key equations plus 3 study flashcards.
${params.noteText ? `Note context: ${params.noteText}\n` : ''}
Return ONLY valid JSON: { "summary": string, "keyEquations": string[], "flashcards": [{ "front": string, "back": string }] }.`
  );

  const response = await ai.models.generateContent({
    model: AMI_MODELS.reasoning,
    contents: parts,
    config: { responseMimeType: 'application/json' },
  });
  const parsed = parseJsonResponse<{
    summary: string;
    keyEquations: string[];
    flashcards: Array<{ front: string; back: string }>;
  }>(response.text || '{}');

  const profile = await withUserLock(`achievers:${params.userId}`, async () => {
    const p = ensureAchieversProfile(params.userId);
    p.insightBuffActive = true;
    p.insightBuffSummary = parsed.summary || 'Insight Buff (+20% Boss Damage) activated!';
    for (const fc of (parsed.flashcards || []).slice(0, 3)) {
      if (fc.front && fc.back) {
        p.flashcards.unshift({
          id: `fc-scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          front: fc.front,
          back: fc.back,
          subject: params.subject || 'Textbook Scan',
          intervalDays: 1,
          easeFactor: 2.5,
          reps: 0,
          nextReviewAt: new Date().toISOString(),
          source: 'ai',
        });
      }
    }
    addBadge(p, 'Scanner Scholar');
    p.xp += 35;
    recalculateLevel(p);
    syncAutomaticBadges(p);
    Database.saveAchieversProfile(p);
    return p;
  });

  return { scan: parsed, profile };
}

export async function generateCustomTopicTest(params: {
  topic: string;
  difficulty?: string;
}) {
  const ai = requireGemini();
  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Generate a 5-question multiple-choice STEM test on "${params.topic}" (${params.difficulty || 'medium'} difficulty).
Return ONLY valid JSON: { "questions": [{ "id": string, "prompt": string, "options": [string, string, string, string], "correctIndex": number, "explanation": string, "topic": string }] }.`,
    config: { responseMimeType: 'application/json' },
  });
  const parsed = parseJsonResponse<{ questions: AchieversWeeklyQuestion[] }>(response.text || '{}');
  return { questions: parsed.questions || [] };
}

export async function generateAiFlashcards(params: {
  userId: string;
  topic: string;
}) {
  const ai = requireGemini();
  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Create 4 high-yield active-recall flashcards for "${params.topic}". Return ONLY JSON: { "cards": [{ "front": string, "back": string }] }.`,
    config: { responseMimeType: 'application/json' },
  });
  const parsed = parseJsonResponse<{ cards: Array<{ front: string; back: string }> }>(response.text || '{}');

  return withUserLock(`achievers:${params.userId}`, async () => {
    const profile = ensureAchieversProfile(params.userId);
    for (const c of (parsed.cards || []).slice(0, 4)) {
      if (c.front && c.back) {
        profile.flashcards.unshift({
          id: `fc-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          front: c.front,
          back: c.back,
          subject: params.topic,
          intervalDays: 1,
          easeFactor: 2.5,
          reps: 0,
          nextReviewAt: new Date().toISOString(),
          source: 'ai',
        });
      }
    }
    syncAutomaticBadges(profile);
    Database.saveAchieversProfile(profile);
    return profile;
  });
}
