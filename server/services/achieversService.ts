import { Database, getDateInTimezone, withUserLock } from '../db';
import { getAiCostConfig } from './aiCostConfig';
import { AiGateway } from './aiGateway';
import { ReusableQuestionBank } from './reusableQuestionBank';
import { assertStudyPayloadAllowed, assertStudyQueryAllowed } from './studyGuardrail';
import type { QuestionBankItem } from '../../src/types/curriculum';
import {
  createInitialAchieversGlobalState,
  CODING_COURSES,
  createInitialAchieversProfile,
  NAMED_MENTORS,
  RPG_ACHIEVEMENTS,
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

const CLAIMABLE_ACTIVITY_BADGES = new Set(['Code Architect', 'Graph Explorer', 'Bug Squasher']);
const KNOWN_ACHIEVEMENT_BADGES = new Set(RPG_ACHIEVEMENTS.map((badge) => badge.id));
const KNOWN_CODING_LESSONS = new Map(
  CODING_COURSES.flatMap((track) => track.lessons.map((lesson) => [lesson.id, lesson] as const))
);
const CUSTOM_TEST_MAX_QUESTIONS = 10;
const MAX_ACTIVE_BOUNTIES = 20;
const MAX_BOUNTIES_PER_DAY = 3;
const MAX_GOAL_REWARDS_PER_DAY = 10;
const MAX_WORKOUT_REWARDS_PER_DAY = 5;
const MAX_FLASHCARD_REVIEW_REWARDS_PER_DAY = 40;

function consumeDailyAllowance(
  profile: AchieversProfileState,
  dateField: 'dailyGoalRewardsDate' | 'dailyWorkoutRewardsDate' | 'dailyReviewRewardsDate',
  countField: 'dailyGoalRewardsCount' | 'dailyWorkoutRewardsCount' | 'dailyReviewRewardsCount',
  userId: string,
  limit: number
): boolean {
  const today = todayForProfile(userId);
  if (profile[dateField] !== today) {
    profile[dateField] = today;
    profile[countField] = 0;
  }
  const used = profile[countField] || 0;
  if (used >= limit) return false;
  profile[countField] = used + 1;
  return true;
}

function todayForProfile(userId: string): string {
  return getDateInTimezone(Database.getProfile(userId)?.timezone || 'UTC');
}

function boundedInteger(value: unknown, fallback: number, min: number, max: number): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, Math.round(numeric)));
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

