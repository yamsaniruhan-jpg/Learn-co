export const XP_PER_CORRECT_QUESTION = 5;
export const XP_PER_INCORRECT_QUESTION = 0;
export const XP_PER_ABANDONED_QUESTION = 0;

export const DAILY_PRACTICE_LIMIT = 25;
export const DAILY_DOUBTS_LIMIT = 25;
export const DAILY_ARTIFACTS_LIMIT = 3;
export const DAILY_SOURCES_UPLOAD_LIMIT = 5;
export const DAILY_URLS_LIMIT = 5;
export const DAILY_AI_PLANS_LIMIT = 2;
export const DAILY_PHOTOS_LIMIT = 3;
export const MAX_SOURCES_PER_ARTIFACT = 5;

export type OnboardingStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export type UserRole = 'student' | 'educator' | 'admin';

export type SubjectId =
  | 'math'
  | 'cs'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'english'
  | 'data_science';

export type DifficultyLevel = 'easy' | 'easy_medium' | 'medium' | 'medium_hard' | 'hard';

export type VerificationStatus = 'verified' | 'candidate' | 'flagged';

export type AttemptStatus = 'STARTED' | 'SUBMITTED' | 'CORRECT' | 'INCORRECT' | 'ABANDONED';

export type TimeframeFilter = 'daily' | 'weekly' | 'monthly' | 'all_time';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserAccount {
  id: string;
  uid?: string;
  firebaseUid?: string;
  email: string;
  passwordHash?: string;
  authProvider: 'email' | 'google';
  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
  subscription?: 'free' | 'pro' | 'super' | string;
  subscriptionExpiresAt?: string;
}

export interface UserProfile {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  displayName?: string;
  avatarUrl: string;
  educationLevel: string;
  targetExam: string;
  targetScore: string;
  examDate: string;
  subjects: SubjectId[];
  learningGoals: string[];
  preferredStudyTimeMinutes: number;
  studyTimeMinutesThisWeek: number;
  role: UserRole;
  onboardingStatus: OnboardingStatus;
  timezone: string;
  /** ISO timestamp of the last accepted timezone change (quota anti-hop cooldown). */
  timezoneChangedAt?: string;
  joinedDate: string;
  bio?: string;
  institution?: string;
  xp?: number;
  currentStreak?: number;
  longestStreak?: number;
  dailyQuestionsSolvedToday?: number;
  selectedAvatarId?: string;
  selectedThemeId?: string;
}

export interface UserGamification {
  userId: string;
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string; // YYYY-MM-DD in user timezone
  dailyQuestionsSolvedToday: number;
  dailyAllowanceLimit: number;
  dailyDoubtsAskedToday?: number;
  dailyDoubtsLimit?: number;
  dailyArtifactsCreatedToday?: number;
  dailyArtifactsLimit?: number;
  dailySourcesUploadedToday?: number;
  dailySourcesUploadLimit?: number;
  dailyUrlsProcessedToday?: number;
  dailyUrlsLimit?: number;
  dailyAiPlansGeneratedToday?: number;
  dailyAiPlansLimit?: number;
  dailyPhotosUploadedToday?: number;
  dailyPhotosLimit?: number;
}

export interface UserDailyQuotas {
  questions: {
    used: number;
    limit: number;
    remaining: number;
    isLimitReached: boolean;
  };
  doubts: {
    used: number;
    limit: number;
    remaining: number;
    isLimitReached: boolean;
  };
  artifacts: {
    used: number;
    limit: number;
    remaining: number;
    isLimitReached: boolean;
  };
  sources: {
    used: number;
    limit: number;
    remaining: number;
    isLimitReached: boolean;
    maxPerArtifact: number;
  };
  urls: {
    used: number;
    limit: number;
    remaining: number;
    isLimitReached: boolean;
  };
  aiPlans: {
    used: number;
    limit: number;
    remaining: number;
    isLimitReached: boolean;
  };
  photos?: {
    used: number;
    limit: number;
    remaining: number;
    isLimitReached: boolean;
  };
  resetsAt: string; // ISO string of upcoming midnight
  timezone: string;
}

