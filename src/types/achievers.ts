export type RpgClassId = 'Mage' | 'Warrior' | 'Alchemist' | 'Berserker';

export interface AchieversBossQuest {
  id: string;
  title: string;
  category: 'physics' | 'workout' | 'math' | 'chemistry' | 'general';
  damage: number;
  isCritical?: boolean;
  chainStep?: number;
}

export interface AchieversBoss {
  id: string;
  name: string;
  title: string;
  weakness: string;
  shieldPhase: string;
  maxHp: number;
  speedChallenge: string;
  quests: AchieversBossQuest[];
}

export interface AchieversShopItem {
  id: string;
  name: string;
  type: 'consumable' | 'gear' | 'pet';
  cost: number;
  effect: string;
}

export interface AchieversGoal {
  id: string;
  title: string;
  timeframe: 'daily' | 'weekly' | 'monthly' | 'yearly';
  category: 'study' | 'workout' | 'general';
  completed: boolean;
  xpReward: number;
  goldReward: number;
  bossDamage: number;
  sacrificed?: boolean;
  /** Set once when completion rewards are granted; prevents toggle farming. */
  rewardedAt?: string | null;
  createdAt: string;
}

export interface AchieversScheduleItem {
  id: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  time: string;
  title: string;
  category: 'study' | 'workout' | 'lab' | 'review';
  durationMin: number;
}

export interface AchieversFlashcard {
  id: string;
  front: string;
  back: string;
  subject: string;
  intervalDays: number;
  easeFactor: number;
  reps: number;
  nextReviewAt: string;
  source?: 'manual' | 'ai' | 'mistake-bank';
}

export interface AchieversMistakeItem {
  id: string;
  topic: string;
  question: string;
  selectedAnswer: string;
  correctAnswer: string;
  explanation: string;
  resolved: boolean;
  createdAt: string;
}

export interface AchieversWorkoutExercise {
  exercise: string;
  setsReps: string;
  calories: number;
  cue: string;
}

export interface AchieversWeeklyWorkoutDay {
  day: string;
  focus: string;
  durationMin: number;
  intensity: string;
}

export interface AchieversWorkoutLog {
  id: string;
  title: string;
  caloriesBurned: number;
  proteinGrams?: number;
  carbsGrams?: number;
  fatsGrams?: number;
  mealNote?: string;
  createdAt: string;
}

export interface AchieversProfileState {
  userId: string;
  displayName: string;
  rpgClass: RpgClassId;
  level: number;
  xp: number;
  gold: number;
  hp: number;
  maxHp: number;
  intelligence: number;
  strength: number;
  streakDays: number;
  arenaStreak: number;
  totalStudyHours: number;
  bossDamageDealt: number;
  currentBossId: string;
  currentBossHp: number;
  currentBossMaxHp: number;
  phoenixFeathers: number;
  healthPotions: number;
  freezeShields: number;
  equippedGear: string[];
  activePet: string | null;
  insightBuffActive: boolean;
  insightBuffSummary: string | null;
  isLowEnergy: boolean;
  dailyChestClaimedDate: string | null;
  dailyGoalBonusDate?: string | null;
  dailyGoalRewardsDate?: string | null;
  dailyGoalRewardsCount?: number;
  dailyWorkoutRewardsDate?: string | null;
  dailyWorkoutRewardsCount?: number;
  dailyReviewRewardsDate?: string | null;
  dailyReviewRewardsCount?: number;
  dailyBountyCreatedDate?: string | null;
  dailyBountyCreatedCount?: number;
  lastTopicProposalDate?: string | null;
  lastRaidRewardKey?: string | null;
  lastExamGeneratedAt?: string | null;
  miniGameRewardDate?: string | null;
  rewardedMiniGames?: string[];
  pendingCustomTest?: {
    id: string;
    topic: string;
    questions: AchieversWeeklyQuestion[];
    createdAt: string;
  } | null;
  badges: string[];
  completedQuestIds: string[];
  completedCodingLessons: string[];
  lastQuestChainStep: number;
  miniGamePbs: Record<'blitz' | 'memory' | 'reflex' | 'sniper' | 'code', number>;
  goals: AchieversGoal[];
  schedule: AchieversScheduleItem[];
  flashcards: AchieversFlashcard[];
  mistakes: AchieversMistakeItem[];
  workoutLogs: AchieversWorkoutLog[];
  updatedAt: string;
}

export interface AchieversBounty {
  id: string;
  title: string;
  subject: 'physics' | 'math' | 'chemistry' | 'workout' | 'coding';
  targetDamage: number;
  currentDamage: number;
  goldReward: number;
  xpReward: number;
  claimedByUserIds: string[];
  completedByUserIds: string[];
  createdBy: string;
  createdByUserId?: string;
  createdAt: string;
}

export interface AchieversTopicCandidate {
  id: string;
  title: string;
  votes: number;
  voterIds: string[];
  proposedBy: string;
  proposedByUserId?: string;
}

export interface AchieversWeeklyQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface AchieversGlobalState {
  seasonId: string;
  raid: {
    bossName: string;
    bossTitle: string;
    roundNumber: number;
    currentHp: number;
    maxHp: number;
    deadlineAtMs: number;
    lastOutcome: 'active' | 'victory' | 'failed';
    totalContributors: number;
    recentStrikes: Array<{
      userId: string;
      displayName: string;
      damage: number;
      at: string;
    }>;
  };
  bounties: AchieversBounty[];
  weeklyTopics: AchieversTopicCandidate[];
  activeWeeklyExam: {
    topic: string;
    generatedAt: string;
    questions: AchieversWeeklyQuestion[];
    submissions: Array<{
      userId: string;
      displayName: string;
      score: number;
      total: number;
      submittedAt: string;
    }>;
    /** Users already rewarded for this exam; survives submission-list pruning. */
    rewardedUserIds?: string[];
  } | null;
  updatedAt: string;
}

export interface NamedMentorProfile {
  id: 'mike' | 'sarah' | 'tom' | 'thomas' | 'clara' | 'rex';
  name: string;
  role: string;
  subject: string;
  badgeStyle: string;
  greeting: string;
  defaultTasks: string[];
}

export interface ChemReagent {
  id: string;
  formula: string;
  name: string;
  category: 'acid' | 'base' | 'salt' | 'oxidizer' | 'metal' | 'gas' | 'organic';
  color: string;
  state: 'aq' | 's' | 'l' | 'g';
}

export interface ChemReactionResult {
  equation: string;
  reactionType: string;
  resultColor: string;
  hasPrecipitate: boolean;
  precipitateColor?: string;
  hasGasBubbles: boolean;
  exothermicHeat: number;
  observation: string;
}

export interface CodingLanguageSpec {
  id: 'Python' | 'C++' | 'JavaScript' | 'Java' | 'HTML' | 'CSS';
  starter: string;
  sampleStdin: string;
  prompts: string[];
}

export interface CodingLesson {
  id: string;
  title: string;
  durationMin: number;
  summary: string;
  keyPoints: string[];
  starterCode: string;
  goal: string;
  checkpointQuestion: string;
  checkpointOptions: string[];
  correctOptionIndex: number;
}

export interface CodingCourseTrack {
  id: string;
  name: string;
  subtitle: string;
  lessons: CodingLesson[];
}