function applyBossDamage(
  profile: AchieversProfileState,
  rawDamage: number,
  category: string,
  isCritical = false,
  awardDefeatRewards = true
) {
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
    if (awardDefeatRewards) {
      addBadge(profile, 'Boss Slayer');
      goldLootBonus = profile.rpgClass === 'Alchemist' ? 240 : 120;
      profile.gold += goldLootBonus;
      profile.xp += 150;
    }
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
  if (stat !== 'intelligence' && stat !== 'strength') {
    throw new Error('Invalid stat. Must be intelligence or strength.');
  }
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

    let rawDmg = 110;
    let category = payload.category || 'general';
    let isCritical = false;
    let goldGain = 30;
    let xpGain = 45;
    let awardDefeatRewards = false;
    let awardStudyTime = false;

    if (payload.questId) {
      const quest = boss.quests.find((q) => q.id === payload.questId);
      if (!quest) throw new Error('Quest not found on active boss.');
      rawDmg = quest.damage;
      category = quest.category;
      isCritical = Boolean(quest.isCritical);
      if (!profile.completedQuestIds.includes(quest.id)) {
        profile.completedQuestIds.push(quest.id);
        // Quest completion awards belong to the first clear only. Re-strikes
        // remain available for gameplay damage but cannot mint more currency.
        goldGain = 30;
        xpGain = 45;
        awardDefeatRewards = true;
        awardStudyTime = true;
      } else {
        goldGain = 0;
        xpGain = 0;
      }
      if (quest.chainStep && quest.chainStep === profile.lastQuestChainStep + 1) {
        profile.lastQuestChainStep = quest.chainStep;
        rawDmg = Math.round(rawDmg * 1.15);
      }
    } else {
      // Free strikes are practice strikes: never trust client reward, damage,
      // or critical-hit assertions. They still deal damage, but no currency.
      goldGain = 0;
      xpGain = 0;
      isCritical = false;
    }

    const { finalDamage, bossDefeated, goldLootBonus } = applyBossDamage(
      profile,
      rawDmg,
      category,
      isCritical,
      awardDefeatRewards
    );
    goldGain = Math.round(goldGain * (profile.rpgClass === 'Alchemist' ? 2 : 1));
    xpGain = Math.round(
      xpGain * (profile.equippedGear.includes('cybernetic-wristwraps') && category === 'workout' ? 1.05 : 1)
    );

    profile.gold += goldGain;
    profile.xp += xpGain;
    if (awardStudyTime) {
      profile.totalStudyHours = Number((profile.totalStudyHours + (category === 'workout' ? 0.25 : 0.4)).toFixed(2));
    }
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
  if (!['phoenix-feather', 'health-potion', 'freeze-shield'].includes(consumableId)) {
    throw new Error('Invalid consumable item.');
  }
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
  if (!['add', 'toggle', 'sacrifice', 'delete'].includes(action)) {
    throw new Error('Invalid goal action.');
  }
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
        if (goal.completed && !goal.rewardedAt) {
          // Legacy goals were rewarded at completion but have no marker; do
          // not let a delete-recreate cycle mint rewards for the same title.
          goal.rewardedAt = goal.createdAt;
        }
        profile.goals.splice(idx, 1);
      } else if (action === 'toggle') {
        if (!goal.completed) {
          goal.completed = true;
          goal.sacrificed = false;
          if (
            !goal.rewardedAt &&
            consumeDailyAllowance(profile, 'dailyGoalRewardsDate', 'dailyGoalRewardsCount', userId, MAX_GOAL_REWARDS_PER_DAY)
          ) {
            goal.rewardedAt = new Date().toISOString();
            profile.xp += goal.xpReward;
            profile.gold += goal.goldReward;
            applyBossDamage(profile, goal.bossDamage, goal.category);
            if (goal.category === 'workout') addBadge(profile, 'Iron Starter');
            else addBadge(profile, 'First Study Session');
            const today = todayForProfile(userId);
            const dailyGoals = profile.goals.filter((g) => g.timeframe === 'daily');
            if (
              profile.dailyGoalBonusDate !== today &&
              dailyGoals.length > 0 &&
              dailyGoals.every((g) => g.completed || g.sacrificed)
            ) {
              profile.dailyGoalBonusDate = today;
              profile.gold += 50;
              profile.xp += 60;
            }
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
  if (action !== 'add' && action !== 'delete') {
    throw new Error('Invalid schedule action.');
  }
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (action === 'add') {
      const title = String(payload.title || '').trim();
      if (!title) throw new Error('Schedule session title is required.');
      const rawDuration = Number(payload.durationMin ?? 45);
      const item: AchieversScheduleItem = {
        id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        day: (payload.day || 'Mon') as AchieversScheduleItem['day'],
        time: String(payload.time || '09:00'),
        title,
        category: (payload.category || 'study') as AchieversScheduleItem['category'],
        durationMin: Math.max(10, Math.min(240, Number.isFinite(rawDuration) ? rawDuration : 45)),
      };
      profile.schedule.push(item);
    } else if (action === 'delete') {
      if (!payload.id) throw new Error('Schedule item id is required.');
      const before = profile.schedule.length;
      profile.schedule = profile.schedule.filter((s) => s.id !== payload.id);
      if (profile.schedule.length === before) throw new Error('Schedule item not found.');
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
  if (!['add', 'review', 'delete'].includes(action)) {
    throw new Error('Invalid flashcard action.');
  }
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
    } else if (action === 'review') {
      if (!payload.id) throw new Error('Flashcard id is required.');
      const card = profile.flashcards.find((f) => f.id === payload.id);
      if (!card) throw new Error('Flashcard not found.');
      const dueAt = new Date(card.nextReviewAt).getTime();
      if (Number.isFinite(dueAt) && dueAt > Date.now()) {
        throw new Error('Flashcard is not due for review yet.');
      }
      const rawQ = payload.quality === undefined ? 4 : Number(payload.quality);
      if (!Number.isFinite(rawQ) || rawQ < 0 || rawQ > 5) {
        throw new Error('Flashcard quality rating must be between 0 and 5.');
      }
      const q = Math.round(rawQ);
      if (q < 3) {
        card.reps = 0;
        card.intervalDays = 1;
      } else {
        card.reps += 1;
        card.intervalDays = card.reps === 1 ? 1 : card.reps === 2 ? 6 : Math.round(card.intervalDays * card.easeFactor);
        card.easeFactor = Math.max(1.3, card.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
      }
      card.nextReviewAt = new Date(Date.now() + card.intervalDays * 86400_000).toISOString();
      if (
        consumeDailyAllowance(
          profile,
          'dailyReviewRewardsDate',
          'dailyReviewRewardsCount',
          userId,
          MAX_FLASHCARD_REVIEW_REWARDS_PER_DAY
        )
      ) {
        profile.xp += 12;
        profile.gold += 8;
        applyBossDamage(profile, 35, 'review');
      }
    } else if (action === 'delete') {
      if (!payload.id) throw new Error('Flashcard id is required.');
      const before = profile.flashcards.length;
      profile.flashcards = profile.flashcards.filter((f) => f.id !== payload.id);
      if (profile.flashcards.length === before) throw new Error('Flashcard not found.');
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
      caloriesBurned: boundedInteger(payload.caloriesBurned, 150, 0, 2000),
      proteinGrams: payload.proteinGrams,
      carbsGrams: payload.carbsGrams,
      fatsGrams: payload.fatsGrams,
      mealNote: payload.mealNote,
      createdAt: new Date().toISOString(),
    };
    profile.workoutLogs.unshift(entry);
    profile.workoutLogs = profile.workoutLogs.slice(0, 30);
    if (
      consumeDailyAllowance(
        profile,
        'dailyWorkoutRewardsDate',
        'dailyWorkoutRewardsCount',
        userId,
        MAX_WORKOUT_REWARDS_PER_DAY
      )
    ) {
      const dmg = Math.max(90, Math.min(500, Math.round(entry.caloriesBurned * 0.65)));
      applyBossDamage(profile, dmg, 'workout');
      profile.xp += 55;
      profile.gold += 35;
      addBadge(profile, 'Iron Starter');
    }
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

export async function completeCodingLesson(
  userId: string,
  lessonId: string,
  checkpointIndex?: number
) {
  const normalizedLessonId = String(lessonId || '').trim();
  const lesson = KNOWN_CODING_LESSONS.get(normalizedLessonId);
  if (!lesson) {
    throw new Error('Coding lesson not found.');
  }
  if (checkpointIndex !== lesson.correctOptionIndex) {
    throw new Error('Lesson checkpoint answer is incorrect.');
  }
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (!profile.completedCodingLessons.includes(normalizedLessonId)) {
      profile.completedCodingLessons.push(normalizedLessonId);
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
  const allowedGames = new Set(['blitz', 'memory', 'reflex', 'sniper', 'code']);
  if (!allowedGames.has(payload.game)) throw new Error('Unknown mini-game.');
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const score = boundedInteger(payload.score, 0, 0, 10_000);
    if (score > (profile.miniGamePbs[payload.game] || 0)) {
      profile.miniGamePbs[payload.game] = score;
    }
    profile.arenaStreak += 1;

    const today = todayForProfile(userId);
    if (profile.miniGameRewardDate !== today) {
      profile.miniGameRewardDate = today;
      profile.rewardedMiniGames = [];
    }
    const rewarded = new Set(profile.rewardedMiniGames || []);
    const firstRewardForGameToday = !rewarded.has(payload.game);
    if (firstRewardForGameToday) {
      rewarded.add(payload.game);
      profile.rewardedMiniGames = [...rewarded];
      profile.xp += Math.min(80, Math.max(15, Math.round(score / 4)));
      profile.gold += Math.min(50, Math.max(10, Math.round(score / 6)));
      applyBossDamage(profile, Math.max(60, Math.min(200, score)), 'math');
    }

    if (payload.game === 'blitz' && score >= 120) addBadge(profile, 'Blitz Tactician');
    if (payload.game === 'memory' && boundedInteger(payload.moves, 99, 1, 500) <= 14) addBadge(profile, 'Memory Ace');
    if (payload.game === 'reflex' && score >= 150) addBadge(profile, 'Reflex Champion');

    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return profile;
  });
}

export async function awardActivityBadge(userId: string, badgeId: string) {
  const normalizedBadge = String(badgeId || '').trim();
  if (!KNOWN_ACHIEVEMENT_BADGES.has(normalizedBadge)) {
    throw new Error('Unknown achievement badge.');
  }
  if (!CLAIMABLE_ACTIVITY_BADGES.has(normalizedBadge)) {
    throw new Error('This badge is granted automatically by its activity.');
  }
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    if (!profile.badges.includes(normalizedBadge)) {
      addBadge(profile, normalizedBadge);
      profile.xp += 15;
    }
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

export async function strikeGlobalRaid(userId: string, _rawDamage?: number) {
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    if (globalState.raid.currentHp <= 0 || globalState.raid.lastOutcome !== 'active') {
      throw new Error('The raid boss is not active. Wait for the next round.');
    }
    const dmg = Math.max(50, Math.min(2500, 160 + profile.intelligence * 2));
    const rewardKey = `${globalState.seasonId}:${globalState.raid.roundNumber}`;
    const firstStrikeThisRound = profile.lastRaidRewardKey !== rewardKey;
    if (firstStrikeThisRound) {
      profile.lastRaidRewardKey = rewardKey;
      globalState.raid.totalContributors += 1;
    }
    globalState.raid.currentHp = Math.max(0, globalState.raid.currentHp - dmg);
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
    } else if (firstStrikeThisRound) {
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
    const raid = globalState.raid;
    const deadlinePassed = raid.deadlineAtMs > 0 && Date.now() >= raid.deadlineAtMs;
    if (raid.currentHp > 0 && !deadlinePassed) {
      throw new Error('The raid is still active. Defeat the boss or wait for the round deadline.');
    }
    if (raid.lastOutcome === 'active' && raid.currentHp > 0 && !deadlinePassed) {
      throw new Error('The raid round cannot be advanced yet.');
    }
    const nextRound = raid.roundNumber + 1;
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
    const raid = globalState.raid;
    if (raid.roundNumber !== roundNumber) {
      throw new Error('The raid round has already changed.');
    }
    if (raid.currentHp <= 0 || raid.lastOutcome !== 'active') {
      throw new Error('The raid is no longer active.');
    }
    const deadlinePassed = raid.deadlineAtMs > 0 && Date.now() >= raid.deadlineAtMs;
    if (deadlinePassed) {
      raid.lastOutcome = 'failed';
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
  if (!['create', 'claim', 'strike'].includes(action)) {
    throw new Error('Invalid bounty action.');
  }
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    if (action === 'create') {
      const title = String(payload.title || '').trim();
      if (!title) throw new Error('Bounty title is required.');
      if (globalState.bounties.length >= MAX_ACTIVE_BOUNTIES) {
        throw new Error('The bounty board is full. Complete an existing bounty first.');
      }
      const today = todayForProfile(userId);
      if (profile.dailyBountyCreatedDate !== today) {
        profile.dailyBountyCreatedDate = today;
        profile.dailyBountyCreatedCount = 0;
      }
      if ((profile.dailyBountyCreatedCount || 0) >= MAX_BOUNTIES_PER_DAY) {
        throw new Error('Daily bounty creation limit reached.');
      }
      profile.dailyBountyCreatedCount = (profile.dailyBountyCreatedCount || 0) + 1;
      const target = boundedInteger(payload.targetDamage, 400, 200, 5000);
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
        createdByUserId: userId,
        createdAt: new Date().toISOString(),
      };
      globalState.bounties.unshift(bounty);
    } else {
      const bounty = globalState.bounties.find((b) => b.id === payload.bountyId);
      if (!bounty) throw new Error('Bounty not found.');
      if (action === 'claim') {
        if (bounty.currentDamage >= bounty.targetDamage) {
          throw new Error('Bounty is already complete.');
        }
        if (!bounty.claimedByUserIds.includes(userId)) {
          bounty.claimedByUserIds.push(userId);
        }
      } else if (action === 'strike') {
        if (!bounty.claimedByUserIds.includes(userId)) {
          throw new Error('Claim the bounty before contributing damage.');
        }
        if (bounty.currentDamage >= bounty.targetDamage) {
          throw new Error('Bounty is already complete.');
        }
        const dmg = Math.max(
          40,
          Math.min(
            500,
            150 + profile.intelligence * 2 + (bounty.subject === 'workout' ? profile.strength * 2 : 0)
          )
        );
        bounty.currentDamage = Math.min(bounty.targetDamage, bounty.currentDamage + dmg);
        if (bounty.currentDamage >= bounty.targetDamage && !bounty.completedByUserIds.includes(userId)) {
          bounty.completedByUserIds.push(userId);
          if (bounty.createdByUserId !== userId) {
            profile.gold += bounty.goldReward;
            profile.xp += bounty.xpReward;
            recalculateLevel(profile);
            syncAutomaticBadges(profile);
            profile.updatedAt = new Date().toISOString();
            Database.saveAchieversProfile(profile);
          }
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
  if (cleanTitle.length < 3 || cleanTitle.length > 160) {
    throw new Error('Topic title must be between 3 and 160 characters.');
  }
  assertStudyQueryAllowed([cleanTitle]);
  return withUserLock('achievers:global', async () => {
    const globalState = ensureAchieversGlobal();
    const profile = ensureAchieversProfile(userId);
    const today = todayForProfile(userId);
    if (profile.lastTopicProposalDate === today) {
      throw new Error('You can propose one weekly topic per day.');
    }
    if (
      globalState.weeklyTopics.some(
        (topic) => topic.title.trim().toLowerCase() === cleanTitle.toLowerCase()
      )
    ) {
      throw new Error('That topic is already on the ballot.');
    }
    profile.lastTopicProposalDate = today;
    globalState.weeklyTopics.unshift({
      id: `topic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      votes: 1,
      voterIds: [userId],
      proposedBy: profile.displayName,
      proposedByUserId: userId,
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
  if (!cleaned) {
    throw new Error('AI returned an empty JSON response.');
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const objStart = cleaned.indexOf('{');
    const objEnd = cleaned.lastIndexOf('}');
    if (objStart !== -1 && objEnd > objStart) {
      try {
        return JSON.parse(cleaned.slice(objStart, objEnd + 1)) as T;
      } catch {
        // fall through to array check
      }
    }
    const arrStart = cleaned.indexOf('[');
    const arrEnd = cleaned.lastIndexOf(']');
    if (arrStart !== -1 && arrEnd > arrStart) {
      return JSON.parse(cleaned.slice(arrStart, arrEnd + 1)) as T;
    }
    throw new Error('AI response contained malformed JSON. Please retry.');
  }
}

export async function generateWeeklyExam(userId: string, customTopic?: string) {
  const globalState = ensureAchieversGlobal();
  const existingExam = globalState.activeWeeklyExam;
  if (existingExam) {
    const elapsed = Date.now() - new Date(existingExam.generatedAt).getTime();
    if (Number.isFinite(elapsed) && elapsed < 24 * 60 * 60 * 1000) {
      throw new Error('A weekly exam was generated recently. Try again after the current exam window.');
    }
  }
  const sortedTopics = [...globalState.weeklyTopics].sort((a, b) => b.votes - a.votes);
  const winningTopic = customTopic?.trim() || sortedTopics[0]?.title || 'Multivariable Calculus & Physics Dynamics';
  assertStudyQueryAllowed([winningTopic]);

  const aiRes = await AiGateway.generateText({
    userId,
    feature: 'achievers_weekly_exam',
    prompt: `Generate a 30-question multiple-choice STEM mastery exam on "${winningTopic}". Return ONLY valid JSON with key "questions" containing 30 items: { id, prompt, options (4 strings), correctIndex (0-3), explanation, topic }.`,
    responseMimeType: 'application/json',
    thinkingLevel: 'LOW',
    bypassCache: true,
    maxOutputTokens: 16384,
  });

  const parsed = parseJsonResponse<{ questions: AchieversWeeklyQuestion[] }>(aiRes.text || '{}');
  assertStudyPayloadAllowed(parsed);
  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error('Failed to generate weekly test questions.');
  }

  const bankItems: QuestionBankItem[] = parsed.questions.slice(0, 30).map((q, idx) => ({
    id: `qb-wk-${Date.now()}-${idx}`,
    subjectId: 'math',
    examTracks: ['all'],
    chapterId: 'achievers-weekly',
    topicId: q.topic || winningTopic,
    conceptId: `concept-${(q.topic || winningTopic).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    difficulty: 'medium',
    verificationStatus: 'ai_synthesized',
    questionType: 'multiple_choice',
    questionText: q.prompt,
    options: Array.isArray(q.options) ? q.options : [],
    correctAnswer: Array.isArray(q.options) && q.options[q.correctIndex] ? q.options[q.correctIndex] : '',
    explanation: q.explanation || '',
    stepByStepSolution: [],
    hints: [],
    tags: ['math', winningTopic],
    source: 'Achievers Weekly Exam',
    version: 1,
  }));
  ReusableQuestionBank.storeGeneratedBatch({
    subject: 'math',
    topic: winningTopic,
    difficulty: 'medium',
    questionType: 'multiple_choice',
    questions: bankItems,
    createdByUserId: userId,
  });

  return withUserLock('achievers:global', async () => {
    const latestGlobal = ensureAchieversGlobal();
    latestGlobal.activeWeeklyExam = {
      topic: winningTopic,
      generatedAt: new Date().toISOString(),
      questions: parsed.questions.slice(0, 30),
      submissions: [],
      rewardedUserIds: [],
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
    const examId = exam.generatedAt;
    const alreadyRewarded = Boolean(exam.rewardedUserIds?.includes(userId));
    const xpGain = alreadyRewarded ? 0 : 50 + score * 6;
    const goldGain = alreadyRewarded ? 0 : (35 + score * 3) * (profile.rpgClass === 'Alchemist' ? 2 : 1);
    if (!alreadyRewarded) {
      profile.xp += xpGain;
      profile.gold += goldGain;
      applyBossDamage(profile, 140 + score * 10, 'math');
      exam.rewardedUserIds = [...new Set([...(exam.rewardedUserIds || []), userId])];
    }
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
    return { score, total: exam.questions.length, xpGain, goldGain, alreadyRewarded, examId, profile, globalState };
  });
}

export async function runNamedMentorChat(params: {
  userId: string;
  mentorId: string;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}) {
  assertStudyQueryAllowed([
    params.message,
    ...(params.history || []).filter((h) => h.role === 'user').slice(-3).map((h) => h.content),
  ]);
  const mentor = NAMED_MENTORS.find((m) => m.id === params.mentorId);
  if (!mentor) throw new Error('Named mentor not found.');
  const profile = ensureAchieversProfile(params.userId);

  const systemInstruction = `You are ${mentor.name}, ${mentor.role} specializing in ${mentor.subject}.
Student: RPG ${profile.rpgClass}, Lvl ${profile.level}, LowEnergy=${profile.isLowEnergy}.
Respond concisely (<180 words) and end with "Suggested Task: <task>".`;

  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: params.message,
    systemInstruction,
    history: params.history,
    bypassCache: true,
  });
  const reply = (aiRes.text || '').trim();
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
  assertStudyQueryAllowed([params.sorenessNote, params.goalFocus]);
  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: `Daily and 7-day student-athlete physical conditioning plan for energy="${params.energyLevel}", soreness="${params.sorenessNote || 'none'}", focus="${params.goalFocus || 'strength and stamina'}".
Return ONLY JSON: { "coachNote": string, "dailyWorkout": [{ "exercise": string, "setsReps": string, "calories": number, "cue": string }], "weeklyWorkout": [{ "day": string, "focus": string, "durationMin": number, "intensity": string }] }.`,
    responseMimeType: 'application/json',
    cacheScope: {
      difficulty: params.energyLevel,
      topic: params.goalFocus || 'general',
    },
  });
  const plan = parseJsonResponse<{
    coachNote: string;
    dailyWorkout: any[];
    weeklyWorkout: any[];
  }>(aiRes.text || '{}');
  assertStudyPayloadAllowed(plan);
  return { plan };
}

export async function checkExerciseForm(params: {
  userId?: string;
  imageBase64: string;
  exercise: string;
}) {
  assertStudyQueryAllowed([params.exercise]);
  const match = String(params.imageBase64 || '').match(/^data:([^;]+);base64,(.+)$/);
  const mimeType = match ? match[1] : 'image/jpeg';
  const data = match ? match[2] : params.imageBase64;
  if (!data) throw new Error('Snapshot image data is required.');

  const aiRes = await AiGateway.generateText({
    userId: params.userId || 'system_achievers',
    feature: 'achievers_ai',
    prompt: `Analyze exercise form & biomechanics for "${params.exercise}": (1) Spine alignment, (2) Joint cues, (3) Safety adjustment. Under 140 words.`,
    extraParts: [{ inlineData: { data, mimeType } }],
    requestedModel: getAiCostConfig().models.vision,
    bypassCache: true,
  });
  return { feedback: (aiRes.text || '').trim() };
}

export async function generateAiGoals(params: {
  userId: string;
  focusTopic: string;
  timeframe: AchieversGoal['timeframe'];
}) {
  assertStudyQueryAllowed([params.focusTopic]);
  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: `3 measurable ${params.timeframe} study & academic conditioning goals for focus="${params.focusTopic}". Return ONLY JSON: { "goals": [{ "title": string, "category": "study"|"workout"|"general" }] }.`,
    responseMimeType: 'application/json',
    cacheScope: {
      mode: params.timeframe,
      topic: params.focusTopic,
    },
  });
  const parsed = parseJsonResponse<{ goals: Array<{ title: string; category: AchieversGoal['category'] }> }>(
    aiRes.text || '{}'
  );
  assertStudyPayloadAllowed(parsed);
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
  assertStudyQueryAllowed([params.language, params.prompt]);
  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: `Write idiomatic ${params.language} code for: "${params.prompt}". Return ONLY JSON: { "code": string, "explanation": string, "sampleStdin": string }.`,
    responseMimeType: 'application/json',
    cacheScope: {
      subject: params.language,
    },
  });
  const generated = parseJsonResponse<{ code: string; explanation: string; sampleStdin: string }>(
    aiRes.text || '{}'
  );
  assertStudyPayloadAllowed(generated);
  await awardActivityBadge(params.userId, 'Code Architect');
  return { generated };
}

export async function debugCodeSnippet(params: {
  userId: string;
  language: string;
  code: string;
  stderr: string;
}) {
  assertStudyQueryAllowed([params.language, params.code, params.stderr]);
  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: `Debug ${params.language} code & error:\nCode:\n${params.code}\nError:\n${params.stderr}\nReturn ONLY JSON: { "rootCause": string, "fixedCode": string, "explanation": string }.`,
    responseMimeType: 'application/json',
    bypassCache: true,
  });
  const fix = parseJsonResponse<{ rootCause: string; fixedCode: string; explanation: string }>(
    aiRes.text || '{}'
  );
  assertStudyPayloadAllowed(fix);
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

  // P0 containment: Node's `vm` module is not a security boundary.
  if (process.env.CODE_EXECUTION_ENABLED !== 'true') {
    const err: any = new Error(
      'Code execution is temporarily unavailable. No code was executed.'
    );
    err.statusCode = 503;
    err.code = 'CODE_EXECUTION_DISABLED';
    throw err;
  }

  if (params.language === 'JavaScript') {
    const err: any = new Error(
      'The isolated JavaScript runtime is not configured. No code was executed.'
    );
    err.statusCode = 503;
    err.code = 'CODE_EXECUTION_UNAVAILABLE';
    throw err;
  }

  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: `Evaluate ${params.language} program with stdin="${params.stdin || ''}" trace:\n${params.code}\nReturn ONLY JSON: { "stdout": string, "stderr": string, "exitCode": number }.`,
    responseMimeType: 'application/json',
    bypassCache: true,
  });
  const res = parseJsonResponse<{ stdout: string; stderr: string; exitCode: number }>(aiRes.text || '{}');
  await awardActivityBadge(params.userId, 'Code Architect');
  return {
    stdout: String(res.stdout || ''),
    stderr: String(res.stderr || ''),
    exitCode: Number(res.exitCode ?? 0),
    runtime: `AI-simulated ${params.language} trace (not executed)`,
    durationMs: Date.now() - started,
  };
}