export interface UserSettings {
  userId: string;
  theme: ThemePreference;
  notifications: {
    studyReminders: boolean;
    streakAlerts: boolean;
    achievementAlerts: boolean;
    mentorAlerts: boolean;
    copilotAlerts: boolean;
  };
  privacy: {
    profileVisibility: 'public' | 'cohort' | 'private';
    leaderboardVisibility: boolean;
    analyticsSharing: boolean;
  };
  learningPreferences: {
    socraticGuidanceLevel: 'high' | 'medium' | 'low';
    showDetailedDerivations: boolean;
    timerVisible: boolean;
    soundEffects: boolean;
    preferredDifficulty?: 'beginner' | 'intermediate' | 'advanced';
  };
}

export interface XPTransaction {
  id: string;
  userId: string;
  amount: number;
  reason:
    | 'QUESTION_CORRECT'
    | 'CONCEPT_COMPLETED'
    | 'STREAK_BONUS'
    | 'INITIAL_BONUS'
    | 'MISSION_REWARD'
    | 'MYSTERY_CHALLENGE'
    | 'SURVIVAL_BONUS'
    | 'BOSS_DEFEAT'
    | 'BADGE_UNLOCK'
    | 'STUDY_SESSION';
  relatedAttemptId?: string;
  relatedConceptId?: string;
  metadata?: Record<string, any>;
  timestamp: string;
}

export interface SavedNote {
  id: string;
  userId: string;
  title: string;
  subjectId: SubjectId | string;
  topicId?: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  summary: string;
  markdownNotes: string;
  keyTerms: string[];
  sourceType: 'ai_notes_maker' | 'ai_teacher' | 'ai_doubt_solver' | 'manual';
  createdAt: string;
  updatedAt: string;
}

export interface SavedFlashcard {
  id: string;
  userId: string;
  front: string;
  back: string;
  subjectId: SubjectId | string;
  topicTitle?: string;
  conceptId?: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  lastReviewedAt?: string;
  createdAt: string;
}

export interface GamificationBadgeStatus {
  id: string;
  title: string;
  description: string;
  category: 'mastery' | 'streak' | 'arena' | 'notes';
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  unlocked: boolean;
  progress: number;
  target: number;
  xpBonus: number;
}

export interface ChallengeMissionItem {
  id: string;
  scope: 'daily' | 'weekly';
  title: string;
  description: string;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  xpReward: number;
  rewardKey: string;
}

export interface UnlockableAvatar {
  id: string;
  name: string;
  title: string;
  avatarUrl: string;
  unlockRequirement: string;
  unlocked: boolean;
  selected: boolean;
}

export interface UnlockableTheme {
  id: string;
  name: string;
  description: string;
  cssClass: string;
  previewPrimary: string;
  previewSecondary: string;
  unlockRequirement: string;
  unlocked: boolean;
  selected: boolean;
}

export interface UserGamificationExtras {
  userId: string;
  selectedAvatarId: string;
  selectedThemeId: string;
  claimedMissionKeys: string[];
  unlockedBadgeIds: string[];
  survivalBestStreak: number;
  completedChapterBosses: string[];
  mysteryCompletedDates: string[];
  studyMinutesLogged: number;
  updatedAt: string;
}

export interface QuestionAttemptRecord {
  id: string;
  userId: string;
  questionId: string;
  subjectId: SubjectId;
  topicId: string;
  subtopicId?: string;
  conceptId?: string;
  difficulty: DifficultyLevel;
  selectedAnswer: string | number;
  correctAnswer: string | number;
  isCorrect: boolean;
  solvingTimeSeconds: number;
  hintsRevealedCount: number;
  startedAt: string;
  submittedAt: string;
  status: AttemptStatus;
  xpAwarded: number;
  /** Older records may not have provenance; unknown-source attempts are unverified. */
  verification?: 'bank' | 'unverified';
  questionText: string;
  explanation: string;
  stepByStepSolution?: string[];
}