export async function scanTextbookPage(params: {
  userId: string;
  imageBase64?: string;
  noteText?: string;
  subject?: string;
}) {
  assertStudyQueryAllowed([params.noteText], { allowLongAcademicDoc: true });
  assertStudyQueryAllowed([params.subject]);
  const extraParts: any[] = [];
  if (params.imageBase64) {
    const match = String(params.imageBase64).match(/^data:([^;]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const data = match ? match[2] : params.imageBase64;
    if (data) extraParts.push({ inlineData: { data, mimeType } });
  }

  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: `Summarize ${params.subject || 'STEM'} textbook scan + key equations + 3 flashcards.${params.noteText ? `\nNotes: ${params.noteText}` : ''}\nReturn ONLY JSON: { "summary": string, "keyEquations": [string], "flashcards": [{ "front": string, "back": string }] }.`,
    extraParts: extraParts.length > 0 ? extraParts : undefined,
    requestedModel: extraParts.length > 0 ? getAiCostConfig().models.vision : undefined,
    responseMimeType: 'application/json',
    bypassCache: true,
  });
  const parsed = parseJsonResponse<{
    summary: string;
    keyEquations: string[];
    flashcards: Array<{ front: string; back: string }>;
  }>(aiRes.text || '{}');
  assertStudyPayloadAllowed(parsed);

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
  userId: string;
  topic: string;
  difficulty?: string;
}) {
  assertStudyQueryAllowed([params.topic]);
  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: `5-question MCQ STEM test on "${params.topic}" (${params.difficulty || 'medium'}).
Return ONLY JSON: { "questions": [{ "id": string, "prompt": string, "options": [string,string,string,string], "correctIndex": number, "explanation": string, "topic": string }] }.`,
    responseMimeType: 'application/json',
    cacheScope: {
      topic: params.topic,
      difficulty: params.difficulty || 'medium',
    },
  });
  const parsed = parseJsonResponse<{ questions: AchieversWeeklyQuestion[] }>(aiRes.text || '{}');
  assertStudyPayloadAllowed(parsed);
  const questions = (Array.isArray(parsed.questions) ? parsed.questions : [])
    .filter(
      (question) =>
        question &&
        typeof question.id === 'string' &&
        typeof question.prompt === 'string' &&
        Array.isArray(question.options) &&
        question.options.length === 4 &&
        Number.isInteger(question.correctIndex) &&
        question.correctIndex >= 0 &&
        question.correctIndex < 4
    )
    .slice(0, CUSTOM_TEST_MAX_QUESTIONS);
  if (questions.length === 0) throw new Error('Failed to generate custom test questions.');

  const testId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const storedQuestions = questions.map((question, index) => ({
    ...question,
    id: `${testId}-q${index + 1}`,
  }));

  ReusableQuestionBank.storeGeneratedBatch({
    subject: 'math',
    topic: params.topic,
    difficulty: params.difficulty || 'medium',
    questionType: 'multiple_choice',
    questions: storedQuestions.map((q) => ({
      id: q.id,
      subjectId: 'math',
      examTracks: ['all'],
      chapterId: 'achievers-custom',
      topicId: q.topic || params.topic,
      conceptId: `concept-${params.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      difficulty: (['easy', 'medium', 'hard'].includes(String(params.difficulty)) ? params.difficulty : 'medium') as any,
      verificationStatus: 'ai_synthesized' as const,
      questionType: 'multiple_choice' as const,
      questionText: q.prompt,
      options: q.options,
      correctAnswer: q.options[q.correctIndex] || '',
      explanation: q.explanation || '',
      stepByStepSolution: [],
      hints: [],
      tags: [params.topic],
      source: 'Achievers Custom Test',
      version: 1,
    })),
    createdByUserId: params.userId,
  });

  return withUserLock(`achievers:${params.userId}`, async () => {
    const profile = ensureAchieversProfile(params.userId);
    profile.pendingCustomTest = {
      id: testId,
      topic: String(params.topic || 'STEM').slice(0, 200),
      questions: storedQuestions,
      createdAt: new Date().toISOString(),
    };
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return {
      testId,
      questions: storedQuestions.map(({ correctIndex: _correctIndex, explanation: _explanation, ...question }) => question),
    };
  });
}

export async function submitCustomTopicTest(userId: string, testId: string, answers: Record<string, number>) {
  return withUserLock(`achievers:${userId}`, async () => {
    const profile = ensureAchieversProfile(userId);
    const pending = profile.pendingCustomTest;
    if (!pending || pending.id !== testId) {
      throw new Error('Custom test not found or already submitted.');
    }
    if (Date.now() - new Date(pending.createdAt).getTime() > 2 * 60 * 60 * 1000) {
      profile.pendingCustomTest = null;
      Database.saveAchieversProfile(profile);
      throw new Error('Custom test has expired. Generate a new test.');
    }

    let correct = 0;
    const reviewBreakdown = pending.questions.map((question) => {
      const selectedIndex = answers?.[question.id];
      const isCorrect = selectedIndex === question.correctIndex;
      if (isCorrect) correct += 1;
      return {
        id: question.id,
        selectedIndex: typeof selectedIndex === 'number' ? selectedIndex : null,
        correctIndex: question.correctIndex,
        isCorrect,
        explanation: question.explanation || '',
      };
    });

    const boss = RPG_BOSSES.find((b) => b.id === profile.currentBossId) || RPG_BOSSES[0];
    const rawDamage = 70 + correct * 35;
    const { finalDamage, bossDefeated, goldLootBonus } = applyBossDamage(profile, rawDamage, 'math');
    const xpGain = 20 + correct * 15;
    const goldGain = Math.round((15 + correct * 10) * (profile.rpgClass === 'Alchemist' ? 2 : 1));
    profile.xp += xpGain;
    profile.gold += goldGain;
    if (profile.insightBuffActive) profile.insightBuffActive = false;
    addBadge(profile, 'First Study Session');
    profile.pendingCustomTest = null;
    recalculateLevel(profile);
    syncAutomaticBadges(profile);
    profile.updatedAt = new Date().toISOString();
    Database.saveAchieversProfile(profile);
    return {
      profile,
      score: correct,
      total: pending.questions.length,
      finalDamage,
      bossDefeated,
      xpGain,
      goldGain: goldGain + goldLootBonus,
      topic: pending.topic,
      bossId: boss.id,
      reviewBreakdown,
    };
  });
}

export async function generateAiFlashcards(params: {
  userId: string;
  topic: string;
}) {
  assertStudyQueryAllowed([params.topic]);
  const aiRes = await AiGateway.generateText({
    userId: params.userId,
    feature: 'achievers_ai',
    prompt: `4 high-yield active-recall flashcards for "${params.topic}". Return ONLY JSON: { "cards": [{ "front": string, "back": string }] }.`,
    responseMimeType: 'application/json',
    cacheScope: {
      topic: params.topic,
    },
  });
  const parsed = parseJsonResponse<{ cards: Array<{ front: string; back: string }> }>(aiRes.text || '{}');
  assertStudyPayloadAllowed(parsed);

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