export interface SubmitAttemptRequest {
  attemptId: string;
  questionId: string;
  subjectId: SubjectId;
  topicId: string;
  difficulty: DifficultyLevel;
  questionText: string;
  selectedAnswer: string | number | string[];
  correctAnswer: string | number;
  explanation: string;
  stepByStepSolution?: string[];
  solvingTimeSeconds: number;
  hintsRevealedCount: number;
}

export interface SubmitAttemptResult {
  isCorrect: boolean;
  xpAwarded: number;
  newTotalXp: number;
  newLevel: number;
  currentStreak: number;
  longestStreak: number;
  dailyQuestionsSolvedToday: number;
  isDailyLimitReached: boolean;
  quota: DailyPracticeQuota;
  attempt: QuestionAttemptRecord;
  mistakeRecorded: boolean;
}

export interface MistakeRecord {
  id: string;
  userId: string;
  attemptId: string;
  questionId: string;
  subjectId: SubjectId;
  topicId: string;
  subtopicId?: string;
  conceptId?: string;
  difficulty: DifficultyLevel;
  questionText: string;
  userAnswer: string | number;
  correctAnswer: string | number;
  explanation: string;
  mistakeType?: string;
  mistakeCount?: number;
  resolved: boolean;
  resolvedAt?: string;
  createdAt: string;
}

export interface UserStatistics {
  userId: string;
  totalAttempts: number;
  completedAttempts: number;
  correctAnswers: number;
  incorrectAnswers: number;
  abandonedCount: number;
  accuracyPercentage: number;
  totalXp: number;
  currentStreak: number;
  longestStreak: number;
  totalStudyTimeMinutes: number;
  subjectBreakdown: Record<SubjectId, {
    attempted: number;
    correct: number;
    accuracy: number;
  }>;
  recentActivity: Array<{
    date: string;
    questionsSolved: number;
    xpEarned: number;
  }>;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  email?: string;
  displayName: string;
  avatarUrl: string;
  xp: number;
  level: number;
  streak?: number;
  streakDays?: number;
  tier?: string;
  tierBadgeIcon?: string;
  isCurrentUser?: boolean;
}

export interface DailyPracticeQuota {
  questionsSolvedToday: number;
  dailyLimit: number;
  remaining: number;
  isLimitReached: boolean;
  resetsAt: string; // ISO timestamp of next local midnight
}

/**
 * Progression Level Formula:
 * Level 1: 0 - 24 XP
 * Level 2: 25 - 99 XP
 * Level 3: 100 - 224 XP
 * Level 4: 225 - 399 XP
 * Level 5: 400 - 624 XP
 * Formula: Level = Math.floor(Math.sqrt(XP / 25)) + 1
 */
export function calculateLevelFromXp(xp: number): {
  level: number;
  currentLevelMinXp: number;
  nextLevelMinXp: number;
  progressPercent: number;
  xpRemainingToNextLevel: number;
} {
  const safeXp = Math.max(0, xp);
  const level = Math.max(1, Math.floor(Math.sqrt(safeXp / 25)) + 1);
  const currentLevelMinXp = (level - 1) * (level - 1) * 25;
  const nextLevelMinXp = level * level * 25;
  const range = Math.max(1, nextLevelMinXp - currentLevelMinXp);
  const progressPercent = Math.min(100, Math.max(0, ((safeXp - currentLevelMinXp) / range) * 100));
  const xpRemainingToNextLevel = Math.max(0, nextLevelMinXp - safeXp);

  return {
    level,
    currentLevelMinXp,
    nextLevelMinXp,
    progressPercent: Math.round(progressPercent),
    xpRemainingToNextLevel,
  };
}
