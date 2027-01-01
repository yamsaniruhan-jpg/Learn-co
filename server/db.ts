import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  UserAccount,
  UserProfile,
  UserGamification,
  UserSettings,
  XPTransaction,
  QuestionAttemptRecord,
  MistakeRecord,
  UserStatistics,
  LeaderboardEntry,
  DAILY_PRACTICE_LIMIT,
  DAILY_DOUBTS_LIMIT,
  DAILY_ARTIFACTS_LIMIT,
  DAILY_SOURCES_UPLOAD_LIMIT,
  DAILY_URLS_LIMIT,
  DAILY_AI_PLANS_LIMIT,
  DAILY_PHOTOS_LIMIT,
  MAX_SOURCES_PER_ARTIFACT,
  UserDailyQuotas,
  XP_PER_CORRECT_QUESTION,
  calculateLevelFromXp,
  SavedNote,
  SavedFlashcard,
  UserGamificationExtras,
} from '../src/types/auth';
import {
  CreatorSource,
  CreatorResource,
  CreatorResourceVersion,
  CreatorJob,
  CreatorResourceType,
} from '../src/types/creator';
import {
  CopilotConversation,
  CopilotMessage,
  CopilotMode,
  LearnerLevel,
  CopilotCitation,
  CopilotToolCall,
  CopilotArtifact,
  CopilotUnavailableReason,
  CopilotFallbackQuestion,
} from '../src/types/copilot';
import {
  MentorProfile,
  MentorshipRequest,
  MentorshipRelationship,
  MentorshipGoal,
  MentorshipTask,
  MentorshipSession,
  MentorshipMessage,
  MentorshipFeedback,
  MentorshipReport,
  MentorshipPrivacySettings,
  AuthorizedLearnerInsights,
  MentorMatchRecommendation,
} from '../src/types/mentorship';
import {
  SEED_MENTOR_PROFILES,
  SEED_MENTORSHIP_RELATIONSHIPS,
  SEED_MENTORSHIP_REQUESTS,
  SEED_MENTORSHIP_GOALS,
  SEED_MENTORSHIP_TASKS,
  SEED_MENTORSHIP_SESSIONS,
  SEED_MENTORSHIP_MESSAGES,
  SEED_MENTORSHIP_FEEDBACK,
} from './data/mentorshipSeedData';
import {
  DayOfWeek,
  StudyGoal,
  StudyPlan,
  StudyTask,
  StudyScheduleSettings,
  StudyPlanVersion,
  StudyActiveSession,
  PlannerAnalytics,
  ScheduleConflict,
  PlannerAdaptationRecommendation,
} from '../src/types/planner';
import {
  SEED_SCHEDULE_SETTINGS,
  SEED_STUDY_GOALS,
  SEED_STUDY_PLAN,
  SEED_STUDY_TASKS,
  SEED_PLAN_VERSIONS,
} from './data/plannerSeedData';
import {
  hydrateDatabaseFromSql,
  persistAccountToSql,
  persistProfileToSql,
  persistGamificationToSql,
  persistSettingsToSql,
  persistFullUserRecordToSql,
  persistSessionToSql,
  revokeSessionInSql,
  revokeUserSessionsInSql,
  commitPasswordResetToSql,
  persistPracticeAttemptAtomicToSql,
  persistMistakeToSql,
  persistXpUpdateAtomicToSql,
  persistMentorProfileToSql,
  persistMentorshipRequestToSql,
  persistMentorshipRelationshipToSql,
  persistMentorshipItemToSql,
  persistMentorshipDecisionAtomicToSql,
  persistDomainRecordToSql,
  deleteDomainRecordFromSql,
  hashSessionToken,
} from '../src/db/persistence';
import type {
  AmiMemoryItem,
  AmiResearchReport,
  AmiWorkflowPlan,
} from '../src/types/ami';
import type {
  AchieversGlobalState,
  AchieversProfileState,
} from '../src/types/achievers';
import type {
  AiCostConfigState,
  AiUsageRecord,
  AiCreditAccount,
  AiCreditTransaction,
  AiPersistentCacheEntry,
  ReusableQuestionEntry,
} from '../src/types/aiCost';
export { hashSessionToken };

export interface LearningContestRecord {
  contestId: string;
  userId: string;
  track: string;
  title: string;
  durationSeconds: number;
  questionIds: string[];
  startedAt: string;
  status: 'active' | 'submitting' | 'submitted' | 'expired';
  submittedAt?: string;
  resultSummary?: { totalQuestions: number; correctCount: number; accuracy: number; totalXpEarned: number };
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  category: 'PRACTICE' | 'VERIFICATION' | 'STREAK' | 'PLANNER' | 'ZOTERO' | 'AUTH' | 'SYSTEM';
  action: string;
  userId?: string;
  status: 'SUCCESS' | 'WARNING' | 'ERROR' | 'INFO';
  details: string;
  metadata?: Record<string, any>;
}

export interface DatabaseState {
  users: Record<string, UserAccount>; // keyed by userId
  usersByEmail: Record<string, string>; // email -> userId
  profiles: Record<string, UserProfile>; // keyed by userId
  gamification: Record<string, UserGamification>; // keyed by userId
  settings: Record<string, UserSettings>; // keyed by userId
  xpTransactions: XPTransaction[];
  questionAttempts: QuestionAttemptRecord[];
  attemptsById: Record<string, QuestionAttemptRecord>;
  mistakes: MistakeRecord[];
  sessions: Record<string, { userId: string; createdAt: string; expiresAt: string; verifiedOwner?: boolean; tokenHashVersion?: number }>;
  passwordResets: Record<string, { userId: string; expiresAt: string; usedAt?: string; createdAt: string }>;
  creatorSources: Record<string, CreatorSource>;
  creatorResources: Record<string, CreatorResource>;
  creatorResourceVersions: Record<string, CreatorResourceVersion[]>;
  creatorJobs: Record<string, CreatorJob>;
  copilotConversations: Record<string, CopilotConversation>;
  copilotMessages: Record<string, CopilotMessage[]>; // keyed by conversationId
  mentorProfiles: Record<string, MentorProfile>;
  mentorApplications: Record<string, any>;
  mentorshipRequests: Record<string, MentorshipRequest>;
  mentorshipRelationships: Record<string, MentorshipRelationship>;
  mentorshipGoals: Record<string, MentorshipGoal>;
  mentorshipTasks: Record<string, MentorshipTask>;
  mentorshipSessions: Record<string, MentorshipSession>;
  mentorshipMessages: Record<string, MentorshipMessage[]>; // keyed by mentorshipId
  mentorshipFeedback: MentorshipFeedback[];
  mentorshipReports: MentorshipReport[];
  studyPlans: Record<string, StudyPlan>;
  studyGoals: Record<string, StudyGoal>;
  studyTasks: Record<string, StudyTask>;
  studyScheduleSettings: Record<string, StudyScheduleSettings>;
  studyPlanVersions: Record<string, StudyPlanVersion[]>; // keyed by planId
  studyActiveSessions: Record<string, StudyActiveSession>;
  amiMemories: Record<string, AmiMemoryItem>;
  amiResearchReports: Record<string, AmiResearchReport>;
  amiWorkflows: Record<string, AmiWorkflowPlan>;
  achieversUsers: Record<string, AchieversProfileState>;
  achieversGlobal: Record<string, AchieversGlobalState>;
  savedNotes: Record<string, SavedNote>;
  savedFlashcards: Record<string, SavedFlashcard>;
  gamificationExtras: Record<string, UserGamificationExtras>;
  aiCostConfig?: AiCostConfigState;
  aiUsageRecords: AiUsageRecord[];
  aiCreditAccounts: Record<string, AiCreditAccount>;
  aiCreditTransactions: AiCreditTransaction[];
  aiResponseCache: Record<string, AiPersistentCacheEntry>;
  aiQuestionBank: Record<string, ReusableQuestionEntry>;
  auditLogs: AuditLogEntry[];
  notifications: any[];
  learningContests: Record<string, LearningContestRecord>;
}

const DB_FILE_PATH = process.env.LEARNCO_DB_FILE ? path.resolve(process.env.LEARNCO_DB_FILE) : path.join(process.cwd(), '.learnco_db.json');

/**
 * Cloud SQL PostgreSQL is the primary source of truth.
 * The local JSON store only operates in test isolation or when explicitly enabled via LEARNCO_JSON_FALLBACK=true.
 */
export function isJsonFallbackEnabled(): boolean {
  if (process.env.LEARNCO_JSON_FALLBACK === 'true') return true;
  if (process.env.LEARNCO_JSON_FALLBACK === 'false') return false;
  if (process.env.NODE_ENV === 'test' || Boolean(process.env.LEARNCO_DB_FILE)) return true;
  return false;
}

// Memory store initialized with defaults
let memoryDb: DatabaseState = {
  users: {},
  usersByEmail: {},
  profiles: {},
  gamification: {},
  settings: {},
  xpTransactions: [],
  questionAttempts: [],
  attemptsById: {},
  mistakes: [],
  sessions: {},
  passwordResets: {},
  creatorSources: {},
  creatorResources: {},
  creatorResourceVersions: {},
  creatorJobs: {},
  copilotConversations: {},
  copilotMessages: {},
  mentorProfiles: {},
  mentorApplications: {},
  mentorshipRequests: {},
  mentorshipRelationships: {},
  mentorshipGoals: {},
  mentorshipTasks: {},
  mentorshipSessions: {},
  mentorshipMessages: {},
  mentorshipFeedback: [],
  mentorshipReports: [],
  studyPlans: {},
  studyGoals: {},
  studyTasks: {},
  studyScheduleSettings: {},
  studyPlanVersions: {},
  studyActiveSessions: {},
  amiMemories: {},
  amiResearchReports: {},
  amiWorkflows: {},
  achieversUsers: {},
  achieversGlobal: {},
  savedNotes: {},
  savedFlashcards: {},
  gamificationExtras: {},
  aiUsageRecords: [],
  aiCreditAccounts: {},
  aiCreditTransactions: [],
  aiResponseCache: {},
  aiQuestionBank: {},
  auditLogs: [],
  notifications: [],
  learningContests: {},
};

// Mutex lock for thread-safe operations on user records with timeout safety
const userLocks: Map<string, Promise<void>> = new Map();

export async function withUserLock<T>(userId: string, task: () => Promise<T>, timeoutMs = 15000): Promise<T> {
  const currentLock = userLocks.get(userId) || Promise.resolve();
  let release: () => void = () => {};
  const nextLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  userLocks.set(userId, nextLock);

  let timeoutHandle: any;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error(`Operation timed out after ${timeoutMs}ms waiting for user lock.`));
    }, timeoutMs);
  });

  try {
    // Wait for previous lock without crashing on prior failure
    await Promise.race([
      currentLock.catch(() => {}),
      timeoutPromise,
    ]);

    // Execute task with safety timeout race
    const result = await Promise.race([
      task(),
      timeoutPromise,
    ]);
    return result;
  } finally {
    clearTimeout(timeoutHandle);
    release();
    if (userLocks.get(userId) === nextLock) {
      userLocks.delete(userId);
    }
  }
}

/**
 * Hash password with per-user random salt using scrypt
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

/**
 * Verify password against stored hash (supports scrypt + legacy static-salt HMAC for migration)
 */
export function verifyPassword(password: string, storedHash: string): { valid: boolean; needsRehash: boolean } {
  if (!storedHash || typeof storedHash !== 'string') {
    return { valid: false, needsRehash: false };
  }
  if (!password) return { valid: false, needsRehash: false };
  if (storedHash.startsWith('scrypt:') || storedHash.startsWith('scrypt$')) {
    const isDollar = storedHash.startsWith('scrypt$');
    const parts = storedHash.split(isDollar ? '$' : ':');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, expectedHex] = parts;
    try {
      const derived = crypto.scryptSync(password, isDollar ? Buffer.from(salt, 'hex') : salt, 64);
      const expected = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expected.length) return { valid: false, needsRehash: false };
      return { valid: crypto.timingSafeEqual(derived, expected), needsRehash: false };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Legacy HMAC-SHA256 verification (auto-upgraded on login)
  const legacyHash = crypto.createHmac('sha256', 'learnco_salt_2026').update(password).digest('hex');
  try {
    const a = Buffer.from(legacyHash, 'hex');
    const b = Buffer.from(storedHash, 'hex');
    if (a.length !== b.length) return { valid: false, needsRehash: false };
    const valid = crypto.timingSafeEqual(a, b);
    return { valid, needsRehash: valid };
  } catch {
    return { valid: false, needsRehash: false };
  }
}

/**
 * Generate a cryptographically secure token
 */
export function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Get current date string (YYYY-MM-DD) in a specific timezone
 */
export function getDateInTimezone(timezone: string = 'UTC', dateInput: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(dateInput);
  } catch {
    return dateInput.toISOString().split('T')[0];
  }
}

/**
 * Validate and canonicalize an IANA timezone name. Returns the canonical
 * name (e.g. "Asia/Kolkata") or null when the value is not a real zone.
 * This is the single gate used everywhere a client-supplied timezone is
 * accepted, so quota windows can never be steered by invented zones.
 */
export function normalizeTimezone(timezone: unknown): string | null {
  if (typeof timezone !== 'string') return null;
  const trimmed = timezone.trim();
  if (!trimmed || trimmed.length > 80) return null;
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: trimmed }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

export function isValidTimezone(timezone: unknown): boolean {
  return normalizeTimezone(timezone) !== null;
}

/** Minimum interval between accepted timezone changes (anti quota-hopping). */
export const TIMEZONE_CHANGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** The first instant after now at which the user's calendar date changes.
 * Using calendar dates rather than adding 24 hours handles DST transitions.
 * Invalid timezones follow getDateInTimezone's UTC fallback.
 */
export function nextPracticeReset(timezone: string, now = new Date()): string {
  const start = now.getTime();
  const currentDate = getDateInTimezone(timezone, now);
  let low = start;
  let high = start + 60 * 60 * 1000;
  // A local day may exceed 24 hours when clocks move back.
  while (getDateInTimezone(timezone, new Date(high)) === currentDate && high < start + 72 * 60 * 60 * 1000) {
    high += 60 * 60 * 1000;
  }
  while (high - low > 1) {
    const mid = low + Math.floor((high - low) / 2);
    if (getDateInTimezone(timezone, new Date(mid)) === currentDate) low = mid;
    else high = mid;
  }
  return new Date(high).toISOString();
}

/**
 * Seed initial database records
 */
function seedDatabase() {
  const now = new Date().toISOString();

  // Seed Mentorship Data
  for (const mentor of SEED_MENTOR_PROFILES) {
    memoryDb.mentorProfiles[mentor.id] = { ...mentor };
  }

  for (const rel of SEED_MENTORSHIP_RELATIONSHIPS) {
    memoryDb.mentorshipRelationships[rel.id] = { ...rel };
  }

  for (const req of SEED_MENTORSHIP_REQUESTS) {
    memoryDb.mentorshipRequests[req.id] = { ...req };
  }

  for (const goal of SEED_MENTORSHIP_GOALS) {
    memoryDb.mentorshipGoals[goal.id] = { ...goal };
  }

  for (const task of SEED_MENTORSHIP_TASKS) {
    memoryDb.mentorshipTasks[task.id] = { ...task };
  }

  for (const sess of SEED_MENTORSHIP_SESSIONS) {
    memoryDb.mentorshipSessions[sess.id] = { ...sess };
  }

  for (const msg of SEED_MENTORSHIP_MESSAGES) {
    if (!memoryDb.mentorshipMessages[msg.mentorshipId]) {
      memoryDb.mentorshipMessages[msg.mentorshipId] = [];
    }
    memoryDb.mentorshipMessages[msg.mentorshipId].push({ ...msg });
  }

  memoryDb.mentorshipFeedback = [...SEED_MENTORSHIP_FEEDBACK];

  // Seed Study Planner Data (Empty plans by default - user creates or AI generates their own)
  for (const [userId, settings] of Object.entries(SEED_SCHEDULE_SETTINGS)) {
    memoryDb.studyScheduleSettings[userId] = { ...settings };
  }
}

export function loadDbFromDisk() {
  if (!isJsonFallbackEnabled()) {
    return;
  }
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.users) memoryDb.users = { ...memoryDb.users, ...parsed.users };
        if (parsed.usersByEmail) memoryDb.usersByEmail = { ...memoryDb.usersByEmail, ...parsed.usersByEmail };
        if (parsed.profiles) memoryDb.profiles = { ...memoryDb.profiles, ...parsed.profiles };
        if (parsed.gamification) memoryDb.gamification = { ...memoryDb.gamification, ...parsed.gamification };
        if (parsed.settings) memoryDb.settings = { ...memoryDb.settings, ...parsed.settings };

        // Security upgrade: delete all pre-upgrade unhashed sessions on startup (logs legacy raw tokens out once).
        // Only retain sessions explicitly tagged with tokenHashVersion === 2 (SHA-256 keyed).
        let purgedLegacySessions = false;
        if (parsed.sessions && typeof parsed.sessions === 'object') {
          const entries = Object.entries(parsed.sessions as Record<string, any>);
          const hasLegacy = entries.some(([, rec]) => !rec || rec.tokenHashVersion !== 2);
          if (hasLegacy) {
            memoryDb.sessions = {};
            purgedLegacySessions = entries.length > 0;
          } else {
            memoryDb.sessions = { ...memoryDb.sessions, ...parsed.sessions };
          }
        }

        if (parsed.passwordResets) memoryDb.passwordResets = { ...memoryDb.passwordResets, ...parsed.passwordResets };
        // Restore all persisted state, not just profiles and a subset of resources.
        for (const key of ['attemptsById', 'creatorResourceVersions', 'creatorJobs',
          'copilotConversations', 'copilotMessages', 'mentorProfiles', 'mentorApplications', 'mentorshipRequests',
          'mentorshipRelationships', 'mentorshipGoals', 'mentorshipTasks', 'learningContests', 'mentorshipSessions',
          'mentorshipMessages', 'studyScheduleSettings', 'studyPlanVersions', 'studyActiveSessions'] as const) {
          if (parsed[key] && typeof parsed[key] === 'object' && !Array.isArray(parsed[key])) {
            (memoryDb as any)[key] = { ...memoryDb[key], ...parsed[key] };
          }
        }
        for (const key of ['xpTransactions', 'questionAttempts', 'mistakes', 'mentorshipFeedback',
          'mentorshipReports', 'auditLogs', 'notifications'] as const) {
          if (Array.isArray(parsed[key])) (memoryDb as any)[key] = parsed[key];
        }
        if (parsed.studyPlans) {
          delete parsed.studyPlans['study-plan-001'];
          memoryDb.studyPlans = { ...memoryDb.studyPlans, ...parsed.studyPlans };
        }
        if (parsed.studyGoals) memoryDb.studyGoals = { ...memoryDb.studyGoals, ...parsed.studyGoals };
        if (parsed.studyTasks) {
          delete parsed.studyTasks['task-001'];
          delete parsed.studyTasks['task-002'];
          delete parsed.studyTasks['task-003'];
          delete parsed.studyTasks['task-004'];
          delete parsed.studyTasks['task-005'];
          memoryDb.studyTasks = { ...memoryDb.studyTasks, ...parsed.studyTasks };
        }
        if (parsed.creatorResources) memoryDb.creatorResources = { ...memoryDb.creatorResources, ...parsed.creatorResources };
        if (parsed.creatorSources) memoryDb.creatorSources = { ...memoryDb.creatorSources, ...parsed.creatorSources };
        if (parsed.amiMemories) memoryDb.amiMemories = { ...memoryDb.amiMemories, ...parsed.amiMemories };
        if (parsed.amiResearchReports) memoryDb.amiResearchReports = { ...memoryDb.amiResearchReports, ...parsed.amiResearchReports };
        if (parsed.amiWorkflows) memoryDb.amiWorkflows = { ...memoryDb.amiWorkflows, ...parsed.amiWorkflows };
        if (parsed.achieversUsers) memoryDb.achieversUsers = { ...memoryDb.achieversUsers, ...parsed.achieversUsers };
        if (parsed.achieversGlobal) memoryDb.achieversGlobal = { ...memoryDb.achieversGlobal, ...parsed.achieversGlobal };
        if (parsed.savedNotes) memoryDb.savedNotes = { ...memoryDb.savedNotes, ...parsed.savedNotes };
        if (parsed.savedFlashcards) memoryDb.savedFlashcards = { ...memoryDb.savedFlashcards, ...parsed.savedFlashcards };
        if (parsed.gamificationExtras) memoryDb.gamificationExtras = { ...memoryDb.gamificationExtras, ...parsed.gamificationExtras };
        if (parsed.aiCostConfig) memoryDb.aiCostConfig = parsed.aiCostConfig;
        if (Array.isArray(parsed.aiUsageRecords)) memoryDb.aiUsageRecords = parsed.aiUsageRecords.slice(0, 5000);
        if (parsed.aiCreditAccounts) memoryDb.aiCreditAccounts = { ...memoryDb.aiCreditAccounts, ...parsed.aiCreditAccounts };
        if (Array.isArray(parsed.aiCreditTransactions)) memoryDb.aiCreditTransactions = parsed.aiCreditTransactions.slice(0, 5000);
        if (parsed.aiResponseCache) memoryDb.aiResponseCache = { ...memoryDb.aiResponseCache, ...parsed.aiResponseCache };
        if (parsed.aiQuestionBank) memoryDb.aiQuestionBank = { ...memoryDb.aiQuestionBank, ...parsed.aiQuestionBank };

        if (purgedLegacySessions) {
          isDirty = true;
          flushDbSync();
        }
      }
    }
  } catch (err) {
    console.error('Failed to load db_store.json from disk:', err);
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let isDirty = false;

async function writeDbSnapshotAsync(): Promise<void> {
  if (!isJsonFallbackEnabled()) {
    isDirty = false;
    return;
  }
  isDirty = false;
  const dir = path.dirname(DB_FILE_PATH);
  await fs.promises.mkdir(dir, { recursive: true });
  const payload = JSON.stringify(memoryDb);
  const tempPath = `${DB_FILE_PATH}.tmp`;
  try {
    await fs.promises.writeFile(tempPath, payload, 'utf-8');
    await fs.promises.rename(tempPath, DB_FILE_PATH);
  } catch (error) {
    isDirty = true;
    throw error;
  }
}

export function flushDbSync(): void {
  if (!isJsonFallbackEnabled()) {
    isDirty = false;
    return;
  }
  if (!isDirty && !saveTimer) return;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    isDirty = false;
    const dir = path.dirname(DB_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tempPath = `${DB_FILE_PATH}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(memoryDb), 'utf-8');
    fs.renameSync(tempPath, DB_FILE_PATH);
  } catch (err) {
    isDirty = true;
    console.error('Failed to flush db_store.json to disk:', err);
  }
}

export function saveDbToDisk() {
  if (!isJsonFallbackEnabled()) {
    return;
  }
  isDirty = true;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    writeQueue = writeQueue
      .then(() => writeDbSnapshotAsync())
      .catch((err) => {
        console.error('Failed to save db_store.json to disk:', err);
      });
  }, 150);
}

export async function flushDb(): Promise<void> {
  if (!isJsonFallbackEnabled()) {
    isDirty = false;
    return;
  }
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  await writeQueue;
  if (isDirty) await writeDbSnapshotAsync();
}

process.once('beforeExit', () => {
  flushDbSync();
});

// Initialize database
export function getDaysBetweenDateKeys(dateStr1: string, dateStr2: string): number {
  if (!dateStr1 || !dateStr2) return 0;
  const [y1, m1, d1] = dateStr1.split('-').map(Number);
  const [y2, m2, d2] = dateStr2.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24)));
}

seedDatabase();
loadDbFromDisk();

interface UserBucketIndex<T> {
  sourceRef: T[] | null;
  len: number;
  headRef: T | undefined;
  tailRef: T | undefined;
  byUser: Map<string, T[]>;
}

const mistakesIndex: UserBucketIndex<MistakeRecord> = {
  sourceRef: null,
  len: -1,
  headRef: undefined,
  tailRef: undefined,
  byUser: new Map(),
};

const attemptsIndex: UserBucketIndex<QuestionAttemptRecord> = {
  sourceRef: null,
  len: -1,
  headRef: undefined,
  tailRef: undefined,
  byUser: new Map(),
};

const xpTxIndex: UserBucketIndex<XPTransaction> = {
  sourceRef: null,
  len: -1,
  headRef: undefined,
  tailRef: undefined,
  byUser: new Map(),
};

function getIndexedByUser<T extends { userId: string }>(
  arr: T[],
  cache: UserBucketIndex<T>,
  getTimeMs: (item: T) => number
): Map<string, T[]> {
  const len = arr.length;
  const head = len > 0 ? arr[0] : undefined;
  const tail = len > 0 ? arr[len - 1] : undefined;
  if (
    cache.sourceRef === arr &&
    cache.len === len &&
    cache.headRef === head &&
    cache.tailRef === tail
  ) {
    return cache.byUser;
  }

  const nextMap = new Map<string, T[]>();
  for (const item of arr) {
    if (!item || !item.userId) continue;
    let bucket = nextMap.get(item.userId);
    if (!bucket) {
      bucket = [];
      nextMap.set(item.userId, bucket);
    }
    bucket.push(item);
  }
  for (const bucket of nextMap.values()) {
    if (bucket.length > 1) {
      bucket.sort((a, b) => getTimeMs(b) - getTimeMs(a));
    }
  }
  cache.sourceRef = arr;
  cache.len = len;
  cache.headRef = head;
  cache.tailRef = tail;
  cache.byUser = nextMap;
  return nextMap;
}

const HYDRATION_COOLDOWN_MS = 60_000;
let hydrationInFlight: Promise<boolean> | null = null;
let lastHydrationAt = 0;

export class Database {
  static getDb(): DatabaseState {
    return memoryDb;
  }

  static saveToDisk(): void {
    saveDbToDisk();
  }

  static async hydrateFromSql(force = false): Promise<boolean> {
    // Single-flight + cooldown: concurrent callers share one full hydration,
    // and repeat calls within the cooldown window are skipped. Request paths
    // should prefer loadAccountBundleByEmailFromSql for single-user lookups.
    const now = Date.now();
    if (hydrationInFlight) return hydrationInFlight;
    if (!force && now - lastHydrationAt < HYDRATION_COOLDOWN_MS && lastHydrationAt > 0) {
      return false;
    }
    hydrationInFlight = hydrateDatabaseFromSql(memoryDb)
      .then((ok) => {
        lastHydrationAt = Date.now();
        return ok;
      })
      .finally(() => {
        hydrationInFlight = null;
      });
    return hydrationInFlight;
  }

  static invalidateMistakesCache(): void {
    mistakesIndex.len = -1;
    mistakesIndex.sourceRef = null;
  }

  static persistMistakeUpdate(mistake: MistakeRecord): void {
    this.invalidateMistakesCache();
    void persistMistakeToSql(mistake);
  }

  static async persistAttemptToSql(
    attempt: QuestionAttemptRecord,
    gamification?: UserGamification | null,
    xpTx?: XPTransaction | null,
    mistake?: MistakeRecord | null
  ): Promise<void> {
    attemptsIndex.len = -1;
    if (xpTx) xpTxIndex.len = -1;
    if (mistake) mistakesIndex.len = -1;
    await persistPracticeAttemptAtomicToSql(attempt, gamification, xpTx, mistake);
  }

  static cacheResolvedSqlIdentity(resolved: {
    user: UserAccount;
    profile?: UserProfile;
    gamification?: UserGamification;
    settings?: UserSettings;
    session?: { userId: string; createdAt: string; expiresAt: string; verifiedOwner?: boolean; tokenHashVersion?: number };
    token?: string;
  }): void {
    const { user, profile, gamification, settings, session, token } = resolved;
    memoryDb.users[user.id] = user;
    memoryDb.usersByEmail[user.email.toLowerCase().trim()] = user.id;
    if (profile) memoryDb.profiles[user.id] = profile;
    if (gamification) memoryDb.gamification[user.id] = gamification;
    if (settings) memoryDb.settings[user.id] = settings;
    if (token && session) {
      const tokenHash = hashSessionToken(token);
      memoryDb.sessions[tokenHash] = { ...session, tokenHashVersion: 2 };
    }
  }

  static findUserByEmail(email: string): UserAccount | null {
    const norm = email.toLowerCase().trim();
    const userId = memoryDb.usersByEmail[norm];
    if (userId && memoryDb.users[userId]) {
      return memoryDb.users[userId];
    }
    const found = Object.values(memoryDb.users).find((u) => u.email.toLowerCase().trim() === norm);
    if (found) {
      memoryDb.usersByEmail[norm] = found.id;
      return found;
    }
    return null;
  }

  static findUserById(userId: string): UserAccount | null {
    return memoryDb.users[userId] || null;
  }

  static getProfile(userId: string): UserProfile | null {
    return memoryDb.profiles[userId] || null;
  }

  static getGamification(userId: string): UserGamification | null {
    const profile = memoryDb.profiles[userId];
    let gam = memoryDb.gamification[userId];
    if (!gam) {
      gam = {
        userId,
        xp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDate: '',
        dailyQuestionsSolvedToday: 0,
        dailyAllowanceLimit: 25,
        dailyDoubtsAskedToday: 0,
        dailyDoubtsLimit: DAILY_DOUBTS_LIMIT,
        dailyArtifactsCreatedToday: 0,
        dailyArtifactsLimit: DAILY_ARTIFACTS_LIMIT,
        dailySourcesUploadedToday: 0,
        dailySourcesUploadLimit: 5,
        dailyAiPlansGeneratedToday: 0,
        dailyAiPlansLimit: DAILY_AI_PLANS_LIMIT,
        dailyPhotosUploadedToday: 0,
        dailyPhotosLimit: DAILY_PHOTOS_LIMIT,
      };
      memoryDb.gamification[userId] = gam;
    }

    // Check if daily counts need to be reset for a new day in user timezone
    const userTimezone = profile?.timezone || 'UTC';
    const today = getDateInTimezone(userTimezone);

    const lastReset = (gam as any).lastQuotaResetDate;
    // Strictly monotonic reset: quotas only roll forward when the local
    // calendar date has genuinely advanced past the last reset date.
    // A timezone hop backwards (today < lastReset) must NOT reset counters,
    // and a hop forwards can only reset once to the furthest local date —
    // toggling between zones can therefore never mint fresh daily quotas.
    // YYYY-MM-DD keys compare correctly as strings.
    if (typeof lastReset !== 'string' || !lastReset || today > lastReset) {
      gam.dailyQuestionsSolvedToday = 0;
      gam.dailyDoubtsAskedToday = 0;
      gam.dailyArtifactsCreatedToday = 0;
      gam.dailySourcesUploadedToday = 0;
      gam.dailyUrlsProcessedToday = 0;
      gam.dailyAiPlansGeneratedToday = 0;
      gam.dailyPhotosUploadedToday = 0;
      (gam as any).lastQuotaResetDate = today;
      (gam as any).lastQuotaResetAt = new Date().toISOString();
    }

    // Evaluate streak breakage:
    // If lastActiveDate exists, check difference between today and lastActiveDate
    if (gam.lastActiveDate) {
      const daysDiff = getDaysBetweenDateKeys(gam.lastActiveDate, today);
      // If a full calendar day passed without solving any question (daysDiff > 1), streak breaks to 0!
      if (daysDiff > 1) {
        gam.currentStreak = 0;
      }
    } else {
      gam.currentStreak = 0;
    }

    // Ensure all quota fields exist with defaults
    gam.dailyAllowanceLimit = gam.dailyAllowanceLimit || DAILY_PRACTICE_LIMIT;
    gam.dailyDoubtsLimit = gam.dailyDoubtsLimit || DAILY_DOUBTS_LIMIT;
    gam.dailyArtifactsLimit = gam.dailyArtifactsLimit || DAILY_ARTIFACTS_LIMIT;
    gam.dailySourcesUploadLimit = gam.dailySourcesUploadLimit || DAILY_SOURCES_UPLOAD_LIMIT;
    gam.dailyUrlsLimit = gam.dailyUrlsLimit || DAILY_URLS_LIMIT;
    gam.dailyAiPlansLimit = gam.dailyAiPlansLimit || DAILY_AI_PLANS_LIMIT;
    gam.dailyDoubtsAskedToday = gam.dailyDoubtsAskedToday || 0;
    gam.dailyArtifactsCreatedToday = gam.dailyArtifactsCreatedToday || 0;
    gam.dailySourcesUploadedToday = gam.dailySourcesUploadedToday || 0;
    gam.dailyUrlsProcessedToday = gam.dailyUrlsProcessedToday || 0;
    gam.dailyAiPlansGeneratedToday = gam.dailyAiPlansGeneratedToday || 0;
    gam.dailyPhotosLimit = gam.dailyPhotosLimit || DAILY_PHOTOS_LIMIT;
    gam.dailyPhotosUploadedToday = gam.dailyPhotosUploadedToday || 0;

    return gam;
  }

  static getUserDailyQuotas(userId: string): UserDailyQuotas {
    const gam = this.getGamification(userId);
    const questionsUsed = gam?.dailyQuestionsSolvedToday || 0;
    const questionsLimit = gam?.dailyAllowanceLimit || DAILY_PRACTICE_LIMIT;
    const doubtsUsed = gam?.dailyDoubtsAskedToday || 0;
    const doubtsLimit = gam?.dailyDoubtsLimit || DAILY_DOUBTS_LIMIT;
    const artifactsUsed = gam?.dailyArtifactsCreatedToday || 0;
    const artifactsLimit = gam?.dailyArtifactsLimit || DAILY_ARTIFACTS_LIMIT;
    const sourcesUsed = gam?.dailySourcesUploadedToday || 0;
    const sourcesLimit = gam?.dailySourcesUploadLimit || DAILY_SOURCES_UPLOAD_LIMIT;
    const urlsUsed = gam?.dailyUrlsProcessedToday || 0;
    const urlsLimit = gam?.dailyUrlsLimit || DAILY_URLS_LIMIT;
    const aiPlansUsed = gam?.dailyAiPlansGeneratedToday || 0;
    const aiPlansLimit = gam?.dailyAiPlansLimit || DAILY_AI_PLANS_LIMIT;
    const photosUsed = gam?.dailyPhotosUploadedToday || 0;
    const photosLimit = gam?.dailyPhotosLimit || DAILY_PHOTOS_LIMIT;
    const userTimezone =
      normalizeTimezone(memoryDb.profiles[userId]?.timezone) ||
      memoryDb.profiles[userId]?.timezone ||
      'UTC';

    return {
      questions: {
        used: questionsUsed,
        limit: questionsLimit,
        remaining: Math.max(0, questionsLimit - questionsUsed),
        isLimitReached: questionsUsed >= questionsLimit,
      },
      doubts: {
        used: doubtsUsed,
        limit: doubtsLimit,
        remaining: Math.max(0, doubtsLimit - doubtsUsed),
        isLimitReached: doubtsUsed >= doubtsLimit,
      },
      artifacts: {
        used: artifactsUsed,
        limit: artifactsLimit,
        remaining: Math.max(0, artifactsLimit - artifactsUsed),
        isLimitReached: artifactsUsed >= artifactsLimit,
      },
      sources: {
        used: sourcesUsed,
        limit: sourcesLimit,
        remaining: Math.max(0, sourcesLimit - sourcesUsed),
        isLimitReached: sourcesUsed >= sourcesLimit,
        maxPerArtifact: MAX_SOURCES_PER_ARTIFACT,
      },
      urls: {
        used: urlsUsed,
        limit: urlsLimit,
        remaining: Math.max(0, urlsLimit - urlsUsed),
        isLimitReached: urlsUsed >= urlsLimit,
      },
      aiPlans: {
        used: aiPlansUsed,
        limit: aiPlansLimit,
        remaining: Math.max(0, aiPlansLimit - aiPlansUsed),
        isLimitReached: aiPlansUsed >= aiPlansLimit,
      },
      photos: {
        used: photosUsed,
        limit: photosLimit,
        remaining: Math.max(0, photosLimit - photosUsed),
        isLimitReached: photosUsed >= photosLimit,
      },
      resetsAt: nextPracticeReset(userTimezone),
      timezone: userTimezone,
    };
  }

  static checkAndIncrementUrlQuota(userId: string): { remaining: number; used: number } {
    const gam = this.getGamification(userId);
    if (!gam) {
      throw new Error('User gamification record not found.');
    }
    const current = gam.dailyUrlsProcessedToday || 0;
    const limit = gam.dailyUrlsLimit || DAILY_URLS_LIMIT;
    if (current >= limit) {
      throw new Error('Your daily limit has been reached for today.');
    }
    gam.dailyUrlsProcessedToday = current + 1;
    saveDbToDisk();
    void persistGamificationToSql(gam);
    return {
      used: gam.dailyUrlsProcessedToday,
      remaining: Math.max(0, limit - gam.dailyUrlsProcessedToday),
    };
  }

  static checkAndIncrementPhotoQuota(userId: string): { remaining: number; used: number } {
    const gam = this.getGamification(userId);
    if (!gam) {
      throw new Error('User gamification record not found.');
    }
    const current = gam.dailyPhotosUploadedToday || 0;
    const limit = gam.dailyPhotosLimit || DAILY_PHOTOS_LIMIT;
    if (current >= limit) {
      const err: any = new Error(`Daily photo upload limit reached (${limit} photos per day). You can continue with text questions.`);
      err.code = 'DAILY_PHOTO_LIMIT_REACHED';
      err.statusCode = 429;
      throw err;
    }
    gam.dailyPhotosUploadedToday = current + 1;
    saveDbToDisk();
    void persistGamificationToSql(gam);
    return {
      used: gam.dailyPhotosUploadedToday,
      remaining: Math.max(0, limit - gam.dailyPhotosUploadedToday),
    };
  }

  static releaseQuota(userId: string, kind: 'source' | 'url' | 'artifact'): void {
    const gam = this.getGamification(userId);
    if (!gam) return;
    if (kind === 'source') gam.dailySourcesUploadedToday = Math.max(0, (gam.dailySourcesUploadedToday || 0) - 1);
    else if (kind === 'url') gam.dailyUrlsProcessedToday = Math.max(0, (gam.dailyUrlsProcessedToday || 0) - 1);
    else gam.dailyArtifactsCreatedToday = Math.max(0, (gam.dailyArtifactsCreatedToday || 0) - 1);
    saveDbToDisk();
    void persistGamificationToSql(gam);
  }

  static checkAndIncrementDoubtQuota(userId: string): { remaining: number; used: number } {
    const gam = this.getGamification(userId);
    if (!gam) {
      throw new Error('User gamification record not found.');
    }
    const current = gam.dailyDoubtsAskedToday || 0;
    const limit = gam.dailyDoubtsLimit || DAILY_DOUBTS_LIMIT;
    if (current >= limit) {
      throw new Error('Your daily limit has been reached for today.');
    }
    gam.dailyDoubtsAskedToday = current + 1;
    saveDbToDisk();
    void persistGamificationToSql(gam);
    return {
      used: gam.dailyDoubtsAskedToday,
      remaining: Math.max(0, limit - gam.dailyDoubtsAskedToday),
    };
  }

  static checkAndIncrementSourceQuota(userId: string): { remaining: number; used: number } {
    const gam = this.getGamification(userId);
    if (!gam) {
      throw new Error('User gamification record not found.');
    }
    const current = gam.dailySourcesUploadedToday || 0;
    const limit = gam.dailySourcesUploadLimit || DAILY_SOURCES_UPLOAD_LIMIT;
    if (current >= limit) {
      throw new Error('Your daily limit has been reached for today.');
    }
    gam.dailySourcesUploadedToday = current + 1;
    saveDbToDisk();
    void persistGamificationToSql(gam);
    return {
      used: gam.dailySourcesUploadedToday,
      remaining: Math.max(0, limit - gam.dailySourcesUploadedToday),
    };
  }

  static checkAndIncrementArtifactQuota(
    userId: string,
    sourceCount?: number
  ): { remaining: number; used: number } {
    if (sourceCount !== undefined && sourceCount > MAX_SOURCES_PER_ARTIFACT) {
      throw new Error(`Cannot attach more than ${MAX_SOURCES_PER_ARTIFACT} sources per artifact generation.`);
    }
    const gam = this.getGamification(userId);
    if (!gam) {
      throw new Error('User gamification record not found.');
    }
    const current = gam.dailyArtifactsCreatedToday || 0;
    const limit = gam.dailyArtifactsLimit || DAILY_ARTIFACTS_LIMIT;
    if (current >= limit) {
      throw new Error('Your daily limit has been reached for today.');
    }
    gam.dailyArtifactsCreatedToday = current + 1;
    saveDbToDisk();
    void persistGamificationToSql(gam);
    return {
      used: gam.dailyArtifactsCreatedToday,
      remaining: Math.max(0, limit - gam.dailyArtifactsCreatedToday),
    };
  }

  static checkAndIncrementAiPlanQuota(userId: string): { remaining: number; used: number } {
    const gam = this.getGamification(userId);
    if (!gam) {
      throw new Error('User gamification record not found.');
    }
    const current = gam.dailyAiPlansGeneratedToday || 0;
    const limit = gam.dailyAiPlansLimit || DAILY_AI_PLANS_LIMIT;
    if (current >= limit) {
      throw new Error('Daily limit exceeded: You can only generate 2 AI study plans per day.');
    }
    gam.dailyAiPlansGeneratedToday = current + 1;
    this.saveToDisk();
    void persistGamificationToSql(gam);
    return {
      used: gam.dailyAiPlansGeneratedToday,
      remaining: Math.max(0, limit - gam.dailyAiPlansGeneratedToday),
    };
  }

  static getSettings(userId: string): UserSettings | null {
    return memoryDb.settings[userId] || null;
  }

  static createPasswordReset(email: string, ttlMinutes: number = 30): { token: string; userId: string } | null {
    const normalised = (email || '').trim().toLowerCase();
    if (!normalised) return null;

    // `usersByEmail` maps email -> userId, so resolve the account separately.
    const userId = memoryDb.usersByEmail[normalised];
    const user = userId ? memoryDb.users[userId] : undefined;
    if (!user) return null;
    // OAuth-only accounts have no password to reset.
    if (!user.passwordHash && user.authProvider && user.authProvider !== 'email') return null;

    // Invalidate outstanding tokens for this user.
    for (const [digest, record] of Object.entries(memoryDb.passwordResets)) {
      if (record.userId === user.id && !record.usedAt) {
        delete memoryDb.passwordResets[digest];
      }
    }

    const token = generateToken();
    const digest = crypto.createHash('sha256').update(token).digest('hex');
    memoryDb.passwordResets[digest] = {
      userId: user.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString(),
    };
    saveDbToDisk();
    return { token, userId: user.id };
  }

  /** Look up an unused, unexpired reset token without consuming it. */
  static peekPasswordReset(token: string): { userId: string } | null {
    if (!token) return null;
    const digest = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const record = memoryDb.passwordResets[digest];
    if (!record || record.usedAt) return null;
    if (new Date(record.expiresAt).getTime() < Date.now()) {
      delete memoryDb.passwordResets[digest];
      saveDbToDisk();
      return null;
    }
    return { userId: record.userId };
  }

  /**
   * Consume a reset token and set a new password.
   * The token is marked used and every existing session for that user is
   * revoked, so a stolen session cannot survive a reset.
   */
  static consumePasswordReset(token: string, newPassword: string): { userId: string } | null {
    if (!token || !newPassword) return null;
    const digest = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const record = memoryDb.passwordResets[digest];
    if (!record || record.usedAt) return null;
    if (new Date(record.expiresAt).getTime() < Date.now()) {
      delete memoryDb.passwordResets[digest];
      saveDbToDisk();
      return null;
    }

    const user = memoryDb.users[record.userId];
    if (!user) return null;

    user.passwordHash = hashPassword(newPassword);
    user.updatedAt = new Date().toISOString();

    record.usedAt = new Date().toISOString();
    delete memoryDb.passwordResets[digest];

    // Revoke all live sessions for this account (hashed keys).
    for (const [sessionKey, session] of Object.entries(memoryDb.sessions)) {
      if (session.userId === user.id) delete memoryDb.sessions[sessionKey];
    }

    saveDbToDisk();
    void commitPasswordResetToSql(user);
    return { userId: user.id };
  }

  static createSession(userId: string, verifiedOwner = false): string {
    const token = generateToken();
    const tokenHash = hashSessionToken(token);
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days
    const session = {
      userId,
      createdAt,
      expiresAt,
      tokenHashVersion: 2,
      ...(verifiedOwner ? { verifiedOwner: true } : {}),
    };
    memoryDb.sessions[tokenHash] = session;
    saveDbToDisk();
    void persistSessionToSql(token, session);
    return token;
  }

  static getSessionUser(token: string): UserAccount | null {
    if (!token) return null;
    const cleanToken = token.trim();
    if (!cleanToken || cleanToken === 'null' || cleanToken === 'undefined') {
      return null;
    }
    const tokenHash = hashSessionToken(cleanToken);
    const session = memoryDb.sessions[tokenHash];
    if (!session) {
      return null;
    }

    if (new Date(session.expiresAt) < new Date()) {
      delete memoryDb.sessions[tokenHash];
      saveDbToDisk();
      void revokeSessionInSql(cleanToken);
      return null;
    }

    return memoryDb.users[session.userId] || null;
  }

  static isVerifiedOwnerSession(token: string): boolean {
    if (!token) return false;
    const cleanToken = token.trim();
    if (!cleanToken) return false;
    const tokenHash = hashSessionToken(cleanToken);
    return Boolean(this.getSessionUser(cleanToken) && memoryDb.sessions[tokenHash]?.verifiedOwner);
  }

  static revokeSession(token: string): boolean {
    if (!token) return false;
    const cleanToken = token.trim();
    if (!cleanToken) return false;
    const tokenHash = hashSessionToken(cleanToken);
    if (memoryDb.sessions[tokenHash]) {
      delete memoryDb.sessions[tokenHash];
      saveDbToDisk();
      void revokeSessionInSql(cleanToken);
      return true;
    }
    return false;
  }

  static createUser(params: {
    email: string;
    password?: string;
    fullName: string;
    authProvider: 'email' | 'google';
    avatarUrl?: string;
    timezone?: string;
  }): { user: UserAccount; profile: UserProfile; token: string } {
    const emailNorm = params.email.toLowerCase().trim();
    if (memoryDb.usersByEmail[emailNorm]) {
      throw new Error('User already exists with this email address.');
    }

    const userId = `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const timezone = normalizeTimezone(params.timezone) || 'UTC';

    const newUser: UserAccount = {
      id: userId,
      email: emailNorm,
      passwordHash: params.password ? hashPassword(params.password) : undefined,
      authProvider: params.authProvider,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    const newProfile: UserProfile = {
      id: `prof-${userId}`,
      userId,
      email: emailNorm,
      fullName: params.fullName || emailNorm.split('@')[0],
      displayName: params.fullName || emailNorm.split('@')[0],
      avatarUrl:
        params.avatarUrl ||
        `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(emailNorm)}`,
      educationLevel: '',
      targetExam: '',
      targetScore: '',
      examDate: '',
      subjects: ['math'],
      learningGoals: [],
      preferredStudyTimeMinutes: 30,
      studyTimeMinutesThisWeek: 0,
      role: 'student',
      onboardingStatus: 'NOT_STARTED',
      timezone,
      joinedDate: now.split('T')[0],
    };

    const newGamification: UserGamification = {
      userId,
      xp: 0,
      level: 1,
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: '',
      dailyQuestionsSolvedToday: 0,
      dailyAllowanceLimit: DAILY_PRACTICE_LIMIT,
      dailyDoubtsAskedToday: 0,
      dailyDoubtsLimit: DAILY_DOUBTS_LIMIT,
      dailyArtifactsCreatedToday: 0,
      dailyArtifactsLimit: DAILY_ARTIFACTS_LIMIT,
      dailySourcesUploadedToday: 0,
      dailySourcesUploadLimit: DAILY_SOURCES_UPLOAD_LIMIT,
      dailyPhotosUploadedToday: 0,
      dailyPhotosLimit: DAILY_PHOTOS_LIMIT,
    };

    const newSettings: UserSettings = {
      userId,
      theme: 'system',
      notifications: {
        studyReminders: true,
        streakAlerts: true,
        achievementAlerts: true,
        mentorAlerts: true,
        copilotAlerts: true,
      },
      privacy: {
        profileVisibility: 'public',
        leaderboardVisibility: true,
        analyticsSharing: true,
      },
      learningPreferences: {
        socraticGuidanceLevel: 'high',
        showDetailedDerivations: true,
        timerVisible: true,
        soundEffects: true,
      },
    };

    memoryDb.users[userId] = newUser;
    memoryDb.usersByEmail[emailNorm] = userId;
    memoryDb.profiles[userId] = newProfile;
    memoryDb.gamification[userId] = newGamification;
    memoryDb.settings[userId] = newSettings;

    saveDbToDisk();
    void persistFullUserRecordToSql(newUser, newProfile, newGamification, newSettings);

    const token = this.createSession(userId);

    return { user: newUser, profile: newProfile, token };
  }

  static updateProfile(
    userId: string,
    updates: Partial<Omit<UserProfile, 'id' | 'userId' | 'email' | 'role' | 'joinedDate'>>
  ): UserProfile {
    const profile = memoryDb.profiles[userId];
    if (!profile) {
      throw new Error('Profile not found.');
    }
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      throw new Error('Invalid profile update payload.');
    }

    const readStr = (val: unknown, field: string, maxLen: number, trim = true): string => {
      if (typeof val !== 'string') {
        throw new Error(`Invalid ${field}: expected a string.`);
      }
      const next = trim ? val.trim() : val;
      return next.slice(0, maxLen);
    };

    // Explicit protection against client tampering with protected fields
    const safeUpdates: Partial<UserProfile> = {};
    if (updates.fullName !== undefined) safeUpdates.fullName = readStr(updates.fullName, 'fullName', 120);
    if (updates.displayName !== undefined) safeUpdates.displayName = readStr(updates.displayName, 'displayName', 120);
    if (updates.avatarUrl !== undefined) {
      if (typeof updates.avatarUrl !== 'string') {
        throw new Error('Invalid avatarUrl: expected a string.');
      }
      const trimmedAvatar = updates.avatarUrl.trim();
      if (trimmedAvatar.length > 0) {
        const isSafeDataImage = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmedAvatar);
        const isSafePathOrHttp =
          (trimmedAvatar.startsWith('/') && !trimmedAvatar.startsWith('//')) ||
          /^https?:\/\//i.test(trimmedAvatar);
        if (!isSafeDataImage && !isSafePathOrHttp) {
          throw new Error('Invalid avatarUrl format.');
        }
        if (trimmedAvatar.length > 4 * 1024 * 1024) {
          throw new Error('Avatar payload is too large.');
        }
      }
      safeUpdates.avatarUrl = trimmedAvatar;
    }
    if (updates.educationLevel !== undefined) safeUpdates.educationLevel = readStr(updates.educationLevel, 'educationLevel', 120);
    if (updates.targetExam !== undefined) safeUpdates.targetExam = readStr(updates.targetExam, 'targetExam', 160);
    if (updates.targetScore !== undefined) safeUpdates.targetScore = readStr(updates.targetScore, 'targetScore', 80);
    if (updates.examDate !== undefined) safeUpdates.examDate = readStr(updates.examDate, 'examDate', 40);
    if (updates.subjects !== undefined) {
      if (!Array.isArray(updates.subjects) || updates.subjects.some((s) => typeof s !== 'string')) {
        throw new Error('Invalid subjects: expected an array of strings.');
      }
      safeUpdates.subjects = updates.subjects.map((s) => s.trim()).filter(Boolean).slice(0, 20) as any;
    }
    if (updates.learningGoals !== undefined) {
      if (!Array.isArray(updates.learningGoals) || updates.learningGoals.some((g) => typeof g !== 'string')) {
        throw new Error('Invalid learningGoals: expected an array of strings.');
      }
      safeUpdates.learningGoals = updates.learningGoals.map((g) => g.trim().slice(0, 200)).filter(Boolean).slice(0, 25);
    }
    if (updates.preferredStudyTimeMinutes !== undefined) {
      const mins = Number(updates.preferredStudyTimeMinutes);
      if (!Number.isFinite(mins)) {
        throw new Error('Invalid preferredStudyTimeMinutes: expected a number.');
      }
      safeUpdates.preferredStudyTimeMinutes = Math.min(1440, Math.max(5, Math.round(mins)));
    }
    if (updates.timezone !== undefined) {
      const rawTimezone = typeof updates.timezone === 'string' ? updates.timezone.trim() : '';
      const normalizedTimezone = normalizeTimezone(rawTimezone || 'UTC');
      if (!normalizedTimezone) {
        const err: any = new Error('Invalid timezone: expected a valid IANA timezone (for example "Asia/Kolkata").');
        err.code = 'INVALID_TIMEZONE';
        err.statusCode = 400;
        throw err;
      }
      const currentTimezone = normalizeTimezone(profile.timezone) || 'UTC';
      if (normalizedTimezone !== currentTimezone) {
        // Anti quota-hopping cooldown: a real timezone change is accepted at
        // most once every 24 hours. Re-sending the current zone is a no-op.
        const changedAtRaw = (profile as UserProfile).timezoneChangedAt;
        const changedAtMs = changedAtRaw ? Date.parse(changedAtRaw) : Number.NaN;
        if (Number.isFinite(changedAtMs) && Date.now() - changedAtMs < TIMEZONE_CHANGE_COOLDOWN_MS) {
          const err: any = new Error('Timezone can only be changed once every 24 hours. Your daily quotas reset at local midnight in your current timezone.');
          err.code = 'TIMEZONE_CHANGE_COOLDOWN';
          err.statusCode = 429;
          throw err;
        }
        (safeUpdates as UserProfile).timezoneChangedAt = new Date().toISOString();
      }
      safeUpdates.timezone = normalizedTimezone;
    }
    if (updates.bio !== undefined) safeUpdates.bio = readStr(updates.bio, 'bio', 1000);
    if (updates.institution !== undefined) safeUpdates.institution = readStr(updates.institution, 'institution', 160);
    if (updates.onboardingStatus !== undefined) {
      if (!['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'].includes(updates.onboardingStatus as string)) {
        throw new Error('Invalid onboardingStatus.');
      }
      safeUpdates.onboardingStatus = updates.onboardingStatus;
    }
    if (updates.selectedAvatarId !== undefined) safeUpdates.selectedAvatarId = readStr(updates.selectedAvatarId, 'selectedAvatarId', 80);
    if (updates.selectedThemeId !== undefined) safeUpdates.selectedThemeId = readStr(updates.selectedThemeId, 'selectedThemeId', 80);

    Object.assign(profile, safeUpdates);
    saveDbToDisk();
    void persistProfileToSql(profile);
    return profile;
  }

  /**
   * Persist a subscription tier change in the local store. Returns the updated
   * account, or null when the user does not exist.
   */
  static updateSubscription(
    userId: string,
    subscription: string,
    expiresAt?: string
  ): UserAccount | null {
    const user = memoryDb.users[userId];
    if (!user) return null;
    user.subscription = subscription;
    user.updatedAt = new Date().toISOString();
    if (expiresAt) {
      user.subscriptionExpiresAt = expiresAt;
    }
    saveDbToDisk();
    void persistAccountToSql(user);
    return user;
  }

  static updateSettings(userId: string, updates: Partial<UserSettings>): UserSettings {
    const current = memoryDb.settings[userId];
    if (!current) {
      throw new Error('Settings not found.');
    }
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      throw new Error('Invalid settings update payload.');
    }

    if (updates.theme !== undefined) {
      if (updates.theme !== 'light' && updates.theme !== 'dark' && updates.theme !== 'system') {
        throw new Error('Invalid theme preference.');
      }
      current.theme = updates.theme;
    }
    if (updates.notifications !== undefined) {
      if (!updates.notifications || typeof updates.notifications !== 'object' || Array.isArray(updates.notifications)) {
        throw new Error('Invalid notifications settings.');
      }
      const n = updates.notifications as Record<string, unknown>;
      for (const key of ['studyReminders', 'streakAlerts', 'achievementAlerts', 'mentorAlerts', 'copilotAlerts'] as const) {
        if (n[key] !== undefined) {
          if (typeof n[key] !== 'boolean') throw new Error(`Invalid notification flag: ${key}.`);
          current.notifications[key] = n[key] as boolean;
        }
      }
    }
    if (updates.privacy !== undefined) {
      if (!updates.privacy || typeof updates.privacy !== 'object' || Array.isArray(updates.privacy)) {
        throw new Error('Invalid privacy settings.');
      }
      const p = updates.privacy as Record<string, unknown>;
      if (p.profileVisibility !== undefined) {
        if (p.profileVisibility !== 'public' && p.profileVisibility !== 'cohort' && p.profileVisibility !== 'private') {
          throw new Error('Invalid profileVisibility value.');
        }
        current.privacy.profileVisibility = p.profileVisibility;
      }
      for (const key of ['leaderboardVisibility', 'analyticsSharing'] as const) {
        if (p[key] !== undefined) {
          if (typeof p[key] !== 'boolean') throw new Error(`Invalid privacy flag: ${key}.`);
          current.privacy[key] = p[key] as boolean;
        }
      }
    }
    if (updates.learningPreferences !== undefined) {
      if (!updates.learningPreferences || typeof updates.learningPreferences !== 'object' || Array.isArray(updates.learningPreferences)) {
        throw new Error('Invalid learningPreferences settings.');
      }
      const lp = updates.learningPreferences as Record<string, unknown>;
      if (lp.socraticGuidanceLevel !== undefined) {
        if (lp.socraticGuidanceLevel !== 'high' && lp.socraticGuidanceLevel !== 'medium' && lp.socraticGuidanceLevel !== 'low') {
          throw new Error('Invalid socraticGuidanceLevel.');
        }
        current.learningPreferences.socraticGuidanceLevel = lp.socraticGuidanceLevel;
      }
      for (const key of ['showDetailedDerivations', 'timerVisible', 'soundEffects'] as const) {
        if (lp[key] !== undefined) {
          if (typeof lp[key] !== 'boolean') throw new Error(`Invalid learningPreferences flag: ${key}.`);
          current.learningPreferences[key] = lp[key] as boolean;
        }
      }
      if (lp.preferredDifficulty !== undefined) {
        if (lp.preferredDifficulty !== 'beginner' && lp.preferredDifficulty !== 'intermediate' && lp.preferredDifficulty !== 'advanced') {
          throw new Error('Invalid preferredDifficulty.');
        }
        current.learningPreferences.preferredDifficulty = lp.preferredDifficulty;
      }
    }

    saveDbToDisk();
    void persistSettingsToSql(current);
    return current;
  }

  static getMistakes(userId: string, subjectFilter?: string): MistakeRecord[] {
    const byUser = getIndexedByUser(
      memoryDb.mistakes,
      mistakesIndex,
      (m) => new Date(m.createdAt).getTime() || 0
    );
    const list = byUser.get(userId) || [];
    if (!subjectFilter || subjectFilter === 'all') {
      return [...list];
    }
    return list.filter((m) => m.subjectId === subjectFilter);
  }

  static getUserAttempts(userId: string): QuestionAttemptRecord[] {
    const byUser = getIndexedByUser(
      memoryDb.questionAttempts,
      attemptsIndex,
      (a) => new Date(a.submittedAt).getTime() || 0
    );
    return [...(byUser.get(userId) || [])];
  }

  static getUserXpTransactions(userId: string): XPTransaction[] {
    const byUser = getIndexedByUser(
      memoryDb.xpTransactions,
      xpTxIndex,
      (t) => new Date(t.timestamp).getTime() || 0
    );
    return [...(byUser.get(userId) || [])];
  }

  static getUserStatistics(userId: string, preloadedAttempts?: QuestionAttemptRecord[]): UserStatistics {
    const attempts = preloadedAttempts ?? this.getUserAttempts(userId);
    const gam = memoryDb.gamification[userId] || {
      xp: 0,
      currentStreak: 0,
      longestStreak: 0,
    };

    const completed = attempts.filter((a) => a.status === 'CORRECT' || a.status === 'INCORRECT');
    const correct = completed.filter((a) => a.isCorrect).length;
    const incorrect = completed.filter((a) => !a.isCorrect).length;
    const abandoned = attempts.filter((a) => a.status === 'ABANDONED').length;

    // Accuracy formula: (correct completed attempts / completed answerable attempts) * 100
    const accuracy = completed.length > 0 ? Math.round((correct / completed.length) * 100) : 0;
    const totalTimeSeconds = attempts.reduce((sum, a) => sum + (a.solvingTimeSeconds || 0), 0);

    const subjects: ('math' | 'cs' | 'physics' | 'chemistry' | 'biology' | 'english' | 'data_science')[] = [
      'math',
      'cs',
      'physics',
      'chemistry',
      'biology',
      'english',
      'data_science',
    ];

    const subjectBreakdown: Record<string, any> = {};
    for (const sub of subjects) {
      const subAttempts = completed.filter((a) => a.subjectId === sub);
      const subCorrect = subAttempts.filter((a) => a.isCorrect).length;
      subjectBreakdown[sub] = {
        attempted: subAttempts.length,
        correct: subCorrect,
        accuracy: subAttempts.length > 0 ? Math.round((subCorrect / subAttempts.length) * 100) : 0,
      };
    }

    // Recent 7 days activity
    const activityMap: Record<string, { questionsSolved: number; xpEarned: number }> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      activityMap[dateStr] = { questionsSolved: 0, xpEarned: 0 };
    }

    for (const att of attempts) {
      const dateStr = att.submittedAt.split('T')[0];
      if (activityMap[dateStr]) {
        activityMap[dateStr].questionsSolved += 1;
        activityMap[dateStr].xpEarned += att.xpAwarded;
      }
    }

    const recentActivity = Object.entries(activityMap).map(([date, data]) => ({
      date,
      questionsSolved: data.questionsSolved,
      xpEarned: data.xpEarned,
    }));

    const extras = memoryDb.gamificationExtras?.[userId];
    return {
      userId,
      totalAttempts: attempts.length,
      completedAttempts: completed.length,
      correctAnswers: correct,
      incorrectAnswers: incorrect,
      abandonedCount: abandoned,
      accuracyPercentage: accuracy,
      totalXp: gam.xp,
      currentStreak: gam.currentStreak,
      longestStreak: gam.longestStreak,
      totalStudyTimeMinutes: Math.round(totalTimeSeconds / 60) + (extras?.studyMinutesLogged || 0),
      subjectBreakdown: subjectBreakdown as any,
      recentActivity,
    };
  }

  static getLeaderboard(
    currentUserId?: string,
    timeframe: string = 'all_time',
    subject?: string
  ): LeaderboardEntry[] {
    const list: Array<{
      userId: string;
      email?: string;
      displayName: string;
      avatarUrl: string;
      xp: number;
      level: number;
      streak: number;
    }> = [];

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Read-only traversal across registered accounts, profiles, and gamification records
    const allUserIds = new Set([
      ...Object.keys(memoryDb.users),
      ...Object.keys(memoryDb.profiles),
      ...Object.keys(memoryDb.gamification),
    ]);

    const xpByUser = getIndexedByUser(
      memoryDb.xpTransactions,
      xpTxIndex,
      (t) => new Date(t.timestamp).getTime() || 0
    );
    const attemptsByUser = getIndexedByUser(
      memoryDb.questionAttempts,
      attemptsIndex,
      (a) => new Date(a.submittedAt).getTime() || 0
    );
    const sevenDaysAgoMs = sevenDaysAgo.getTime();
    const thirtyDaysAgoMs = thirtyDaysAgo.getTime();

    for (const userId of allUserIds) {
      const profile = memoryDb.profiles[userId];
      const userAcc = memoryDb.users[userId];
      if (!profile && !userAcc) continue;
      const gam = memoryDb.gamification[userId] || {
        userId,
        xp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        lastActiveDate: '',
        dailyQuestionsSolvedToday: 0,
        dailyAllowanceLimit: DAILY_PRACTICE_LIMIT,
      };

      const userXpTxs = xpByUser.get(userId) || [];
      let calculatedXp = gam.xp;

      if (gam.xp === 0) {
        // Brand new users or zero-XP users always have 0 XP across all filters
        calculatedXp = 0;
      } else if (timeframe === 'daily') {
        // Calculate daily XP from today's transactions + today's questions solved
        let txXp = 0;
        for (const t of userXpTxs) {
          if (t.timestamp.startsWith(todayStr)) txXp += t.amount;
        }
        calculatedXp = Math.max(txXp, (gam.dailyQuestionsSolvedToday || 0) * 5);
      } else if (timeframe === 'weekly') {
        // Calculate weekly XP (last 7 days)
        let txXp = 0;
        for (const t of userXpTxs) {
          if (new Date(t.timestamp).getTime() >= sevenDaysAgoMs) txXp += t.amount;
        }
        const baseWeekly = Math.round(gam.xp * 0.35);
        calculatedXp = Math.max(txXp, baseWeekly, (gam.dailyQuestionsSolvedToday || 0) * 5);
      } else if (timeframe === 'monthly') {
        // Calculate monthly XP (last 30 days)
        let txXp = 0;
        for (const t of userXpTxs) {
          if (new Date(t.timestamp).getTime() >= thirtyDaysAgoMs) txXp += t.amount;
        }
        const baseMonthly = Math.round(gam.xp * 0.75);
        calculatedXp = Math.max(txXp, baseMonthly);
      } else {
        // All-time XP
        calculatedXp = gam.xp;
      }

      // Filter by subject if specified
      if (subject && subject !== 'all') {
        const userAttempts = attemptsByUser.get(userId) || [];
        let subjectAttemptCount = 0;
        let subXp = 0;
        for (const a of userAttempts) {
          if (a.subjectId === subject) {
            subjectAttemptCount++;
            subXp += a.xpAwarded || 0;
          }
        }
        if (subjectAttemptCount > 0) {
          calculatedXp = Math.min(calculatedXp, Math.max(0, subXp));
        } else if (userId !== currentUserId && gam.xp > 0) {
          calculatedXp = Math.max(10, Math.round(calculatedXp * 0.25));
        } else {
          calculatedXp = 0;
        }
      }

      // Always preserve the scholar's registered name / display name / email name
      const safeDisplayName =
        profile?.displayName ||
        profile?.fullName ||
        (userAcc?.email ? userAcc.email.split('@')[0] : 'Scholar');

      const userEmail = userAcc?.email || profile?.email || '';

      list.push({
        userId,
        email: userEmail,
        displayName: safeDisplayName,
        avatarUrl: profile?.avatarUrl || '',
        xp: calculatedXp,
        level: calculateLevelFromXp(gam.xp).level,
        streak: gam.currentStreak,
      });
    }

    list.sort((a, b) => b.xp - a.xp);

    return list.map((item, index) => ({
      rank: index + 1,
      userId: item.userId,
      displayName: item.displayName,
      avatarUrl: item.avatarUrl,
      xp: item.xp,
      level: item.level,
      streak: item.streak,
      streakDays: item.streak,
      isCurrentUser: item.userId === currentUserId,
    }));
  }

  /**
   * Award XP for a server-verified activity exactly once per idempotency key.
   * The key is persisted in the XP ledger metadata so retries, completion
   * toggles and repeated lesson submissions cannot mint additional rewards.
   */
  static awardVerifiedActivityXp(params: {
    userId: string;
    amount: number;
    rewardKey: string;
    reason: XPTransaction['reason'];
    relatedConceptId?: string;
    metadata?: Record<string, any>;
  }): { awarded: number; xp: number; level: number } {
    const { userId, rewardKey, reason } = params;
    const amount = Math.round(Number(params.amount));
    if (!userId || typeof rewardKey !== 'string' || !rewardKey || rewardKey.length > 256) {
      throw new Error('Invalid verified XP reward.');
    }
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 500) {
      throw new Error('Invalid verified XP amount.');
    }

    const gam = this.getGamification(userId);
    if (!gam) throw new Error('User gamification record not found.');

    const existing = memoryDb.xpTransactions.find(
      (tx) => tx.userId === userId && tx.metadata?.rewardKey === rewardKey
    );
    if (existing) {
      return { awarded: 0, xp: gam.xp || 0, level: gam.level || calculateLevelFromXp(gam.xp || 0).level };
    }

    gam.xp = (gam.xp || 0) + amount;
    gam.level = calculateLevelFromXp(gam.xp).level;
    gam.lastActiveDate = new Date().toISOString().split('T')[0];

    const tx: XPTransaction = {
      id: `xp-verified-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      userId,
      amount,
      reason,
      relatedConceptId: params.relatedConceptId,
      metadata: { ...(params.metadata || {}), rewardKey },
      timestamp: new Date().toISOString(),
    };
    memoryDb.xpTransactions.unshift(tx);
    saveDbToDisk();
    void persistXpUpdateAtomicToSql(gam, tx);
    return { awarded: amount, xp: gam.xp, level: gam.level };
  }

  static updateUserXp(userId: string, newXp: number, reason: string = 'Activity'): { xp: number; level: number } {
    let gam = memoryDb.gamification[userId];
    if (!gam) {
      gam = this.getGamification(userId) || {
        userId,
        xp: 0,
        level: 1,
        currentStreak: 1,
        longestStreak: 1,
        lastActiveDate: new Date().toISOString().split('T')[0],
        dailyQuestionsSolvedToday: 0,
        dailyAllowanceLimit: 25,
      };
      memoryDb.gamification[userId] = gam;
    }
    const previousXp = gam.xp || 0;
    gam.xp = Math.max(0, newXp);
    gam.level = calculateLevelFromXp(gam.xp).level;
    gam.lastActiveDate = new Date().toISOString().split('T')[0];

    const delta = Math.max(0, gam.xp - previousXp);
    let xpTx: XPTransaction | undefined;
    if (delta > 0) {
      xpTx = {
        id: `xp-tx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        userId,
        amount: delta,
        reason: (reason as any) || 'QUESTION_CORRECT',
        timestamp: new Date().toISOString(),
      };
      memoryDb.xpTransactions.unshift(xpTx);
    }

    saveDbToDisk();
    void persistXpUpdateAtomicToSql(gam, xpTx || null);
    return { xp: gam.xp, level: gam.level };
  }

  // ==========================================
  // CREATOR STUDIO DATABASE METHODS (VOLUME 4)
  // ==========================================

  static createSource(
    userId: string,
    params: {
      title: string;
      sourceType: 'pdf' | 'url' | 'text';
      originalContent: string;
      extractedText: string;
      fileName?: string;
      fileSize?: number;
      url?: string;
    }
  ): CreatorSource {
    const now = new Date().toISOString();
    const id = `src-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const wordCount = params.extractedText
      ? params.extractedText.trim().split(/\s+/).filter(Boolean).length
      : 0;

    const source: CreatorSource = {
      id,
      userId,
      title: params.title || 'Untitled Source Document',
      sourceType: params.sourceType,
      originalContent: params.originalContent,
      extractedText: params.extractedText,
      fileName: params.fileName,
      fileSize: params.fileSize,
      url: params.url,
      wordCount,
      status: 'ready',
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.creatorSources[id] = source;
    saveDbToDisk();
    void persistDomainRecordToSql('creator_source', id, userId, source as unknown as Record<string, any>);
    return source;
  }

  static getSources(userId: string, search?: string): CreatorSource[] {
    let sources = Object.values(memoryDb.creatorSources).filter(
      (s) => s.userId === userId
    );

    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      sources = sources.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.extractedText.toLowerCase().includes(q) ||
          (s.fileName && s.fileName.toLowerCase().includes(q))
      );
    }

    return sources.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  static getSource(userId: string, sourceId: string): CreatorSource | null {
    const source = memoryDb.creatorSources[sourceId];
    if (!source || source.userId !== userId) {
      return null;
    }
    return source;
  }

  static deleteSource(userId: string, sourceId: string): boolean {
    const source = memoryDb.creatorSources[sourceId];
    if (!source || source.userId !== userId) {
      return false;
    }
    delete memoryDb.creatorSources[sourceId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('creator_source', sourceId);
    return true;
  }

  static createResource(
    userId: string,
    params: {
      sourceId?: string;
      sourceIds?: string[];
      title: string;
      resourceType: CreatorResourceType;
      subjectId?: any;
      difficulty?: any;
      tags?: string[];
      content: any;
      isPublic?: boolean;
    }
  ): CreatorResource {
    const now = new Date().toISOString();
    const id = `res-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const initialSnapshot = JSON.parse(JSON.stringify(params.content || {}));

    const resource: CreatorResource = {
      id,
      userId,
      sourceId: params.sourceId,
      ...(params.sourceIds && params.sourceIds.length > 0 ? { sourceIds: [...params.sourceIds] } : {}),
      title: params.title || 'Synthesized Concept',
      resourceType: params.resourceType,
      subjectId: params.subjectId || 'math',
      difficulty: params.difficulty || 'medium',
      tags: params.tags || ['ai-synthesized'],
      content: initialSnapshot,
      version: 1,
      status: 'ready',
      isPublic: params.isPublic !== undefined ? params.isPublic : false,
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.creatorResources[id] = resource;
    memoryDb.creatorResourceVersions[id] = [
      {
        id: `ver-${id}-1`,
        resourceId: id,
        versionNumber: 1,
        content: JSON.parse(JSON.stringify(initialSnapshot)),
        changelog: 'Initial synthesis',
        createdAt: now,
      },
    ];
    saveDbToDisk();
    void persistDomainRecordToSql('creator_resource', id, userId, resource as unknown as Record<string, any>);
    void persistDomainRecordToSql('creator_resource_versions', id, userId, {
      versions: memoryDb.creatorResourceVersions[id],
    });

    return resource;
  }

  static getResources(
    userId: string,
    filters?: {
      type?: string;
      subject?: string;
      search?: string;
      status?: string;
    }
  ): CreatorResource[] {
    let resources = Object.values(memoryDb.creatorResources).filter(
      (r) => r.userId === userId
    );

    if (filters) {
      if (filters.type && filters.type !== 'all') {
        resources = resources.filter((r) => r.resourceType === filters.type);
      }
      if (filters.subject && filters.subject !== 'all') {
        resources = resources.filter((r) => r.subjectId === filters.subject);
      }
      if (filters.status && filters.status !== 'all') {
        resources = resources.filter((r) => r.status === filters.status);
      }
      if (filters.search && filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        resources = resources.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
    }

    return resources.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  static getResource(userId: string, resourceId: string): CreatorResource | null {
    const resource = memoryDb.creatorResources[resourceId];
    if (!resource || resource.userId !== userId) {
      return null;
    }
    return resource;
  }

  static updateResource(
    userId: string,
    resourceId: string,
    updates: {
      title?: string;
      content?: any;
      tags?: string[];
      difficulty?: any;
      subjectId?: any;
      status?: 'ready' | 'draft' | 'archived';
      isPublic?: boolean;
      changelog?: string;
    }
  ): CreatorResource | null {
    const resource = memoryDb.creatorResources[resourceId];
    if (!resource || resource.userId !== userId) {
      return null;
    }

    const now = new Date().toISOString();
    let newVersion = resource.version;

    if (updates.content !== undefined) {
      const history = memoryDb.creatorResourceVersions[resourceId] || [];
      newVersion = Math.max(resource.version, ...history.map((entry) => entry.versionNumber)) + 1;
      const snapshot = JSON.parse(JSON.stringify(updates.content));
      resource.content = snapshot;
      memoryDb.creatorResourceVersions[resourceId] = history.concat({
        id: `ver-${resourceId}-${newVersion}`,
        resourceId,
        versionNumber: newVersion,
        content: JSON.parse(JSON.stringify(snapshot)),
        changelog: updates.changelog || `Updated to version ${newVersion}`,
        createdAt: now,
      });
    }

    if (updates.title) resource.title = updates.title;
    if (updates.tags) resource.tags = updates.tags;
    if (updates.difficulty) resource.difficulty = updates.difficulty;
    if (updates.subjectId) resource.subjectId = updates.subjectId;
    if (updates.status) resource.status = updates.status;
    if (updates.isPublic !== undefined) resource.isPublic = updates.isPublic;

    resource.version = newVersion;
    resource.updatedAt = now;
    saveDbToDisk();
    void persistDomainRecordToSql('creator_resource', resourceId, userId, resource as unknown as Record<string, any>);
    if (updates.content !== undefined) {
      void persistDomainRecordToSql('creator_resource_versions', resourceId, userId, {
        versions: memoryDb.creatorResourceVersions[resourceId] || [],
      });
    }

    return resource;
  }

  static deleteResource(userId: string, resourceId: string): boolean {
    const resource = memoryDb.creatorResources[resourceId];
    if (!resource || resource.userId !== userId) {
      return false;
    }
    delete memoryDb.creatorResources[resourceId];
    delete memoryDb.creatorResourceVersions[resourceId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('creator_resource', resourceId);
    void deleteDomainRecordFromSql('creator_resource_versions', resourceId);
    return true;
  }

  static getResourceVersions(
    userId: string,
    resourceId: string
  ): CreatorResourceVersion[] {
    const resource = memoryDb.creatorResources[resourceId];
    if (!resource || resource.userId !== userId) {
      return [];
    }
    const existing = memoryDb.creatorResourceVersions[resourceId];
    if (!existing || existing.length === 0) {
      return [
        {
          id: `ver-${resourceId}-${resource.version || 1}`,
          resourceId,
          versionNumber: resource.version || 1,
          content: JSON.parse(JSON.stringify(resource.content || {})),
          changelog: 'Initial synthesis',
          createdAt: resource.createdAt,
        },
      ];
    }
    return [...existing]
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }

  static restoreResourceVersion(userId: string, resourceId: string, versionNumber: number): CreatorResource | null {
    const resource = memoryDb.creatorResources[resourceId];
    if (!resource || resource.userId !== userId) return null;

    const versions = memoryDb.creatorResourceVersions[resourceId] || [];
    const selected = versions.find((entry) => entry.versionNumber === versionNumber);
    if (!selected) return null;

    const now = new Date().toISOString();
    const nextVersion = Math.max(resource.version, ...versions.map((entry) => entry.versionNumber)) + 1;
    const restoredContent = JSON.parse(JSON.stringify(selected.content));

    memoryDb.creatorResourceVersions[resourceId] = versions.concat({
      id: `ver-${resourceId}-${nextVersion}`,
      resourceId,
      versionNumber: nextVersion,
      content: JSON.parse(JSON.stringify(restoredContent)),
      changelog: `Restored from version ${versionNumber}`,
      createdAt: now,
    });
    resource.content = restoredContent;
    resource.version = nextVersion;
    resource.updatedAt = now;
    saveDbToDisk();
    void persistDomainRecordToSql('creator_resource', resourceId, userId, resource as unknown as Record<string, any>);
    void persistDomainRecordToSql('creator_resource_versions', resourceId, userId, {
      versions: memoryDb.creatorResourceVersions[resourceId],
    });
    return resource;
  }

  static createJob(
    userId: string,
    params: {
      type: 'generate_resource' | 'process_source';
      stepMessage?: string;
    }
  ): CreatorJob {
    const now = new Date().toISOString();
    const id = `job-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const job: CreatorJob = {
      id,
      userId,
      type: params.type,
      status: 'processing',
      progress: 10,
      stepMessage: params.stepMessage || 'Initializing intake pipeline...',
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.creatorJobs[id] = job;
    return job;
  }

  static updateJob(
    jobId: string,
    updates: {
      status?: 'pending' | 'processing' | 'completed' | 'failed';
      progress?: number;
      stepMessage?: string;
      resultResourceId?: string;
      error?: string;
    }
  ): CreatorJob | null {
    const job = memoryDb.creatorJobs[jobId];
    if (!job) return null;

    if (updates.status) job.status = updates.status;
    if (updates.progress !== undefined) job.progress = updates.progress;
    if (updates.stepMessage) job.stepMessage = updates.stepMessage;
    if (updates.resultResourceId) job.resultResourceId = updates.resultResourceId;
    if (updates.error) job.error = updates.error;
    job.updatedAt = new Date().toISOString();

    return job;
  }

  static getJob(jobId: string): CreatorJob | null {
    return memoryDb.creatorJobs[jobId] || null;
  }

  // ==================== COPILOT CONVERSATIONS & MESSAGES ====================

  static listCopilotConversations(userId: string, search?: string): CopilotConversation[] {
    const list = Object.values(memoryDb.copilotConversations).filter(
      (c) => c.userId === userId
    );

    let filtered = list;
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      filtered = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          (c.lastMessageSnippet && c.lastMessageSnippet.toLowerCase().includes(q))
      );
    }

    // Pinned first, then sorted by updatedAt desc
    return filtered.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }

  static getCopilotConversation(
    userId: string,
    conversationId: string
  ): { conversation: CopilotConversation; messages: CopilotMessage[] } | null {
    const conv = memoryDb.copilotConversations[conversationId];
    if (!conv || conv.userId !== userId) {
      return null;
    }
    const msgs = memoryDb.copilotMessages[conversationId] || [];
    return {
      conversation: conv,
      messages: [...msgs],
    };
  }

  static createCopilotConversation(
    userId: string,
    data: {
      title?: string;
      mode?: CopilotMode;
      learnerLevel?: LearnerLevel;
      subjectId?: any;
    }
  ): CopilotConversation {
    const id = `conv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const conversation: CopilotConversation = {
      id,
      userId,
      title: data.title || 'New Tutoring Session',
      mode: data.mode || 'socratic_hint',
      learnerLevel: data.learnerLevel || 'intermediate',
      subjectId: data.subjectId,
      pinned: false,
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.copilotConversations[id] = conversation;
    memoryDb.copilotMessages[id] = [];
    saveDbToDisk();
    void persistDomainRecordToSql('copilot_conv', id, userId, conversation as unknown as Record<string, any>);
    void persistDomainRecordToSql('copilot_msgs', id, userId, { messages: [] });
    return conversation;
  }

  static updateCopilotConversation(
    userId: string,
    conversationId: string,
    updates: Partial<CopilotConversation>
  ): CopilotConversation | null {
    const conv = memoryDb.copilotConversations[conversationId];
    if (!conv || conv.userId !== userId) {
      return null;
    }

    if (updates.title !== undefined) conv.title = updates.title;
    if (updates.mode !== undefined) conv.mode = updates.mode;
    if (updates.learnerLevel !== undefined) conv.learnerLevel = updates.learnerLevel;
    if (updates.subjectId !== undefined) conv.subjectId = updates.subjectId;
    if (updates.pinned !== undefined) conv.pinned = updates.pinned;
    conv.updatedAt = new Date().toISOString();

    saveDbToDisk();
    void persistDomainRecordToSql('copilot_conv', conversationId, userId, conv as unknown as Record<string, any>);
    return conv;
  }

  static deleteCopilotConversation(userId: string, conversationId: string): boolean {
    const conv = memoryDb.copilotConversations[conversationId];
    if (!conv || conv.userId !== userId) {
      return false;
    }

    delete memoryDb.copilotConversations[conversationId];
    delete memoryDb.copilotMessages[conversationId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('copilot_conv', conversationId);
    void deleteDomainRecordFromSql('copilot_msgs', conversationId);
    return true;
  }

  static addCopilotMessage(
    userId: string,
    conversationId: string,
    messageData: {
      role: 'user' | 'assistant' | 'system' | 'tool';
      content: string;
      mode?: CopilotMode;
      modelUsed?: string;
      hintOnly?: boolean;
      unavailableReason?: CopilotUnavailableReason;
      fallbackPracticeQuestions?: CopilotFallbackQuestion[];
      citations?: CopilotCitation[];
      toolCalls?: CopilotToolCall[];
      artifact?: CopilotArtifact;
    }
  ): CopilotMessage {
    let conv = memoryDb.copilotConversations[conversationId];
    const now = new Date().toISOString();

    if (!conv) {
      // Auto-create conversation if not present
      conv = this.createCopilotConversation(userId, {
        title: messageData.content.slice(0, 45) + (messageData.content.length > 45 ? '...' : ''),
        mode: messageData.mode,
      });
    }

    const msgId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newMsg: CopilotMessage = {
      id: msgId,
      conversationId: conv.id,
      userId,
      role: messageData.role,
      content: messageData.content,
      mode: messageData.mode || conv.mode,
      modelUsed: messageData.modelUsed,
      hintOnly: messageData.hintOnly,
      unavailableReason: messageData.unavailableReason,
      fallbackPracticeQuestions: messageData.fallbackPracticeQuestions,
      citations: messageData.citations,
      toolCalls: messageData.toolCalls,
      artifact: messageData.artifact,
      timestamp: now,
    };

    if (!memoryDb.copilotMessages[conv.id]) {
      memoryDb.copilotMessages[conv.id] = [];
    }

    memoryDb.copilotMessages[conv.id].push(newMsg);

    // Update conversation metadata
    conv.messageCount = memoryDb.copilotMessages[conv.id].length;
    conv.lastMessageSnippet = messageData.content.slice(0, 100);
    conv.updatedAt = now;

    // If it was the first user message and title is default, auto-generate a meaningful title
    if (
      conv.messageCount <= 2 &&
      messageData.role === 'user' &&
      (conv.title === 'New Tutoring Session' || conv.title === 'New Socratic Chat')
    ) {
      const cleanTitle = messageData.content
        .replace(/\s+/g, ' ')
        .replace(/[^\w\s\$\+\-\*\/\=\^\(\)]/g, '')
        .trim()
        .slice(0, 45);
      if (cleanTitle) {
        conv.title = cleanTitle;
      }
    }

    saveDbToDisk();
    void persistDomainRecordToSql('copilot_conv', conv.id, userId, conv as unknown as Record<string, any>);
    void persistDomainRecordToSql('copilot_msgs', conv.id, userId, { messages: memoryDb.copilotMessages[conv.id] });
    return newMsg;
  }

  static rollbackCopilotUserMessage(
    userId: string,
    conversationId: string,
    messageId: string,
    deleteIfEmpty = false
  ): boolean {
    const conv = memoryDb.copilotConversations[conversationId];
    if (!conv || conv.userId !== userId) {
      return false;
    }

    const existing = memoryDb.copilotMessages[conversationId] || [];
    const next = existing.filter((m) => !(m.id === messageId && m.role === 'user'));
    if (next.length === existing.length) {
      return false;
    }

    if (deleteIfEmpty && next.length === 0) {
      delete memoryDb.copilotConversations[conversationId];
      delete memoryDb.copilotMessages[conversationId];
      saveDbToDisk();
      void deleteDomainRecordFromSql('copilot_conv', conversationId);
      void deleteDomainRecordFromSql('copilot_msgs', conversationId);
      return true;
    }

    memoryDb.copilotMessages[conversationId] = next;
    conv.messageCount = next.length;
    conv.lastMessageSnippet = next.length > 0 ? next[next.length - 1].content.slice(0, 100) : undefined;
    conv.updatedAt = new Date().toISOString();
    saveDbToDisk();
    void persistDomainRecordToSql('copilot_conv', conversationId, userId, conv as unknown as Record<string, any>);
    void persistDomainRecordToSql('copilot_msgs', conversationId, userId, { messages: next });
    return true;
  }

  static clearCopilotConversation(userId: string, conversationId: string): boolean {
    const conv = memoryDb.copilotConversations[conversationId];
    if (!conv || conv.userId !== userId) {
      return false;
    }

    memoryDb.copilotMessages[conversationId] = [];
    conv.messageCount = 0;
    conv.lastMessageSnippet = undefined;
    conv.updatedAt = new Date().toISOString();
    saveDbToDisk();
    void persistDomainRecordToSql('copilot_conv', conversationId, userId, conv as unknown as Record<string, any>);
    void persistDomainRecordToSql('copilot_msgs', conversationId, userId, { messages: [] });
    return true;
  }

  static deleteAllCopilotConversations(userId: string): number {
    let count = 0;
    const deletedIds: string[] = [];
    for (const [convId, conv] of Object.entries(memoryDb.copilotConversations)) {
      if (conv.userId === userId) {
        delete memoryDb.copilotConversations[convId];
        delete memoryDb.copilotMessages[convId];
        deletedIds.push(convId);
        count++;
      }
    }
    if (count > 0) {
      saveDbToDisk();
      for (const convId of deletedIds) {
        void deleteDomainRecordFromSql('copilot_conv', convId);
        void deleteDomainRecordFromSql('copilot_msgs', convId);
      }
    }
    return count;
  }

  static exportAllCopilotHistory(userId: string): any {
    const conversations = this.listCopilotConversations(userId);
    const fullHistory = conversations.map((conv) => {
      const res = this.getCopilotConversation(userId, conv.id);
      return {
        conversation: conv,
        messages: res ? res.messages : [],
      };
    });
    return {
      userId,
      exportedAt: new Date().toISOString(),
      totalConversations: fullHistory.length,
      history: fullHistory,
    };
  }

  // ==================== MENTORSHIP DOMAIN METHODS ====================

  static listMentors(options?: {
    search?: string;
    subjectId?: any;
    track?: string;
    format?: string;
    sortBy?: 'rating' | 'experience' | 'sessions' | 'recommended';
    page?: number;
    limit?: number;
  }): { mentors: MentorProfile[]; total: number; page: number; totalPages: number } {
    let list = Object.values(memoryDb.mentorProfiles).filter((m) => m.isVerified !== false);
    const { search, subjectId, track, format, sortBy = 'recommended', page = 1, limit = 12 } = options || {};

    if (subjectId) {
      list = list.filter((m) => m.subjects.includes(subjectId));
    }

    if (track && track.trim()) {
      const qTrack = track.toLowerCase().trim();
      list = list.filter((m) => m.supportedTracks.some((t) => t.toLowerCase().includes(qTrack)));
    }

    if (format && format.trim()) {
      list = list.filter((m) => m.format.includes(format as any));
    }

    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.headline.toLowerCase().includes(q) ||
          m.bio.toLowerCase().includes(q) ||
          m.areasOfExpertise.some((e) => e.toLowerCase().includes(q)) ||
          m.education.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'rating') {
      list.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    } else if (sortBy === 'experience') {
      list.sort((a, b) => b.teachingExperienceYears - a.teachingExperienceYears);
    } else if (sortBy === 'sessions') {
      list.sort((a, b) => b.sessionsCompleted - a.sessionsCompleted);
    } else {
      // Default: verified first, then rating
      list.sort((a, b) => {
        if (a.isVerified && !b.isVerified) return -1;
        if (!a.isVerified && b.isVerified) return 1;
        return b.rating - a.rating || b.sessionsCompleted - a.sessionsCompleted;
      });
    }

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const paginated = list.slice(offset, offset + limit);

    return {
      mentors: paginated,
      total,
      page,
      totalPages,
    };
  }

  static getMentor(mentorId: string): MentorProfile | null {
    return memoryDb.mentorProfiles[mentorId] || null;
  }

  static getMentorByUserId(userId: string): MentorProfile | null {
    return Object.values(memoryDb.mentorProfiles).find((m) => m.userId === userId) || null;
  }

  static createOrUpdateMentorProfile(
    userId: string,
    data: Partial<MentorProfile>
  ): MentorProfile {
    const now = new Date().toISOString();
    let existing = this.getMentorByUserId(userId);
    const userProfile = memoryDb.profiles[userId];

    const resolvedEmail = (data.email || userProfile?.email || memoryDb.users[userId]?.email || '').trim().toLowerCase() || undefined;

    if (!existing) {
      const mentorId = `mentor-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      existing = {
        id: mentorId,
        userId,
        email: resolvedEmail,
        name: data.name || userProfile?.fullName || 'Educator',
        avatarUrl: data.avatarUrl || userProfile?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
        headline: data.headline || 'STEM Educator & Specialist',
        bio: data.bio || 'Mentoring students with rigorous first-principles derivations.',
        subjects: data.subjects || ['math'],
        areasOfExpertise: data.areasOfExpertise || ['STEM Curriculum'],
        teachingExperienceYears: data.teachingExperienceYears || 3,
        education: data.education || 'Degree in STEM / Education',
        credentials: data.credentials || ['Verified Educator'],
        supportedTracks: data.supportedTracks || ['College STEM', 'AP Calculus'],
        availability: data.availability || {
          days: ['Monday', 'Wednesday', 'Friday'],
          timeSlots: ['16:00 - 18:00 UTC'],
          timezone: userProfile?.timezone || 'UTC',
          cadence: 'weekly',
        },
        mentoringStyle: data.mentoringStyle || 'Socratic guidance and derivation-first explanation.',
        languages: data.languages || ['English'],
        isVerified: true,
        acceptingNewMentees: data.acceptingNewMentees !== undefined ? data.acceptingNewMentees : true,
        maxMentees: data.maxMentees || 5,
        activeMenteesCount: 0,
        rating: 5.0,
        reviewCount: 0,
        sessionsCompleted: 0,
        responseRatePercent: 100,
        format: data.format || ['one_on_one', 'weekly_checkin'],
        pricingType: data.pricingType || 'free_community',
        createdAt: now,
        updatedAt: now,
      };
      memoryDb.mentorProfiles[mentorId] = existing;
    } else {
      if (resolvedEmail) existing.email = resolvedEmail;
      if (data.name) existing.name = data.name;
      if (data.avatarUrl) existing.avatarUrl = data.avatarUrl;
      if (data.headline) existing.headline = data.headline;
      if (data.bio) existing.bio = data.bio;
      if (data.subjects) existing.subjects = data.subjects;
      if (data.areasOfExpertise) existing.areasOfExpertise = data.areasOfExpertise;
      if (data.teachingExperienceYears !== undefined) existing.teachingExperienceYears = data.teachingExperienceYears;
      if (data.education) existing.education = data.education;
      if (data.credentials) existing.credentials = data.credentials;
      if (data.supportedTracks) existing.supportedTracks = data.supportedTracks;
      if (data.availability) existing.availability = data.availability;
      if (data.mentoringStyle) existing.mentoringStyle = data.mentoringStyle;
      if (data.languages) existing.languages = data.languages;
      if (data.acceptingNewMentees !== undefined) existing.acceptingNewMentees = data.acceptingNewMentees;
      if (data.maxMentees !== undefined) existing.maxMentees = data.maxMentees;
      if (data.format) existing.format = data.format;
      if (data.pricingType) existing.pricingType = data.pricingType;
      existing.updatedAt = now;
    }

    // Upgrade role in userProfile if not already educator or admin
    if (userProfile && userProfile.role === 'student') {
      userProfile.role = 'educator';
      void persistProfileToSql(userProfile);
    }

    saveDbToDisk();
    void persistMentorProfileToSql(existing);
    return existing;
  }

  static saveMentorApplication(record: any): any {
    if (!memoryDb.mentorApplications) memoryDb.mentorApplications = {};
    memoryDb.mentorApplications[record.id] = record;
    saveDbToDisk();
    return record;
  }

  static listMentorApplicationsLocal(): any[] {
    if (!memoryDb.mentorApplications) return [];
    return Object.values(memoryDb.mentorApplications).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
  }

  static listMentorApplicationsForApplicantLocal(userId: string, email?: string): any[] {
    const cleanEmail = (email || '').trim().toLowerCase();
    return this.listMentorApplicationsLocal().filter(
      (app) => app.applicantUid === userId || (cleanEmail && app.applicantEmail?.toLowerCase() === cleanEmail)
    );
  }

  static getMentorApplicationLocal(id: string): any | null {
    return memoryDb.mentorApplications?.[id] || null;
  }

  static addNotification(notification: any): void {
    if (!memoryDb.notifications) memoryDb.notifications = [];
    memoryDb.notifications.unshift(notification);
    saveDbToDisk();
  }

  // ==================== MENTORSHIP REQUESTS ====================

  static createMentorshipRequest(
    learnerId: string,
    data: {
      mentorId: string;
      subjectId: any;
      targetTrack?: string;
      goalDescription: string;
      initialMessage: string;
      preferredCadence?: 'weekly' | 'biweekly' | 'on_demand';
      learnerEmail?: string;
    }
  ): { request: MentorshipRequest; error?: string } {
    const learnerProfile = memoryDb.profiles[learnerId];
    const learnerUser = memoryDb.users[learnerId];
    const mentor = memoryDb.mentorProfiles[data.mentorId];

    if (!mentor) {
      return { request: null as any, error: 'Mentor profile not found.' };
    }

    if (mentor.isVerified === false) {
      return { request: null as any, error: 'This mentor has not yet been approved by the platform owner.' };
    }

    // Prevent requesting self
    if (mentor.userId === learnerId) {
      return { request: null as any, error: 'Cannot request mentorship from yourself.' };
    }

    if (mentor.acceptingNewMentees === false) {
      return { request: null as any, error: 'This mentor is not currently accepting new mentees.' };
    }

    if (
      typeof mentor.maxMentees === 'number' &&
      mentor.maxMentees > 0 &&
      mentor.activeMenteesCount >= mentor.maxMentees
    ) {
      return { request: null as any, error: 'This mentor is currently at full mentee capacity.' };
    }

    // Prevent duplicate active mentorship relationship with same mentor
    const existingActiveRel = Object.values(memoryDb.mentorshipRelationships).find(
      (r) => r.learnerId === learnerId && r.mentorId === data.mentorId && r.status === 'ACTIVE'
    );
    if (existingActiveRel) {
      return { request: null as any, error: 'You already have an active mentorship with this mentor.' };
    }

    // Prevent duplicate active pending requests to same mentor
    const existingPending = Object.values(memoryDb.mentorshipRequests).find(
      (r) => r.learnerId === learnerId && r.mentorId === data.mentorId && r.status === 'PENDING'
    );
    if (existingPending) {
      return { request: existingPending, error: 'You already have a pending request with this mentor.' };
    }

    const learnerEmail = (data.learnerEmail || learnerUser?.email || learnerProfile?.email || '').trim().toLowerCase() || undefined;
    const mentorEmail = (
      mentor.email ||
      memoryDb.users[mentor.userId]?.email ||
      memoryDb.profiles[mentor.userId]?.email ||
      ''
    ).trim().toLowerCase() || undefined;

    const now = new Date().toISOString();
    const reqId = `req-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const newRequest: MentorshipRequest = {
      id: reqId,
      learnerId,
      learnerName: learnerProfile?.fullName || learnerProfile?.displayName || 'Learner',
      learnerEmail,
      learnerAvatar: learnerProfile?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      learnerTargetExam: learnerProfile?.targetExam,
      mentorId: mentor.id,
      mentorName: mentor.name,
      mentorEmail,
      mentorAvatar: mentor.avatarUrl,
      subjectId: data.subjectId,
      targetTrack: data.targetTrack || learnerProfile?.targetExam || 'General STEM',
      goalDescription: data.goalDescription,
      initialMessage: data.initialMessage,
      preferredCadence: data.preferredCadence || 'weekly',
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.mentorshipRequests[reqId] = newRequest;
    saveDbToDisk();
    void persistMentorshipRequestToSql(newRequest);
    return { request: newRequest };
  }

  static getMentorshipRequestById(requestId: string): MentorshipRequest | null {
    return memoryDb.mentorshipRequests[requestId] || null;
  }

  static listMentorshipRequests(userId: string): {
    sent: MentorshipRequest[];
    received: MentorshipRequest[];
  } {
    const mentorProfile = this.getMentorByUserId(userId);
    const all = Object.values(memoryDb.mentorshipRequests);

    const sent = all.filter((r) => r.learnerId === userId);
    const received = mentorProfile ? all.filter((r) => r.mentorId === mentorProfile.id) : [];

    return {
      sent: sent.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      received: received.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    };
  }

  private static finalizeMentorshipRequestDecision(
    request: MentorshipRequest,
    mentor: MentorProfile | undefined,
    action: 'ACCEPT' | 'DECLINE',
    note?: string
  ): { request: MentorshipRequest; relationship: MentorshipRelationship | null; error?: string } {
    if (request.status !== 'PENDING') {
      const existingRel =
        request.status === 'ACCEPTED'
          ? Object.values(memoryDb.mentorshipRelationships).find(
              (r) => r.learnerId === request.learnerId && r.mentorId === request.mentorId
            ) || null
          : null;
      return {
        request,
        relationship: existingRel,
        error: `Request was already marked ${request.status}.`,
      };
    }

    const now = new Date().toISOString();
    request.mentorResponseNote = note;
    request.respondedAt = now;
    request.updatedAt = now;

    if (action === 'DECLINE') {
      request.status = 'DECLINED';
      saveDbToDisk();
      void persistMentorshipDecisionAtomicToSql({ request });
      return { request, relationship: null };
    }

    if (
      mentor &&
      typeof mentor.maxMentees === 'number' &&
      mentor.maxMentees > 0 &&
      mentor.activeMenteesCount >= mentor.maxMentees
    ) {
      return {
        request,
        relationship: null,
        error: 'Mentor capacity reached: cannot accept additional active mentees.',
      };
    }

    const existingActiveRel = Object.values(memoryDb.mentorshipRelationships).find(
      (r) => r.learnerId === request.learnerId && r.mentorId === request.mentorId && r.status === 'ACTIVE'
    );
    if (existingActiveRel) {
      request.status = 'ACCEPTED';
      saveDbToDisk();
      void persistMentorshipDecisionAtomicToSql({ request });
      return { request, relationship: existingActiveRel };
    }

    request.status = 'ACCEPTED';

    // Create permanent MentorshipRelationship
    const relId = `rel-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const learnerEmail =
      request.learnerEmail ||
      memoryDb.users[request.learnerId]?.email ||
      memoryDb.profiles[request.learnerId]?.email;

    const newRel: MentorshipRelationship = {
      id: relId,
      learnerId: request.learnerId,
      learnerName: request.learnerName,
      learnerAvatar: request.learnerAvatar,
      learnerEmail,
      mentorId: request.mentorId,
      mentorName: request.mentorName,
      mentorAvatar: request.mentorAvatar,
      mentorHeadline: mentor?.headline,
      status: 'ACTIVE',
      subjectId: request.subjectId,
      targetTrack: request.targetTrack,
      startDate: now,
      lastInteractionDate: now,
      agreedCadence: request.preferredCadence,
      privacySettings: {
        shareMasteryProgress: true,
        sharePracticeActivity: true,
        shareMistakesAndMisconceptions: true,
        shareActiveGoals: true,
        shareCreatorStudioNotebooks: false,
        shareCopilotSessions: false,
      },
      notesCount: 0,
      sessionsCount: 0,
      goalsCount: 1,
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.mentorshipRelationships[relId] = newRel;

    if (mentor) {
      mentor.activeMenteesCount += 1;
    }

    const initialGoal: MentorshipGoal = {
      id: `goal-${Date.now()}-init`,
      mentorshipId: relId,
      learnerId: request.learnerId,
      mentorId: request.mentorId,
      subjectId: request.subjectId,
      title: request.goalDescription.slice(0, 60),
      description: request.goalDescription,
      targetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      status: 'IN_PROGRESS',
      progressPercent: 0,
      establishedBy: 'learner',
      createdAt: now,
      updatedAt: now,
    };
    memoryDb.mentorshipGoals[initialGoal.id] = initialGoal;

    const welcomeMsg: MentorshipMessage = {
      id: `msg-${Date.now()}-welcome`,
      mentorshipId: relId,
      senderId: mentor?.userId || mentor?.id || 'mentor',
      senderRole: 'mentor',
      senderName: request.mentorName,
      senderAvatar: request.mentorAvatar,
      recipientId: request.learnerId,
      content:
        note ||
        `Hello ${request.learnerName}! I clicked Yes and accepted your mentorship request. Let's work together to master ${request.subjectId} and achieve your goal: "${request.goalDescription}". Feel free to schedule our first session.`,
      isRead: false,
      createdAt: now,
    };
    memoryDb.mentorshipMessages[relId] = [welcomeMsg];

    saveDbToDisk();
    void persistMentorshipDecisionAtomicToSql({
      request,
      relationship: newRel,
      mentor: mentor || null,
      initialGoal,
      welcomeMessage: welcomeMsg,
    });
    return { request, relationship: newRel };
  }

  static respondMentorshipRequest(
    userId: string,
    requestId: string,
    action: 'ACCEPT' | 'DECLINE',
    note?: string,
    options?: { allowAdminOverride?: boolean }
  ): { request: MentorshipRequest | null; relationship: MentorshipRelationship | null; error?: string; forbidden?: boolean } {
    const request = memoryDb.mentorshipRequests[requestId];
    if (!request) {
      return { request: null, relationship: null, error: 'Request not found' };
    }

    if (request.learnerId === userId) {
      return {
        request: null,
        relationship: null,
        error: 'Students cannot accept or decline their own mentorship request.',
        forbidden: true,
      };
    }

    const mentor = memoryDb.mentorProfiles[request.mentorId];
    const isTargetMentor = Boolean(mentor && mentor.userId === userId);
    if (!isTargetMentor && !options?.allowAdminOverride) {
      return {
        request: null,
        relationship: null,
        error: 'Unauthorized: only the requested mentor can accept or decline this request.',
        forbidden: true,
      };
    }

    return this.finalizeMentorshipRequestDecision(request, mentor, action, note);
  }

  static respondMentorshipRequestByEmailAction(
    requestId: string,
    mentorId: string,
    action: 'ACCEPT' | 'DECLINE',
    note?: string
  ): { request: MentorshipRequest | null; relationship: MentorshipRelationship | null; error?: string; alreadyProcessed?: boolean } {
    const request = memoryDb.mentorshipRequests[requestId];
    if (!request) {
      return { request: null, relationship: null, error: 'Mentorship request not found.' };
    }
    if (request.mentorId !== mentorId) {
      return { request: null, relationship: null, error: 'Action link does not match this mentor.' };
    }
    const mentor = memoryDb.mentorProfiles[request.mentorId];
    if (request.status !== 'PENDING') {
      const existingRel =
        request.status === 'ACCEPTED'
          ? Object.values(memoryDb.mentorshipRelationships).find(
              (r) => r.learnerId === request.learnerId && r.mentorId === request.mentorId
            ) || null
          : null;
      return { request, relationship: existingRel, alreadyProcessed: true };
    }
    return this.finalizeMentorshipRequestDecision(request, mentor, action, note);
  }

  static cancelMentorshipRequest(
    userId: string,
    requestId: string
  ): boolean {
    const request = memoryDb.mentorshipRequests[requestId];
    if (!request || request.learnerId !== userId || request.status !== 'PENDING') {
      return false;
    }
    request.status = 'CANCELLED';
    request.updatedAt = new Date().toISOString();
    saveDbToDisk();
    void persistMentorshipRequestToSql(request);
    return true;
  }

  // ==================== MENTORSHIP RELATIONSHIPS ====================

  static listMentorshipRelationships(userId: string): MentorshipRelationship[] {
    const mentorProfile = this.getMentorByUserId(userId);
    const mentorId = mentorProfile?.id;

    return Object.values(memoryDb.mentorshipRelationships)
      .filter((r) => r.learnerId === userId || (mentorId && r.mentorId === mentorId))
      .sort((a, b) => new Date(b.lastInteractionDate).getTime() - new Date(a.lastInteractionDate).getTime());
  }

  static getMentorshipRelationship(
    userId: string,
    relationshipId: string
  ): MentorshipRelationship | null {
    const rel = memoryDb.mentorshipRelationships[relationshipId];
    if (!rel) return null;

    if (!this.getMentorshipParticipantRole(userId, rel)) {
      return null;
    }
    return rel;
  }

  /**
   * Resolve a user's role in a relationship using server-owned identifiers.
   * `rel.mentorId` is a mentor-profile id, not the mentor's user id.
   */
  static getMentorshipParticipantRole(
    userId: string,
    relationship: MentorshipRelationship
  ): 'learner' | 'mentor' | null {
    if (relationship.learnerId === userId) return 'learner';
    const mentorProfile = this.getMentorByUserId(userId);
    if (mentorProfile && relationship.mentorId === mentorProfile.id) return 'mentor';
    return null;
  }

  static updateMentorshipStatus(
    userId: string,
    relationshipId: string,
    status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'SUSPENDED'
  ): MentorshipRelationship | null {
    const rel = this.getMentorshipRelationship(userId, relationshipId);
    if (!rel) return null;

    const prevStatus = rel.status;
    rel.status = status;
    rel.updatedAt = new Date().toISOString();

    const mentor = memoryDb.mentorProfiles[rel.mentorId];
    if (mentor && prevStatus !== status) {
      if (prevStatus === 'ACTIVE' && status !== 'ACTIVE') {
        mentor.activeMenteesCount = Math.max(0, (mentor.activeMenteesCount || 0) - 1);
        void persistMentorProfileToSql(mentor);
      } else if (prevStatus !== 'ACTIVE' && status === 'ACTIVE') {
        mentor.activeMenteesCount = (mentor.activeMenteesCount || 0) + 1;
        void persistMentorProfileToSql(mentor);
      }
    }

    saveDbToDisk();
    void persistMentorshipRelationshipToSql(rel);
    return rel;
  }

  static updateMentorshipPrivacy(
    userId: string,
    relationshipId: string,
    settings: Partial<MentorshipPrivacySettings>
  ): MentorshipPrivacySettings | null {
    const rel = memoryDb.mentorshipRelationships[relationshipId];
    if (!rel || rel.learnerId !== userId) {
      return null;
    }

    const safePrivacy: Partial<MentorshipPrivacySettings> = {};
    if (typeof settings.shareMasteryProgress === 'boolean') safePrivacy.shareMasteryProgress = settings.shareMasteryProgress;
    if (typeof settings.sharePracticeActivity === 'boolean') safePrivacy.sharePracticeActivity = settings.sharePracticeActivity;
    if (typeof settings.shareMistakesAndMisconceptions === 'boolean') safePrivacy.shareMistakesAndMisconceptions = settings.shareMistakesAndMisconceptions;
    if (typeof settings.shareActiveGoals === 'boolean') safePrivacy.shareActiveGoals = settings.shareActiveGoals;
    if (typeof settings.shareCreatorStudioNotebooks === 'boolean') safePrivacy.shareCreatorStudioNotebooks = settings.shareCreatorStudioNotebooks;
    if (typeof settings.shareCopilotSessions === 'boolean') safePrivacy.shareCopilotSessions = settings.shareCopilotSessions;
    rel.privacySettings = {
      ...rel.privacySettings,
      ...safePrivacy,
    };
    rel.updatedAt = new Date().toISOString();
    saveDbToDisk();
    void persistMentorshipRelationshipToSql(rel);
    return rel.privacySettings;
  }

  static getAuthorizedLearnerInsights(
    userId: string,
    relationshipId: string
  ): AuthorizedLearnerInsights | null {
    const rel = this.getMentorshipRelationship(userId, relationshipId);
    if (!rel) return null;

    const learnerId = rel.learnerId;
    const profile = memoryDb.profiles[learnerId];
    const gamification = memoryDb.gamification[learnerId];
    const masteries = (memoryDb as any).masteries || [];
    const mistakes = memoryDb.mistakes.filter((m) => m.userId === learnerId);
    const attempts = memoryDb.questionAttempts.filter((a) => a.userId === learnerId);

    const privacy = rel.privacySettings;
    const isLearner = rel.learnerId === userId;

    // The learner may always view their own insights; every mentor-facing
    // field must be gated by the learner's privacy switches.
    const insights: AuthorizedLearnerInsights = {
      learnerId,
      learnerName: rel.learnerName,
      learnerAvatar: rel.learnerAvatar,
      targetExam: isLearner || privacy.shareMasteryProgress ? (profile?.targetExam || 'STEM Mastery') : '',
      targetScore: isLearner || privacy.shareMasteryProgress ? (profile?.targetScore || 'Top 1%') : '',
      studyTimeThisWeek: isLearner || privacy.sharePracticeActivity ? (profile?.studyTimeMinutesThisWeek || 0) : 0,
      currentStreak: isLearner || privacy.sharePracticeActivity ? (gamification?.currentStreak ?? 0) : 0,
      privacy,
    };

    // Include Mastery Progress if authorized
    if (isLearner || privacy.shareMasteryProgress) {
      const correctCount = attempts.filter((a) => a.isCorrect).length;
      const totalCount = attempts.length;
      const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
      insights.masteryHighlights = {
        strongConcepts: [],
        weakConcepts: [],
        averageRetention: accuracy,
      };
    }

    // Include Practice Activity if authorized
    if (isLearner || privacy.sharePracticeActivity) {
      const correctCount = attempts.filter((a) => a.isCorrect).length;
      const totalCount = attempts.length;
      insights.practiceActivity = {
        totalAttempted: totalCount,
        accuracyPercentage: totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0,
        dailyStreak: gamification?.currentStreak || 0,
        recentAccuracyTrend: [],
      };
    }

    // Include Mistake Diagnostics if authorized
    if (isLearner || privacy.shareMistakesAndMisconceptions) {
      insights.mistakeDiagnostics = mistakes.slice(0, 10).map((m: any) => ({
        id: m.id,
        topicId: m.topicId,
        subjectId: m.subjectId,
        questionText: m.questionText,
        userAnswer: String(m.userAnswer ?? ''),
        correctAnswer: String(m.correctAnswer ?? ''),
        explanation: m.explanation || '',
        resolved: !!m.resolved,
        date: m.createdAt || m.timestamp || new Date().toISOString(),
      }));
    }

    // Include Active Goals if authorized
    if (isLearner || privacy.shareActiveGoals) {
      insights.activeGoals = Object.values(memoryDb.mentorshipGoals).filter((g) => g.mentorshipId === relationshipId);
    }

    return insights;
  }

  // ==================== MENTORSHIP MESSAGES ====================

  static listMentorshipMessages(
    userId: string,
    relationshipId: string
  ): MentorshipMessage[] {
    const rel = this.getMentorshipRelationship(userId, relationshipId);
    if (!rel) return [];

    return memoryDb.mentorshipMessages[relationshipId] || [];
  }

  static addMentorshipMessage(
    userId: string,
    relationshipId: string,
    data: {
      content: string;
      attachedResource?: any;
    }
  ): MentorshipMessage | null {
    const rel = this.getMentorshipRelationship(userId, relationshipId);
    if (!rel) return null;

    const isLearner = rel.learnerId === userId;
    const callerMentorProfile = isLearner ? null : this.getMentorByUserId(userId);
    const relMentorProfile = memoryDb.mentorProfiles[rel.mentorId];

    const senderRole: 'learner' | 'mentor' = isLearner ? 'learner' : 'mentor';
    const senderName = isLearner ? rel.learnerName : (callerMentorProfile?.name || rel.mentorName);
    const senderAvatar = isLearner ? rel.learnerAvatar : (callerMentorProfile?.avatarUrl || rel.mentorAvatar);
    const recipientId = isLearner ? (relMentorProfile?.userId || rel.mentorId) : rel.learnerId;

    const now = new Date().toISOString();
    const msgId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const newMsg: MentorshipMessage = {
      id: msgId,
      mentorshipId: relationshipId,
      senderId: userId,
      senderRole,
      senderName,
      senderAvatar,
      recipientId,
      content: data.content,
      attachedResource: data.attachedResource,
      isRead: false,
      createdAt: now,
    };

    if (!memoryDb.mentorshipMessages[relationshipId]) {
      memoryDb.mentorshipMessages[relationshipId] = [];
    }
    memoryDb.mentorshipMessages[relationshipId].push(newMsg);

    rel.lastInteractionDate = now;
    rel.notesCount += 1;
    rel.updatedAt = now;
    saveDbToDisk();
    void persistMentorshipItemToSql('message', newMsg.id, relationshipId, newMsg);
    void persistMentorshipRelationshipToSql(rel);

    return newMsg;
  }

  static markMentorshipMessagesAsRead(userId: string, relationshipId: string): boolean {
    // Only a participant may mutate this relationship's read state. Without
    // this check any authenticated caller could mark another pair's messages
    // as read by supplying a guessed/known relationship id.
    const rel = this.getMentorshipRelationship(userId, relationshipId);
    if (!rel) return false;

    const messages = memoryDb.mentorshipMessages[relationshipId];
    if (!messages) return false;

    let updated = false;
    const now = new Date().toISOString();
    for (const msg of messages) {
      if (msg.senderId !== userId && !msg.isRead) {
        msg.isRead = true;
        msg.readAt = now;
        updated = true;
      }
    }
    if (updated) saveDbToDisk();
    return updated;
  }

  // ==================== MENTORSHIP GOALS & TASKS ====================

  static listMentorshipGoals(userId: string, relationshipId: string): MentorshipGoal[] {
    const rel = this.getMentorshipRelationship(userId, relationshipId);
    if (!rel) return [];

    return Object.values(memoryDb.mentorshipGoals)
      .filter((g) => g.mentorshipId === relationshipId)
      .sort((a, b) => new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime());
  }

  static createMentorshipGoal(
    userId: string,
    data: {
      mentorshipId: string;
      title: string;
      description: string;
      targetDate: string;
      subjectId?: any;
      linkedTopicId?: string;
      linkedConceptId?: string;
    }
  ): MentorshipGoal | null {
    const rel = this.getMentorshipRelationship(userId, data.mentorshipId);
    if (!rel) return null;

    const now = new Date().toISOString();
    const id = `goal-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const isLearner = rel.learnerId === userId;

    const goal: MentorshipGoal = {
      id,
      mentorshipId: data.mentorshipId,
      learnerId: rel.learnerId,
      mentorId: rel.mentorId,
      subjectId: data.subjectId || rel.subjectId,
      title: data.title,
      description: data.description,
      targetDate: data.targetDate,
      linkedTopicId: data.linkedTopicId,
      linkedConceptId: data.linkedConceptId,
      status: 'NOT_STARTED',
      progressPercent: 0,
      establishedBy: isLearner ? 'learner' : 'mentor',
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.mentorshipGoals[id] = goal;
    rel.goalsCount += 1;
    rel.updatedAt = now;
    saveDbToDisk();
    void persistMentorshipItemToSql('goal', goal.id, goal.mentorshipId, goal);
    void persistMentorshipRelationshipToSql(rel);
    return goal;
  }

  static updateMentorshipGoal(
    userId: string,
    goalId: string,
    updates: Partial<MentorshipGoal>
  ): MentorshipGoal | null {
    const goal = memoryDb.mentorshipGoals[goalId];
    if (!goal) return null;

    const rel = this.getMentorshipRelationship(userId, goal.mentorshipId);
    if (!rel) return null;

    if (updates.title) goal.title = updates.title;
    if (updates.description) goal.description = updates.description;
    if (updates.targetDate) goal.targetDate = updates.targetDate;
    if (updates.status) goal.status = updates.status;
    if (updates.progressPercent !== undefined) {
      goal.progressPercent = Math.min(100, Math.max(0, updates.progressPercent));
      if (goal.progressPercent === 100 && goal.status !== 'COMPLETED') {
        goal.status = 'COMPLETED';
      }
    }
    goal.updatedAt = new Date().toISOString();
    saveDbToDisk();
    void persistMentorshipItemToSql('goal', goal.id, goal.mentorshipId, goal);
    return goal;
  }

  static listMentorshipTasks(userId: string, relationshipId: string): MentorshipTask[] {
    const rel = this.getMentorshipRelationship(userId, relationshipId);
    if (!rel) return [];

    return Object.values(memoryDb.mentorshipTasks)
      .filter((t) => t.mentorshipId === relationshipId)
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }

  static createMentorshipTask(
    userId: string,
    data: {
      mentorshipId: string;
      title: string;
      description: string;
      dueDate: string;
      subjectId?: any;
      linkedTopicId?: string;
      linkedResource?: any;
    }
  ): MentorshipTask | null {
    const rel = this.getMentorshipRelationship(userId, data.mentorshipId);
    if (!rel) return null;

    const now = new Date().toISOString();
    const id = `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const task: MentorshipTask = {
      id,
      mentorshipId: data.mentorshipId,
      learnerId: rel.learnerId,
      mentorId: rel.mentorId,
      title: data.title,
      description: data.description,
      dueDate: data.dueDate,
      status: 'TODO',
      subjectId: data.subjectId || rel.subjectId,
      linkedTopicId: data.linkedTopicId,
      linkedResource: data.linkedResource,
      createdAt: now,
    };

    memoryDb.mentorshipTasks[id] = task;

    // Automatically mirror mentor-assigned tasks into the learner's Study Planner
    this.createTask(rel.learnerId, {
      title: `Mentor Action: ${task.title}`,
      description: task.description || `Assigned in mentorship with ${rel.mentorName}`,
      taskType: 'MENTORSHIP_TASK',
      subjectId: task.subjectId || rel.subjectId || 'math',
      mentorshipTaskId: task.id,
      scheduledDate: /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
        ? task.dueDate
        : new Date().toISOString().split('T')[0],
      priority: 'HIGH',
    });

    saveDbToDisk();
    void persistMentorshipItemToSql('task', task.id, task.mentorshipId, task);
    return task;
  }

  static updateMentorshipTask(
    userId: string,
    taskId: string,
    updates: Partial<MentorshipTask>
  ): MentorshipTask | null {
    const task = memoryDb.mentorshipTasks[taskId];
    if (!task) return null;

    const rel = this.getMentorshipRelationship(userId, task.mentorshipId);
    if (!rel) return null;

    if (updates.status) {
      task.status = updates.status;
      if (updates.status === 'COMPLETED') {
        task.completedAt = new Date().toISOString();
      } else {
        task.completedAt = undefined;
      }
      // Keep linked Study Planner task in sync
      const linkedPlannerTask = Object.values(memoryDb.studyTasks).find(
        (pt) => pt.userId === task.learnerId && pt.mentorshipTaskId === task.id
      );
      if (linkedPlannerTask) {
        this.updateTask(task.learnerId, linkedPlannerTask.id, {
          status: updates.status === 'COMPLETED' ? 'COMPLETED' : 'NOT_STARTED',
        });
      }
    }
    if (updates.title) task.title = updates.title;
    if (updates.description) task.description = updates.description;
    if (updates.dueDate) task.dueDate = updates.dueDate;

    saveDbToDisk();
    void persistMentorshipItemToSql('task', task.id, task.mentorshipId, task);
    return task;
  }

  // ==================== MENTORSHIP SESSIONS ====================

  static listMentorshipSessions(userId: string, relationshipId?: string): MentorshipSession[] {
    const sanitizeFor = (rel: MentorshipRelationship, session: MentorshipSession) => {
      const role = this.getMentorshipParticipantRole(userId, rel);
      return role ? this.sanitizeMentorshipSessionForViewer(session, role) : null;
    };

    if (relationshipId) {
      const rel = this.getMentorshipRelationship(userId, relationshipId);
      if (!rel) return [];
      return Object.values(memoryDb.mentorshipSessions)
        .filter((s) => s.mentorshipId === relationshipId)
        .sort((a, b) => new Date(`${b.scheduledDate}T${b.startTime}`).getTime() - new Date(`${a.scheduledDate}T${a.startTime}`).getTime())
        .map((session) => sanitizeFor(rel, session))
        .filter((session): session is MentorshipSession => session !== null);
    }

    const relationships = this.listMentorshipRelationships(userId);
    const relById = new Map(relationships.map((rel) => [rel.id, rel]));
    const relIds = new Set(relById.keys());

    return Object.values(memoryDb.mentorshipSessions)
      .filter((s) => relIds.has(s.mentorshipId))
      .sort((a, b) => new Date(`${b.scheduledDate}T${b.startTime}`).getTime() - new Date(`${a.scheduledDate}T${a.startTime}`).getTime())
      .map((session) => {
        const rel = relById.get(session.mentorshipId);
        return rel ? sanitizeFor(rel, session) : null;
      })
      .filter((session): session is MentorshipSession => session !== null);
  }

  static hasOverlappingMentorshipSession(params: {
    mentorId: string;
    learnerId: string;
    scheduledDate: string;
    startTime: string;
    durationMinutes: number;
    excludeSessionId?: string;
  }): boolean {
    const [sh, sm] = params.startTime.split(':').map(Number);
    if (!Number.isFinite(sh) || !Number.isFinite(sm)) return false;
    const reqStart = sh * 60 + sm;
    const reqEnd = reqStart + (params.durationMinutes || 45);

    return Object.values(memoryDb.mentorshipSessions).some((existing) => {
      if (params.excludeSessionId && existing.id === params.excludeSessionId) return false;
      if (existing.status !== 'SCHEDULED') return false;
      if (existing.scheduledDate !== params.scheduledDate) return false;
      if (existing.mentorId !== params.mentorId && existing.learnerId !== params.learnerId) {
        return false;
      }
      const [eh, em] = existing.startTime.split(':').map(Number);
      if (!Number.isFinite(eh) || !Number.isFinite(em)) return false;
      const exStart = eh * 60 + em;
      const exEnd = exStart + (existing.durationMinutes || 45);
      return reqStart < exEnd && reqEnd > exStart;
    });
  }

  static createMentorshipSession(
    userId: string,
    data: {
      mentorshipId: string;
      title: string;
      scheduledDate: string;
      startTime: string;
      durationMinutes?: number;
      topicsCovered?: string[];
      sharedNotes?: string;
      privateMentorNotes?: string;
    }
  ): MentorshipSession | null {
    const rel = this.getMentorshipRelationship(userId, data.mentorshipId);
    if (!rel) return null;

    const duration = data.durationMinutes || 45;
    if (
      this.hasOverlappingMentorshipSession({
        mentorId: rel.mentorId,
        learnerId: rel.learnerId,
        scheduledDate: data.scheduledDate,
        startTime: data.startTime,
        durationMinutes: duration,
      })
    ) {
      const conflictErr = new Error(
        'Scheduling conflict: mentor or scholar already has an overlapping mentorship session at that time.'
      );
      (conflictErr as any).statusCode = 409;
      (conflictErr as any).code = 'SESSION_CONFLICT';
      throw conflictErr;
    }

    const now = new Date().toISOString();
    const id = `sess-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const meetingId = `learnco-room-${data.mentorshipId.slice(-6)}-${Date.now().toString(36)}`;

    const session: MentorshipSession = {
      id,
      mentorshipId: data.mentorshipId,
      learnerId: rel.learnerId,
      mentorId: rel.mentorId,
      title: data.title,
      scheduledDate: data.scheduledDate,
      startTime: data.startTime,
      durationMinutes: duration,
      status: 'SCHEDULED',
      topicsCovered: data.topicsCovered || ['STEM Mastery Session'],
      inPlatformMeetingId: meetingId,
      sharedNotes: data.sharedNotes || `### Session Agenda\n- Discussion of key conceptual gaps\n- Practice review and action plan`,
      privateMentorNotes:
        this.getMentorshipParticipantRole(userId, rel) === 'mentor'
          ? data.privateMentorNotes || ''
          : '',
      actionItemsCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.mentorshipSessions[id] = session;
    rel.sessionsCount += 1;
    rel.lastInteractionDate = now;
    rel.updatedAt = now;
    saveDbToDisk();
    void persistMentorshipItemToSql('session', session.id, session.mentorshipId, session);
    void persistMentorshipRelationshipToSql(rel);
    return session;
  }

  static updateMentorshipSession(
    userId: string,
    sessionId: string,
    updates: Partial<MentorshipSession>
  ): MentorshipSession | null {
    const session = memoryDb.mentorshipSessions[sessionId];
    if (!session) return null;

    const rel = this.getMentorshipRelationship(userId, session.mentorshipId);
    if (!rel) return null;

    const isMentor = this.getMentorshipParticipantRole(userId, rel) === 'mentor';
    const prevStatus = session.status;

    const nextDate = updates.scheduledDate || session.scheduledDate;
    const nextStart = updates.startTime || session.startTime;
    const nextDuration = updates.durationMinutes || session.durationMinutes || 45;
    const nextStatus = updates.status || session.status;

    if (
      nextStatus === 'SCHEDULED' &&
      (updates.scheduledDate !== undefined || updates.startTime !== undefined || updates.durationMinutes !== undefined || updates.status === 'SCHEDULED')
    ) {
      if (
        this.hasOverlappingMentorshipSession({
          mentorId: rel.mentorId,
          learnerId: rel.learnerId,
          scheduledDate: nextDate,
          startTime: nextStart,
          durationMinutes: nextDuration,
          excludeSessionId: session.id,
        })
      ) {
        const conflictErr = new Error(
          'Scheduling conflict: mentor or scholar already has an overlapping mentorship session at that time.'
        );
        (conflictErr as any).statusCode = 409;
        (conflictErr as any).code = 'SESSION_CONFLICT';
        throw conflictErr;
      }
    }

    if (updates.title) session.title = updates.title;
    if (updates.scheduledDate) session.scheduledDate = updates.scheduledDate;
    if (updates.startTime) session.startTime = updates.startTime;
    if (updates.durationMinutes) session.durationMinutes = updates.durationMinutes;
    if (updates.status) session.status = updates.status;
    if (updates.topicsCovered) session.topicsCovered = updates.topicsCovered;
    if (updates.sharedNotes !== undefined) session.sharedNotes = updates.sharedNotes;
    // Only the assigned mentor can update private notes.
    if (updates.privateMentorNotes !== undefined && isMentor) {
      session.privateMentorNotes = updates.privateMentorNotes;
    }

    const now = new Date().toISOString();
    session.updatedAt = now;

    if (prevStatus !== 'COMPLETED' && session.status === 'COMPLETED') {
      rel.lastInteractionDate = now;
      rel.updatedAt = now;
      void persistMentorshipRelationshipToSql(rel);
      const mentor = memoryDb.mentorProfiles[rel.mentorId];
      if (mentor) {
        mentor.sessionsCompleted = (mentor.sessionsCompleted || 0) + 1;
        void persistMentorProfileToSql(mentor);
      }
    }

    saveDbToDisk();
    void persistMentorshipItemToSql('session', session.id, session.mentorshipId, session);
    return this.sanitizeMentorshipSessionForViewer(session, isMentor ? 'mentor' : 'learner');
  }

  /**
   * Private mentor notes must never be serialized to the learner.
   */
  static sanitizeMentorshipSessionForViewer(
    session: MentorshipSession,
    viewerRole: 'learner' | 'mentor'
  ): MentorshipSession {
    if (viewerRole === 'mentor') return session;
    return { ...session, privateMentorNotes: '' };
  }

  // ==================== FEEDBACK & REPORTING ====================

  static addMentorshipFeedback(
    userId: string,
    data: {
      mentorshipId: string;
      sessionId?: string;
      receiverId: string;
      overallRating: number;
      pedagogicalClarityRating?: number;
      responsivenessRating?: number;
      domainMasteryRating?: number;
      feedbackText: string;
      isAnonymous?: boolean;
      isPublicOnProfile?: boolean;
    }
  ): MentorshipFeedback | null {
    const rel = this.getMentorshipRelationship(userId, data.mentorshipId);
    if (!rel) return null;

    const userProfile = memoryDb.profiles[userId];
    const now = new Date().toISOString();
    const isLearner = rel.learnerId === userId;
    const expectedReceiverId = isLearner ? rel.mentorId : rel.learnerId;
    const mentorProfile = this.getMentorByUserId(userId);
    const isAssignedMentor = Boolean(mentorProfile && rel.mentorId === mentorProfile.id);
    if (!isLearner && !isAssignedMentor) return null;

    // Validate receiver matches the opposite participant in the mentorship
    const validReceiverIds = isLearner
      ? new Set<string>(
          [rel.mentorId, memoryDb.mentorProfiles[rel.mentorId]?.userId].filter(
            (value): value is string => typeof value === 'string' && value.length > 0
          )
        )
      : new Set<string>([rel.learnerId]);
    if (!validReceiverIds.has(String(data.receiverId))) return null;

    // Validate sessionId belongs to this mentorship when provided, and prevent duplicate feedback per session+giver
    if (data.sessionId) {
      const targetSession = memoryDb.mentorshipSessions[data.sessionId];
      if (!targetSession || targetSession.mentorshipId !== rel.id) {
        return null;
      }
      const duplicate = memoryDb.mentorshipFeedback.find(
        (existing) => existing.sessionId === data.sessionId && existing.giverId === userId
      );
      if (duplicate) {
        const dupErr = new Error('Feedback has already been submitted for this session.');
        (dupErr as any).statusCode = 409;
        (dupErr as any).code = 'DUPLICATE_FEEDBACK';
        throw dupErr;
      }
    }

    const fb: MentorshipFeedback = {
      id: `fb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      mentorshipId: data.mentorshipId,
      sessionId: data.sessionId,
      giverId: userId,
      giverName: data.isAnonymous ? 'Anonymous Scholar' : (userProfile?.fullName || 'Scholar'),
      giverRole: isLearner ? 'learner' : 'mentor',
      receiverId: expectedReceiverId,
      overallRating: Math.min(5, Math.max(1, data.overallRating)),
      pedagogicalClarityRating: Math.min(5, Math.max(1, data.pedagogicalClarityRating || data.overallRating)),
      responsivenessRating: Math.min(5, Math.max(1, data.responsivenessRating || data.overallRating)),
      domainMasteryRating: Math.min(5, Math.max(1, data.domainMasteryRating || data.overallRating)),
      feedbackText: data.feedbackText,
      isAnonymous: !!data.isAnonymous,
      isPublicOnProfile: data.isPublicOnProfile !== undefined ? data.isPublicOnProfile : true,
      createdAt: now,
    };

    memoryDb.mentorshipFeedback.push(fb);

    // Update mentor rating aggregates ONLY when the feedback targets the mentor (given by learner)
    if (isLearner) {
      const mentor = memoryDb.mentorProfiles[rel.mentorId];
      if (mentor) {
        const allRatings = memoryDb.mentorshipFeedback.filter((f) => {
          if (f.giverRole && f.giverRole !== 'learner') return false;
          const receiver = memoryDb.mentorProfiles[f.receiverId]?.userId || f.receiverId;
          return f.receiverId === mentor.id || receiver === mentor.userId;
        });
        const avg = allRatings.reduce((sum, f) => sum + f.overallRating, 0) / Math.max(1, allRatings.length);
        mentor.rating = Math.round(avg * 100) / 100;
        mentor.reviewCount = allRatings.length;
        void persistMentorProfileToSql(mentor);
      }
    }

    saveDbToDisk();
    void persistMentorshipItemToSql('feedback', fb.id, fb.mentorshipId, fb);
    return fb;
  }

  static addMentorshipReport(
    reporterId: string,
    data: {
      reportedUserId: string;
      mentorshipId?: string;
      reason: any;
      details: string;
    }
  ): MentorshipReport {
    const report: MentorshipReport = {
      id: `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      reporterId,
      reportedUserId: data.reportedUserId,
      mentorshipId: data.mentorshipId,
      reason: data.reason,
      details: data.details,
      status: 'PENDING_REVIEW',
      createdAt: new Date().toISOString(),
    };

    memoryDb.mentorshipReports.push(report);
    saveDbToDisk();
    void persistMentorshipItemToSql('report', report.id, report.mentorshipId, report);
    return report;
  }

  static getMentorDashboard(userId: string): {
    mentorProfile: MentorProfile | null;
    activeMentees: Array<{
      relationship: MentorshipRelationship;
      insights: AuthorizedLearnerInsights | null;
      recentMessage?: MentorshipMessage;
    }>;
    pendingRequests: MentorshipRequest[];
    upcomingSessions: MentorshipSession[];
  } {
    const mentorProfile = this.getMentorByUserId(userId);
    const mentorId = mentorProfile?.id || '';

    const requests = mentorId
      ? Object.values(memoryDb.mentorshipRequests).filter(
          (r) => r.mentorId === mentorId && r.status === 'PENDING'
        )
      : [];

    const relationships = mentorId
      ? Object.values(memoryDb.mentorshipRelationships).filter((r) => r.mentorId === mentorId)
      : [];

    const activeMentees = relationships.map((rel) => {
      const msgs = memoryDb.mentorshipMessages[rel.id] || [];
      const recentMessage = msgs[msgs.length - 1];
      const insights = this.getAuthorizedLearnerInsights(userId, rel.id);
      return {
        relationship: rel,
        insights,
        recentMessage,
      };
    });

    const sessions = mentorId
      ? Object.values(memoryDb.mentorshipSessions)
          .filter((s) => s.mentorId === mentorId && s.status === 'SCHEDULED')
          .sort((a, b) => new Date(`${a.scheduledDate}T${a.startTime}`).getTime() - new Date(`${b.scheduledDate}T${b.startTime}`).getTime())
      : [];

    return {
      mentorProfile,
      activeMentees,
      pendingRequests: requests,
      upcomingSessions: sessions,
    };
  }

  // =========================================================================
  // VOLUME 8: STUDY PLANNER ENGINE & REPOSITORY METHODS
  // =========================================================================

  /**
   * Get schedule settings for a user
   */
  static getScheduleSettings(userId: string): StudyScheduleSettings {
    if (!memoryDb.studyScheduleSettings[userId]) {
      memoryDb.studyScheduleSettings[userId] = {
        userId,
        availableDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
        dailyAvailableMinutes: 120,
        preferredStartTime: '17:30',
        preferredEndTime: '20:00',
        preferredSessionLength: 45,
        breakDurationMinutes: 10,
        unavailablePeriods: [],
        autoRescheduleMissed: true,
        reminderNotifications: true,
        reminderMinutesBefore: 15,
        targetExamTrack: 'Advanced STEM Mastery',
      };
    }
    return { ...memoryDb.studyScheduleSettings[userId] };
  }

  /**
   * Update schedule settings
   */
  static updateScheduleSettings(
    userId: string,
    updates: Partial<StudyScheduleSettings>
  ): StudyScheduleSettings {
    const current = this.getScheduleSettings(userId);
    const updated: StudyScheduleSettings = {
      ...current,
      ...updates,
      userId,
    };
    memoryDb.studyScheduleSettings[userId] = updated;
    saveDbToDisk();
    void persistDomainRecordToSql('study_settings', userId, userId, updated as unknown as Record<string, any>);
    return { ...updated };
  }

  /**
   * List goals for a user
   */
  static listGoals(userId: string): StudyGoal[] {
    return Object.values(memoryDb.studyGoals)
      .filter((g) => g.userId === userId)
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
  }

  /**
   * Get single goal
   */
  static getGoal(userId: string, goalId: string): StudyGoal | null {
    const goal = memoryDb.studyGoals[goalId];
    if (!goal || goal.userId !== userId) return null;
    return { ...goal };
  }

  /**
   * Create a new goal
   */
  static createGoal(userId: string, goalData: Partial<StudyGoal>): StudyGoal {
    const id = `goal-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const newGoal: StudyGoal = {
      id,
      userId,
      title: goalData.title || 'Untitled STEM Goal',
      description: goalData.description || '',
      targetExam: goalData.targetExam,
      targetScore: goalData.targetScore,
      startDate: goalData.startDate || new Date().toISOString().split('T')[0],
      deadline: goalData.deadline || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      subjects: goalData.subjects && goalData.subjects.length > 0 ? goalData.subjects : ['math'],
      topics: goalData.topics || [],
      progressPercent: 0,
      status: goalData.status || 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.studyGoals[id] = newGoal;
    saveDbToDisk();
    void persistDomainRecordToSql('study_goal', id, userId, newGoal as unknown as Record<string, any>);
    return { ...newGoal };
  }

  /**
   * Update goal
   */
  static updateGoal(userId: string, goalId: string, updates: Partial<StudyGoal>): StudyGoal | null {
    const goal = memoryDb.studyGoals[goalId];
    if (!goal || goal.userId !== userId) return null;

    // Ownership and identity are server-owned; clients may only edit content.
    const { id: _id, userId: _userId, createdAt: _createdAt, ...safeUpdates } = updates;
    const updated: StudyGoal = {
      ...goal,
      ...safeUpdates,
      id: goal.id,
      userId: goal.userId,
      createdAt: goal.createdAt,
      updatedAt: new Date().toISOString(),
    };

    memoryDb.studyGoals[goalId] = updated;
    saveDbToDisk();
    void persistDomainRecordToSql('study_goal', goalId, userId, updated as unknown as Record<string, any>);
    return { ...updated };
  }

  /**
   * Delete or archive goal
   */
  static deleteGoal(userId: string, goalId: string): boolean {
    const goal = memoryDb.studyGoals[goalId];
    if (!goal || goal.userId !== userId) return false;

    delete memoryDb.studyGoals[goalId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('study_goal', goalId);
    return true;
  }

  /**
   * List tasks for a user with optional filters
   */
  static listTasks(
    userId: string,
    filters?: {
      date?: string;
      startDate?: string;
      endDate?: string;
      subjectId?: string;
      status?: string;
      goalId?: string;
      planId?: string;
    }
  ): StudyTask[] {
    let tasks = Object.values(memoryDb.studyTasks).filter(
      (t) => t.userId === userId
    );

    if (filters) {
      if (filters.date) {
        tasks = tasks.filter((t) => t.scheduledDate === filters.date);
      }
      if (filters.startDate && filters.endDate) {
        tasks = tasks.filter(
          (t) => t.scheduledDate >= filters.startDate! && t.scheduledDate <= filters.endDate!
        );
      }
      if (filters.subjectId) {
        tasks = tasks.filter((t) => t.subjectId === filters.subjectId);
      }
      if (filters.status) {
        tasks = tasks.filter((t) => t.status === filters.status);
      }
      if (filters.goalId) {
        tasks = tasks.filter((t) => t.goalId === filters.goalId);
      }
      if (filters.planId) {
        tasks = tasks.filter((t) => t.planId === filters.planId);
      }
    }

    return tasks.sort((a, b) => {
      if (a.scheduledDate !== b.scheduledDate) {
        return a.scheduledDate.localeCompare(b.scheduledDate);
      }
      if (a.scheduledStartTime && b.scheduledStartTime) {
        return a.scheduledStartTime.localeCompare(b.scheduledStartTime);
      }
      return a.orderIndex - b.orderIndex;
    });
  }

  /**
   * Get single task
   */
  static getTask(userId: string, taskId: string): StudyTask | null {
    const task = memoryDb.studyTasks[taskId];
    if (!task || task.userId !== userId) return null;
    return { ...task };
  }

  /**
   * Create a study task
   */
  static createTask(userId: string, taskData: Partial<StudyTask>): StudyTask {
    const id = `task-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    // Never attach a task to another user's plan or goal.
    const requestedPlan = taskData.planId ? memoryDb.studyPlans[taskData.planId] : null;
    let safePlanId = requestedPlan && requestedPlan.userId === userId ? requestedPlan.id : undefined;
    if (!safePlanId) {
      const userActivePlan = Object.values(memoryDb.studyPlans).find(
        (p) => p.userId === userId && p.status === 'ACTIVE'
      );
      safePlanId = userActivePlan?.id;
    }
    const requestedGoal = taskData.goalId ? memoryDb.studyGoals[taskData.goalId] : null;
    let safeGoalId = requestedGoal && requestedGoal.userId === userId ? requestedGoal.id : undefined;
    if (!taskData.goalId && !safeGoalId) {
      const activePlanObj = safePlanId ? memoryDb.studyPlans[safePlanId] : undefined;
      if (activePlanObj?.goalIds && activePlanObj.goalIds.length === 1) {
        const planGoal = memoryDb.studyGoals[activePlanObj.goalIds[0]];
        if (planGoal && planGoal.userId === userId && planGoal.status === 'ACTIVE') {
          safeGoalId = planGoal.id;
        }
      } else {
        const userActiveGoals = Object.values(memoryDb.studyGoals).filter(
          (g) => g.userId === userId && g.status === 'ACTIVE'
        );
        if (userActiveGoals.length === 1) {
          safeGoalId = userActiveGoals[0].id;
        }
      }
    }
    const newTask: StudyTask = {
      id,
      planId: safePlanId || `plan-default-${userId}`,
      userId,
      goalId: safeGoalId,
      title: taskData.title || 'Study Session',
      description: taskData.description || '',
      taskType: taskData.taskType || 'LEARN_CONCEPT',
      subjectId: taskData.subjectId || 'math',
      chapterId: taskData.chapterId,
      topicId: taskData.topicId,
      conceptId: taskData.conceptId,
      conceptTitle: taskData.conceptTitle,
      creatorResourceId: taskData.creatorResourceId,
      creatorResourceTitle: taskData.creatorResourceTitle,
      mentorshipTaskId: taskData.mentorshipTaskId,
      scheduledDate: taskData.scheduledDate || new Date().toISOString().split('T')[0],
      scheduledStartTime: taskData.scheduledStartTime || '17:30',
      scheduledEndTime:
        taskData.scheduledEndTime ||
        (() => {
          const [sh, sm] = (taskData.scheduledStartTime || '17:30').split(':').map(Number);
          const endM = Math.min(23 * 60 + 59, sh * 60 + sm + (taskData.estimatedDurationMinutes || 45));
          return `${String(Math.floor(endM / 60)).padStart(2, '0')}:${String(endM % 60).padStart(2, '0')}`;
        })(),
      estimatedDurationMinutes: taskData.estimatedDurationMinutes || 45,
      actualDurationMinutes: taskData.actualDurationMinutes,
      priority: taskData.priority || 'NORMAL',
      status: taskData.status || 'NOT_STARTED',
      practiceQuestionCount: taskData.practiceQuestionCount,
      isSpacedRevision: taskData.isSpacedRevision || false,
      revisionCycle: taskData.revisionCycle,
      manualProgress: taskData.manualProgress ?? 0,
      measuredProgress: taskData.measuredProgress ?? 0,
      notes: taskData.notes,
      orderIndex: taskData.orderIndex ?? Object.keys(memoryDb.studyTasks).length + 1,
      createdAt: now,
      updatedAt: now,
    };

    memoryDb.studyTasks[id] = newTask;
    this.recalculatePlanStats(userId, newTask.planId);
    if (safeGoalId) {
      this.recalculateGoalProgress(userId, safeGoalId);
      if (memoryDb.studyGoals[safeGoalId]?.userId === userId) {
        void persistDomainRecordToSql('study_goal', safeGoalId, userId, memoryDb.studyGoals[safeGoalId] as unknown as Record<string, any>);
      }
    }
    saveDbToDisk();
    void persistDomainRecordToSql('study_task', id, userId, newTask as unknown as Record<string, any>);
    if (memoryDb.studyPlans[newTask.planId]?.userId === userId) {
      void persistDomainRecordToSql('study_plan', newTask.planId, userId, memoryDb.studyPlans[newTask.planId] as unknown as Record<string, any>);
    }
    return { ...newTask };
  }

  /**
   * Update study task
   */
  static updateTask(
    userId: string,
    taskId: string,
    updates: Partial<StudyTask>
  ): StudyTask | null {
    const task = memoryDb.studyTasks[taskId];
    if (!task || task.userId !== userId) return null;

    const oldPlanId = task.planId;
    const oldGoalId = task.goalId;

    // Ownership and identity are server-owned; clients may only edit content.
    const { id: _id, userId: _userId, createdAt: _createdAt, ...safeUpdates } = updates;
    // Foreign keys may only point at the caller's own plan/goal.
    if ('planId' in safeUpdates) {
      const plan = safeUpdates.planId ? memoryDb.studyPlans[safeUpdates.planId] : null;
      safeUpdates.planId = plan && plan.userId === userId ? plan.id : undefined;
    }
    if ('goalId' in safeUpdates) {
      const goal = safeUpdates.goalId ? memoryDb.studyGoals[safeUpdates.goalId] : null;
      safeUpdates.goalId = goal && goal.userId === userId ? goal.id : undefined;
    }
    const updated: StudyTask = {
      ...task,
      ...safeUpdates,
      id: task.id,
      userId: task.userId,
      createdAt: task.createdAt,
      updatedAt: new Date().toISOString(),
    };

    if (updates.status === 'COMPLETED' && !task.completedAt) {
      updated.completedAt = new Date().toISOString();
      updated.manualProgress = 100;
      updated.measuredProgress = 100;
    } else if (updates.status === 'NOT_STARTED' || updates.status === 'IN_PROGRESS') {
      if (task.status === 'COMPLETED') {
        updated.completedAt = undefined;
        if (updates.manualProgress === undefined && updated.manualProgress === 100) {
          updated.manualProgress = 0;
        }
        if (updates.measuredProgress === undefined && updated.measuredProgress === 100) {
          updated.measuredProgress = 0;
        }
      }
    }

    memoryDb.studyTasks[taskId] = updated;
    const planIdsToRecalc = new Set([oldPlanId, updated.planId].filter(Boolean) as string[]);
    for (const pId of planIdsToRecalc) {
      this.recalculatePlanStats(userId, pId);
      if (memoryDb.studyPlans[pId]?.userId === userId) {
        void persistDomainRecordToSql('study_plan', pId, userId, memoryDb.studyPlans[pId] as unknown as Record<string, any>);
      }
    }
    const goalIdsToRecalc = new Set([oldGoalId, updated.goalId].filter(Boolean) as string[]);
    for (const gId of goalIdsToRecalc) {
      this.recalculateGoalProgress(userId, gId);
      if (memoryDb.studyGoals[gId]?.userId === userId) {
        void persistDomainRecordToSql('study_goal', gId, userId, memoryDb.studyGoals[gId] as unknown as Record<string, any>);
      }
    }
    saveDbToDisk();
    void persistDomainRecordToSql('study_task', taskId, userId, updated as unknown as Record<string, any>);
    return { ...updated };
  }

  /**
   * Delete task
   */
  static deleteTask(userId: string, taskId: string): boolean {
    const task = memoryDb.studyTasks[taskId];
    if (!task || task.userId !== userId) return false;

    const planId = task.planId;
    const goalId = task.goalId;
    delete memoryDb.studyTasks[taskId];

    if (planId) {
      this.recalculatePlanStats(userId, planId);
      if (memoryDb.studyPlans[planId]?.userId === userId) {
        void persistDomainRecordToSql('study_plan', planId, userId, memoryDb.studyPlans[planId] as unknown as Record<string, any>);
      }
    }
    if (goalId) {
      this.recalculateGoalProgress(userId, goalId);
      if (memoryDb.studyGoals[goalId]?.userId === userId) {
        void persistDomainRecordToSql('study_goal', goalId, userId, memoryDb.studyGoals[goalId] as unknown as Record<string, any>);
      }
    }
    saveDbToDisk();
    void deleteDomainRecordFromSql('study_task', taskId);
    return true;
  }

  /**
   * Reschedule a single task
   */
  static rescheduleTask(
    userId: string,
    taskId: string,
    newDate: string,
    newStartTime?: string,
    newEndTime?: string
  ): StudyTask | null {
    const task = memoryDb.studyTasks[taskId];
    if (!task || task.userId !== userId) return null;

    const duration = task.estimatedDurationMinutes || 45;
    let startTime = newStartTime || task.scheduledStartTime || '17:30';
    let endTime = newEndTime;

    if (!endTime && startTime) {
      const [h, m] = startTime.split(':').map(Number);
      const totalMinutes = Math.min(23 * 60 + 59, h * 60 + m + duration);
      const endH = Math.floor(totalMinutes / 60);
      const endM = totalMinutes % 60;
      endTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
    }

    const updated: StudyTask = {
      ...task,
      scheduledDate: newDate,
      scheduledStartTime: startTime,
      scheduledEndTime: endTime,
      status: task.status === 'COMPLETED' ? 'COMPLETED' : 'RESCHEDULED',
      updatedAt: new Date().toISOString(),
    };

    memoryDb.studyTasks[taskId] = updated;
    saveDbToDisk();
    void persistDomainRecordToSql('study_task', taskId, userId, updated as unknown as Record<string, any>);
    return { ...updated };
  }

  /**
   * Batch reschedule missed / unfinished tasks to targetDate or tomorrow
   */
  static batchRescheduleMissedTasks(
    userId: string,
    targetDate?: string
  ): { rescheduledCount: number; tasks: StudyTask[] } {
    const today = new Date().toISOString().split('T')[0];
    const settings = this.getScheduleSettings(userId);
    const destinationDate =
      targetDate || new Date(Date.now() + 86400000).toISOString().split('T')[0];

    const tasks = Object.values(memoryDb.studyTasks).filter(
      (t) =>
        t.userId === userId &&
        t.scheduledDate < today &&
        t.status !== 'COMPLETED' &&
        t.status !== 'SKIPPED'
    );

    const [prefH, prefM] = (settings.preferredStartTime || '17:30').split(':').map(Number);
    const startCursorBase = (Number.isFinite(prefH) ? prefH : 17) * 60 + (Number.isFinite(prefM) ? prefM : 30);
    const breakMins = Math.max(0, settings.breakDurationMinutes ?? 10);
    let currentCursor = startCursorBase;

    const rescheduledTasks: StudyTask[] = [];

    tasks.forEach((t) => {
      const dur = t.estimatedDurationMinutes || settings.preferredSessionLength || 45;
      // Keep within 23:59; if day overflows, wrap back to preferredStartTime on the next available day
      let assignedDate = destinationDate;
      if (currentCursor + dur > 23 * 60 + 59) {
        currentCursor = startCursorBase;
        assignedDate = new Date(new Date(`${destinationDate}T00:00:00.000Z`).getTime() + 86400000)
          .toISOString()
          .slice(0, 10);
      }
      const startTime = `${String(Math.floor(currentCursor / 60)).padStart(2, '0')}:${String(currentCursor % 60).padStart(2, '0')}`;
      const endTotal = Math.min(23 * 60 + 59, currentCursor + dur);
      const endTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
      currentCursor = endTotal + breakMins;

      const updated = {
        ...t,
        scheduledDate: assignedDate,
        scheduledStartTime: startTime,
        scheduledEndTime: endTime,
        status: 'RESCHEDULED' as const,
        updatedAt: new Date().toISOString(),
      };
      memoryDb.studyTasks[t.id] = updated;
      rescheduledTasks.push(updated);
      void persistDomainRecordToSql('study_task', t.id, userId, updated as unknown as Record<string, any>);
    });

    if (rescheduledTasks.length > 0) {
      saveDbToDisk();
    }

    return {
      rescheduledCount: rescheduledTasks.length,
      tasks: rescheduledTasks,
    };
  }

  /**
   * Get active plan along with tasks, goals, and schedule settings
   */
  static getActivePlan(userId: string): {
    plan: StudyPlan | null;
    tasks: StudyTask[];
    goals: StudyGoal[];
    scheduleSettings: StudyScheduleSettings;
  } {
    const plans = Object.values(memoryDb.studyPlans).filter(
      (p) => p.userId === userId && p.status === 'ACTIVE'
    );

    const activePlan = plans[0] || null;
    const tasks = activePlan ? this.listTasks(userId, { planId: activePlan.id }) : this.listTasks(userId);
    const goals = this.listGoals(userId);
    const scheduleSettings = this.getScheduleSettings(userId);

    return {
      plan: activePlan ? { ...activePlan } : null,
      tasks,
      goals,
      scheduleSettings,
    };
  }

  /**
   * Create a new plan with optional tasks and save initial version snapshot
   */
  static createPlan(
    userId: string,
    planData: Partial<StudyPlan>,
    tasksList?: Partial<StudyTask>[]
  ): { plan: StudyPlan; tasks: StudyTask[] } {
    const planId = `plan-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const requestedGoalIds = Array.isArray(planData.goalIds) ? planData.goalIds : [];
    const safeGoalIds = requestedGoalIds.filter((goalId) => {
      const goal = memoryDb.studyGoals[goalId];
      return Boolean(goal && goal.userId === userId);
    });

    const newPlan: StudyPlan = {
      id: planId,
      userId,
      title: planData.title || 'Custom Study Plan',
      description: planData.description || '',
      goalIds: safeGoalIds,
      subjects: planData.subjects && planData.subjects.length > 0 ? planData.subjects : ['math', 'cs'],
      startDate: planData.startDate || new Date().toISOString().split('T')[0],
      targetEndDate: planData.targetEndDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      status: 'ACTIVE',
      version: 1,
      totalTasksCount: 0,
      completedTasksCount: 0,
      totalEstimatedHours: 0,
      completedHours: 0,
      aiGenerated: !!planData.aiGenerated,
      generationPrompt: planData.generationPrompt,
      createdAt: now,
      updatedAt: now,
    };

    // Set previous active plans to paused
    Object.values(memoryDb.studyPlans)
      .filter((p) => p.userId === userId && p.status === 'ACTIVE')
      .forEach((p) => {
        p.status = 'PAUSED';
        p.updatedAt = now;
        void persistDomainRecordToSql('study_plan', p.id, userId, p as unknown as Record<string, any>);
      });

    memoryDb.studyPlans[planId] = newPlan;

    const createdTasks: StudyTask[] = [];
    if (tasksList && tasksList.length > 0) {
      tasksList.forEach((t, index) => {
        const taskId = `task-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 6)}`;
        const requestedTaskGoal = t.goalId ? memoryDb.studyGoals[t.goalId] : null;
        const task: StudyTask = {
          id: taskId,
          planId,
          userId,
          goalId: requestedTaskGoal && requestedTaskGoal.userId === userId ? requestedTaskGoal.id : undefined,
          title: t.title || 'Study Task',
          description: t.description || '',
          taskType: t.taskType || 'LEARN_CONCEPT',
          subjectId: t.subjectId || 'math',
          chapterId: t.chapterId,
          topicId: t.topicId,
          conceptId: t.conceptId,
          conceptTitle: t.conceptTitle,
          creatorResourceId: t.creatorResourceId,
          creatorResourceTitle: t.creatorResourceTitle,
          mentorshipTaskId: t.mentorshipTaskId,
          scheduledDate: t.scheduledDate || newPlan.startDate,
          scheduledStartTime: t.scheduledStartTime || '17:30',
          scheduledEndTime: t.scheduledEndTime || '18:15',
          estimatedDurationMinutes: t.estimatedDurationMinutes || 45,
          actualDurationMinutes: t.actualDurationMinutes,
          priority: t.priority || 'NORMAL',
          status: t.status || 'NOT_STARTED',
          practiceQuestionCount: t.practiceQuestionCount,
          isSpacedRevision: t.isSpacedRevision || false,
          revisionCycle: t.revisionCycle,
          manualProgress: t.manualProgress ?? 0,
          measuredProgress: t.measuredProgress ?? 0,
          notes: t.notes,
          orderIndex: index + 1,
          createdAt: now,
          updatedAt: now,
        };
        memoryDb.studyTasks[taskId] = task;
        createdTasks.push(task);
        void persistDomainRecordToSql('study_task', taskId, userId, task as unknown as Record<string, any>);
      });
    }

    this.recalculatePlanStats(userId, planId);

    // Save initial version
    this.savePlanVersion(
      userId,
      planId,
      'Initial Plan Creation',
      `Created ${newPlan.title} with ${createdTasks.length} scheduled tasks.`,
      planData.aiGenerated ? 'AI' : 'USER'
    );

    saveDbToDisk();
    void persistDomainRecordToSql('study_plan', planId, userId, memoryDb.studyPlans[planId] as unknown as Record<string, any>);

    return {
      plan: { ...memoryDb.studyPlans[planId] },
      tasks: createdTasks,
    };
  }

  /**
   * Save a snapshot version of the plan
   */
  static savePlanVersion(
    userId: string,
    planId: string,
    title: string,
    changeSummary: string,
    createdBy: 'USER' | 'AI' = 'USER'
  ): StudyPlanVersion {
    const plan = memoryDb.studyPlans[planId];
    if (!plan || plan.userId !== userId) {
      throw new Error('Plan not found.');
    }
    const tasks = Object.values(memoryDb.studyTasks).filter((t) => t.planId === planId);
    const settings = this.getScheduleSettings(userId);

    const versionNumber = (memoryDb.studyPlanVersions[planId]?.length || 0) + 1;
    const versionId = `ver-${planId}-${versionNumber}-${Date.now()}`;

    const newVersion: StudyPlanVersion = {
      id: versionId,
      planId,
      userId,
      version: versionNumber,
      title,
      changeSummary,
      snapshot: {
        plan: JSON.parse(JSON.stringify(plan || {})),
        tasks: JSON.parse(JSON.stringify(tasks)),
        scheduleSettings: JSON.parse(JSON.stringify(settings)),
      },
      createdAt: new Date().toISOString(),
      createdBy,
    };

    if (!memoryDb.studyPlanVersions[planId]) {
      memoryDb.studyPlanVersions[planId] = [];
    }
    memoryDb.studyPlanVersions[planId].push(newVersion);

    if (plan) {
      plan.version = versionNumber;
      plan.updatedAt = new Date().toISOString();
    }

    saveDbToDisk();
    return newVersion;
  }

  /**
   * Get plan version history
   */
  static getPlanVersions(userId: string, planId: string): StudyPlanVersion[] {
    const plan = memoryDb.studyPlans[planId];
    if (!plan || plan.userId !== userId) return [];
    return (memoryDb.studyPlanVersions[planId] || []).sort((a, b) => b.version - a.version);
  }

  /**
   * Rollback plan to a previous version
   */
  static rollbackPlanVersion(
    userId: string,
    planId: string,
    versionId: string
  ): { plan: StudyPlan; tasks: StudyTask[] } | null {
    const plan = memoryDb.studyPlans[planId];
    if (!plan || plan.userId !== userId) return null;

    const versions = memoryDb.studyPlanVersions[planId] || [];
    const targetVersion = versions.find((v) => v.id === versionId);
    if (!targetVersion || !targetVersion.snapshot) return null;

    const { plan: snapshotPlan, tasks: snapshotTasks, scheduleSettings } = targetVersion.snapshot;

    // Delete existing tasks for this plan
    const deletedTaskIds: string[] = [];
    Object.keys(memoryDb.studyTasks).forEach((tId) => {
      if (memoryDb.studyTasks[tId].planId === planId) {
        delete memoryDb.studyTasks[tId];
        deletedTaskIds.push(tId);
      }
    });

    // Restore plan
    memoryDb.studyPlans[planId] = {
      ...snapshotPlan,
      updatedAt: new Date().toISOString(),
    };

    // Restore tasks
    const restoredTasks: StudyTask[] = [];
    snapshotTasks.forEach((t) => {
      const restoredTask = { ...t, userId, updatedAt: new Date().toISOString() };
      memoryDb.studyTasks[t.id] = restoredTask;
      restoredTasks.push(restoredTask);
    });

    if (scheduleSettings) {
      memoryDb.studyScheduleSettings[userId] = { ...scheduleSettings, userId };
      void persistDomainRecordToSql('study_settings', userId, userId, memoryDb.studyScheduleSettings[userId] as unknown as Record<string, any>);
    }

    // Save a new rollback version
    this.savePlanVersion(
      userId,
      planId,
      `Rollback to Version ${targetVersion.version}`,
      `Restored state from version ${targetVersion.version} (${targetVersion.title}).`,
      'USER'
    );

    saveDbToDisk();
    for (const deletedId of deletedTaskIds) {
      if (!memoryDb.studyTasks[deletedId]) {
        void deleteDomainRecordFromSql('study_task', deletedId);
      }
    }
    for (const t of restoredTasks) {
      void persistDomainRecordToSql('study_task', t.id, userId, t as unknown as Record<string, any>);
    }
    void persistDomainRecordToSql('study_plan', planId, userId, memoryDb.studyPlans[planId] as unknown as Record<string, any>);

    return {
      plan: { ...memoryDb.studyPlans[planId] },
      tasks: restoredTasks,
    };
  }

  /**
   * Recalculate plan stats (tasks count, hours, completion)
   */
  private static recalculatePlanStats(userId: string, planId?: string) {
    if (!planId) return;
    const plan = memoryDb.studyPlans[planId];
    if (!plan || plan.userId !== userId) return;

    const tasks = Object.values(memoryDb.studyTasks).filter((t) => t.planId === planId);
    const totalMinutes = tasks.reduce((sum, t) => sum + (t.estimatedDurationMinutes || 0), 0);
    const completedTasks = tasks.filter((t) => t.status === 'COMPLETED');
    const completedMinutes = completedTasks.reduce(
      (sum, t) => sum + (t.actualDurationMinutes || t.estimatedDurationMinutes || 0),
      0
    );

    plan.totalTasksCount = tasks.length;
    plan.completedTasksCount = completedTasks.length;
    plan.totalEstimatedHours = Math.round((totalMinutes / 60) * 10) / 10;
    plan.completedHours = Math.round((completedMinutes / 60) * 10) / 10;
    plan.updatedAt = new Date().toISOString();
  }

  /**
   * Recalculate goal progress percent from associated tasks
   */
  private static recalculateGoalProgress(userId: string, goalId: string) {
    const goal = memoryDb.studyGoals[goalId];
    if (!goal || goal.userId !== userId) return;

    const tasks = Object.values(memoryDb.studyTasks).filter((t) => t.goalId === goalId);
    if (tasks.length === 0) {
      goal.progressPercent = 0;
      if (goal.status === 'COMPLETED') {
        goal.status = 'ACTIVE';
      }
      goal.updatedAt = new Date().toISOString();
      return;
    }

    const totalWeight = tasks.length * 100;
    const completedWeight = tasks.reduce((sum, t) => {
      if (t.status === 'COMPLETED') return sum + 100;
      return sum + (t.manualProgress || t.measuredProgress || 0);
    }, 0);

    goal.progressPercent = Math.min(100, Math.round((completedWeight / totalWeight) * 100));
    if (goal.progressPercent === 100 && goal.status === 'ACTIVE') {
      goal.status = 'COMPLETED';
    } else if (goal.progressPercent < 100 && goal.status === 'COMPLETED') {
      goal.status = 'ACTIVE';
    }
    goal.updatedAt = new Date().toISOString();
  }

  /**
   * Detect scheduling conflicts (overlaps, exceeding daily available time, exceeding 25 daily question quota, unavailable days, impossible deadlines)
   */
  static detectScheduleConflicts(userId: string): ScheduleConflict[] {
    const conflicts: ScheduleConflict[] = [];
    const settings = this.getScheduleSettings(userId);
    const allTasks = this.listTasks(userId);
    const activeTasks = allTasks.filter((t) => t.status !== 'COMPLETED' && t.status !== 'SKIPPED');
    const goals = this.listGoals(userId);

    const dayIndexMap: Record<number, DayOfWeek> = {
      0: 'sun',
      1: 'mon',
      2: 'tue',
      3: 'wed',
      4: 'thu',
      5: 'fri',
      6: 'sat',
    };
    const availableDaysSet = new Set<DayOfWeek>(settings.availableDays || []);

    // Group active tasks by scheduled date
    const tasksByDate: Record<string, StudyTask[]> = {};
    activeTasks.forEach((t) => {
      if (!tasksByDate[t.scheduledDate]) tasksByDate[t.scheduledDate] = [];
      tasksByDate[t.scheduledDate].push(t);
    });

    for (const [date, dateTasks] of Object.entries(tasksByDate)) {
      // Check 0: Unavailable weekday or blackout period
      const parsedDate = new Date(`${date}T00:00:00.000Z`);
      if (!Number.isNaN(parsedDate.getTime())) {
        const dayCode = dayIndexMap[parsedDate.getUTCDay()];
        if (availableDaysSet.size > 0 && !availableDaysSet.has(dayCode)) {
          conflicts.push({
            id: `conflict-unavail-day-${date}`,
            conflictType: 'UNAVAILABLE_DAY',
            date,
            severity: 'WARNING',
            description: `Tasks scheduled on ${date} (${dayCode.toUpperCase()}) fall outside your configured available study days.`,
            conflictingTaskIds: dateTasks.map((t) => t.id),
            suggestedResolution: 'Reschedule these sessions to an active study day.',
          });
        }
      }

      const blackout = (settings.unavailablePeriods || []).find(
        (p) => date >= p.startDate && date <= p.endDate
      );
      if (blackout) {
        conflicts.push({
          id: `conflict-blackout-${date}`,
          conflictType: 'UNAVAILABLE_DAY',
          date,
          severity: 'WARNING',
          description: `Tasks on ${date} overlap with an unavailable period${blackout.reason ? ` (${blackout.reason})` : ''}.`,
          conflictingTaskIds: dateTasks.map((t) => t.id),
          suggestedResolution: `Move sessions outside ${blackout.startDate}–${blackout.endDate}.`,
        });
      }

      // Check 1: Exceeds daily available minutes
      const totalDailyMinutes = dateTasks.reduce(
        (sum, t) => sum + (t.estimatedDurationMinutes || 0),
        0
      );
      if (totalDailyMinutes > settings.dailyAvailableMinutes) {
        conflicts.push({
          id: `conflict-overload-${date}`,
          conflictType: 'EXCEEDS_DAILY_LIMIT',
          date,
          severity: 'WARNING',
          description: `Planned workload on ${date} (${totalDailyMinutes} mins) exceeds your configured limit of ${settings.dailyAvailableMinutes} mins.`,
          conflictingTaskIds: dateTasks.map((t) => t.id),
          suggestedResolution: `Move lower priority tasks to the next available study day or reduce session duration.`,
        });
      }

      // Check 2: Exceeds 25 questions daily practice quota
      const totalQuestions = dateTasks.reduce(
        (sum, t) => sum + (t.practiceQuestionCount || 0),
        0
      );
      if (totalQuestions > DAILY_PRACTICE_LIMIT) {
        conflicts.push({
          id: `conflict-quota-${date}`,
          conflictType: 'QUESTION_QUOTA_EXCEEDED',
          date,
          severity: 'ERROR',
          description: `Planned practice questions (${totalQuestions}) exceed Learn.co's daily practice limit of ${DAILY_PRACTICE_LIMIT} questions on ${date}.`,
          conflictingTaskIds: dateTasks.filter((t) => (t.practiceQuestionCount || 0) > 0).map((t) => t.id),
          suggestedResolution: `Rebalance practice drills across consecutive days to stay under the 25-question limit.`,
        });
      }

      // Check 3: Overlapping time slots
      const timedTasks = dateTasks.filter((t) => t.scheduledStartTime && t.scheduledEndTime);
      for (let i = 0; i < timedTasks.length; i++) {
        for (let j = i + 1; j < timedTasks.length; j++) {
          const t1 = timedTasks[i];
          const t2 = timedTasks[j];
          if (
            t1.scheduledStartTime! < t2.scheduledEndTime! &&
            t1.scheduledEndTime! > t2.scheduledStartTime!
          ) {
            conflicts.push({
              id: `conflict-overlap-${t1.id}-${t2.id}`,
              conflictType: 'OVERLAPPING_TIME',
              date,
              severity: 'WARNING',
              description: `Time slot collision between "${t1.title}" (${t1.scheduledStartTime}-${t1.scheduledEndTime}) and "${t2.title}" (${t2.scheduledStartTime}-${t2.scheduledEndTime}).`,
              conflictingTaskIds: [t1.id, t2.id],
              suggestedResolution: `Shift "${t2.title}" to start after "${t1.title}" finishes.`,
            });
          }
        }
      }
    }

    // Check 4: Tasks scheduled past their associated goal deadline
    for (const goal of goals) {
      if (goal.status !== 'ACTIVE' || !goal.deadline) continue;
      const lateTasks = activeTasks.filter(
        (t) => t.goalId === goal.id && t.scheduledDate > goal.deadline
      );
      if (lateTasks.length > 0) {
        conflicts.push({
          id: `conflict-deadline-${goal.id}`,
          conflictType: 'DEADLINE_IMPOSSIBLE',
          date: goal.deadline,
          severity: 'ERROR',
          description: `${lateTasks.length} pending task(s) for "${goal.title}" are scheduled after its deadline (${goal.deadline}).`,
          conflictingTaskIds: lateTasks.map((t) => t.id),
          suggestedResolution: `Move these tasks earlier or extend the deadline for "${goal.title}".`,
        });
      }
    }

    return conflicts;
  }

  /**
   * Get planner analytics
   */
  static getPlannerAnalytics(userId: string): PlannerAnalytics {
    const tasks = this.listTasks(userId);
    const settings = this.getScheduleSettings(userId);
    const today = new Date().toISOString().split('T')[0];

    let totalPlannedMinutes = 0;
    let completedMinutes = 0;
    let plannedTasksCount = tasks.length;
    let completedTasksCount = 0;
    let overdueTasksCount = 0;
    let weakAreaTasksCount = 0;
    let spacedRevisionTasksCount = 0;

    const subjectBreakdown: Record<any, { plannedMinutes: number; completedMinutes: number; tasksCount: number }> = {
      math: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      cs: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      physics: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      chemistry: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      biology: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      english: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      data_science: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
    };

    const tasksByDate: Record<string, { totalMinutes: number; tasksCount: number }> = {};

    tasks.forEach((t) => {
      const dur = t.estimatedDurationMinutes || 0;
      totalPlannedMinutes += dur;

      if (!tasksByDate[t.scheduledDate]) {
        tasksByDate[t.scheduledDate] = { totalMinutes: 0, tasksCount: 0 };
      }
      tasksByDate[t.scheduledDate].totalMinutes += dur;
      tasksByDate[t.scheduledDate].tasksCount += 1;

      if (subjectBreakdown[t.subjectId]) {
        subjectBreakdown[t.subjectId].plannedMinutes += dur;
        subjectBreakdown[t.subjectId].tasksCount += 1;
      }

      if (t.status === 'COMPLETED') {
        completedTasksCount += 1;
        const actual = t.actualDurationMinutes || dur;
        completedMinutes += actual;
        if (subjectBreakdown[t.subjectId]) {
          subjectBreakdown[t.subjectId].completedMinutes += actual;
        }
      } else if (t.scheduledDate < today && t.status !== 'SKIPPED') {
        overdueTasksCount += 1;
      }

      if (t.taskType === 'REVIEW_MISTAKES') {
        weakAreaTasksCount += 1;
      }
      if (t.isSpacedRevision || t.taskType === 'REVISION') {
        spacedRevisionTasksCount += 1;
      }
    });

    const completionRatePercent =
      plannedTasksCount > 0 ? Math.round((completedTasksCount / plannedTasksCount) * 100) : 0;

    // Build 7-day workload forecast starting today
    const dailyWorkloadForecast = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(Date.now() + i * 86400000).toISOString().split('T')[0];
      const data = tasksByDate[d] || { totalMinutes: 0, tasksCount: 0 };
      dailyWorkloadForecast.push({
        date: d,
        totalMinutes: data.totalMinutes,
        tasksCount: data.tasksCount,
        isOverloaded: data.totalMinutes > settings.dailyAvailableMinutes,
      });
    }

    const gam = memoryDb.gamification[userId];

    return {
      totalPlannedMinutes,
      completedMinutes,
      plannedTasksCount,
      completedTasksCount,
      completionRatePercent,
      consistencyStreakDays: gam?.currentStreak ?? 0,
      overdueTasksCount,
      subjectBreakdown,
      dailyWorkloadForecast,
      weakAreaTasksCount,
      spacedRevisionTasksCount,
    };
  }

  /**
   * Propose adaptive recommendations based on weak areas, mistakes, and missed tasks
   */
  static getPlannerAdaptRecommendations(userId: string): PlannerAdaptationRecommendation[] {
    const recommendations: PlannerAdaptationRecommendation[] = [];
    const today = new Date().toISOString().split('T')[0];
    const tasks = this.listTasks(userId);
    const mistakes = this.getMistakes(userId);

    // Check for missed tasks
    const missed = tasks.filter(
      (t) => t.scheduledDate < today && t.status !== 'COMPLETED' && t.status !== 'SKIPPED'
    );

    if (missed.length > 0) {
      recommendations.push({
        id: 'rec-missed-tasks',
        title: `Reschedule ${missed.length} Overdue Study Task${missed.length > 1 ? 's' : ''}`,
        reason: `You have ${missed.length} uncompleted task(s) from past dates that need rescheduling to keep your pace unbroken.`,
        type: 'RESCHEDULE_MISSED',
        impactDescription: 'Moving overdue sessions to tomorrow ensures uninterrupted progress toward your target exam milestone.',
        suggestedAction: {
          taskIdsToMove: missed.map((t) => t.id),
        },
      });
    }

    // Check for unresolved mistakes without active review tasks
    const unresolvedMistakes = mistakes.filter((m) => !m.resolved);
    const existingMistakeTaskConcepts = new Set(
      tasks.filter((t) => t.taskType === 'REVIEW_MISTAKES').map((t) => t.conceptId)
    );

    const neededMistakeConcepts = unresolvedMistakes.filter(
      (m) => m.conceptId && !existingMistakeTaskConcepts.has(m.conceptId)
    );

    if (neededMistakeConcepts.length > 0) {
      const top = neededMistakeConcepts[0];
      recommendations.push({
        id: 'rec-weak-mistake',
        title: `Reinforce Weak Concept: ${top.topicId || top.subjectId.toUpperCase()}`,
        reason: `Recent failure patterns detected on "${top.questionText.slice(0, 60)}...". Diagnostic remediation will boost retention.`,
        type: 'REINFORCE_WEAK_AREA',
        impactDescription: 'Adding a 30-minute mistake remediation drill will solidify understanding and prevent score decay.',
        suggestedAction: {
          newTasksToInsert: [
            {
              title: `Mistake Remediation: ${top.topicId || top.subjectId}`,
              taskType: 'REVIEW_MISTAKES',
              subjectId: top.subjectId,
              conceptId: top.conceptId,
              priority: 'HIGH',
              estimatedDurationMinutes: 30,
              practiceQuestionCount: 4,
            },
          ],
        },
      });
    }

    return recommendations;
  }

  /**
   * Start an active focus study session
   */
  static startActiveStudySession(
    userId: string,
    sessionData: { taskId?: string; title: string; subjectId: string; topicTitle?: string }
  ): StudyActiveSession {
    let ownedTaskId: string | undefined;
    if (sessionData.taskId) {
      const task = memoryDb.studyTasks[sessionData.taskId];
      if (!task || task.userId !== userId) {
        throw new Error('Study task not found or access denied.');
      }
      ownedTaskId = task.id;
      if (task.status === 'NOT_STARTED') {
        task.status = 'IN_PROGRESS';
        task.updatedAt = new Date().toISOString();
        void persistDomainRecordToSql('study_task', task.id, userId, task as unknown as Record<string, any>);
      }
    }

    const id = `session-active-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newSession: StudyActiveSession = {
      id,
      userId,
      taskId: ownedTaskId,
      title: sessionData.title,
      subjectId: sessionData.subjectId as any,
      topicTitle: sessionData.topicTitle,
      startTime: new Date().toISOString(),
      durationSeconds: 0,
      completed: false,
    };

    memoryDb.studyActiveSessions[id] = newSession;
    saveDbToDisk();

    return { ...newSession };
  }

  /**
   * Stop / complete active study session
   */
  static stopActiveStudySession(
    userId: string,
    sessionId: string,
    durationSeconds: number,
    completed: boolean,
    notes?: string
  ): StudyActiveSession | null {
    const session = memoryDb.studyActiveSessions[sessionId];
    if (!session || session.userId !== userId) return null;
    if (session.endTime) {
      return { ...session };
    }

    const safeSeconds = Number.isFinite(durationSeconds)
      ? Math.min(86400, Math.max(0, Math.round(durationSeconds)))
      : 0;

    session.endTime = new Date().toISOString();
    session.durationSeconds = safeSeconds;
    session.completed = completed;
    session.notes = typeof notes === 'string' ? notes.slice(0, 5000) : undefined;

    if (session.taskId && completed) {
      const task = memoryDb.studyTasks[session.taskId];
      if (task && task.userId === userId) {
        task.status = 'COMPLETED';
        task.actualDurationMinutes = Math.round(safeSeconds / 60);
        task.completedAt = new Date().toISOString();
        task.manualProgress = 100;
        task.measuredProgress = 100;
        task.updatedAt = new Date().toISOString();
        void persistDomainRecordToSql('study_task', task.id, userId, task as unknown as Record<string, any>);
        if (task.planId) {
          this.recalculatePlanStats(userId, task.planId);
          if (memoryDb.studyPlans[task.planId]?.userId === userId) {
            void persistDomainRecordToSql('study_plan', task.planId, userId, memoryDb.studyPlans[task.planId] as unknown as Record<string, any>);
          }
        }
        if (task.goalId) {
          this.recalculateGoalProgress(userId, task.goalId);
          if (memoryDb.studyGoals[task.goalId]?.userId === userId) {
            void persistDomainRecordToSql('study_goal', task.goalId, userId, memoryDb.studyGoals[task.goalId] as unknown as Record<string, any>);
          }
        }
      }
    }

    // Award study XP
    const minutes = Math.floor(safeSeconds / 60);
    let awardedTx: XPTransaction | null = null;
    const gam = memoryDb.gamification[userId];
    if (minutes > 0 && gam) {
      const xpEarned = Math.min(50, Math.floor(minutes * 1.5));
      if (xpEarned > 0) {
        gam.xp = (gam.xp || 0) + xpEarned;
        gam.level = calculateLevelFromXp(gam.xp).level;
        gam.lastActiveDate = new Date().toISOString().split('T')[0];
        awardedTx = {
          id: `xp-session-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId,
          amount: xpEarned,
          reason: 'STUDY_SESSION',
          metadata: { sessionId: session.id, subjectId: session.subjectId, durationMinutes: minutes },
          timestamp: new Date().toISOString(),
        };
        memoryDb.xpTransactions.unshift(awardedTx);
      }
    }

    saveDbToDisk();
    if (gam && awardedTx) {
      void persistXpUpdateAtomicToSql(gam, awardedTx);
    }

    return { ...session };
  }

  /**
   * Record a structured audit / system log entry
   */
  static logEvent(
    category: AuditLogEntry['category'],
    action: string,
    details: string,
    status: AuditLogEntry['status'] = 'INFO',
    userId?: string,
    metadata?: Record<string, any>
  ): AuditLogEntry {
    if (!memoryDb.auditLogs) {
      memoryDb.auditLogs = [];
    }

    const entry: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      category,
      action,
      userId,
      status,
      details,
      metadata,
    };

    memoryDb.auditLogs.unshift(entry);

    // Keep memory audit log capped at latest 1000 items
    if (memoryDb.auditLogs.length > 1000) {
      memoryDb.auditLogs.pop();
    }

    return entry;
  }

  /**
   * Retrieve audit logs with optional filtering
   */
  static getAuditLogs(
    limit = 100,
    category?: string,
    userId?: string,
    search?: string
  ): AuditLogEntry[] {
    let logs = memoryDb.auditLogs || [];

    // If empty, generate realistic seed audit logs
    if (logs.length === 0) {
      const seedEntries: AuditLogEntry[] = [
        {
          id: 'log-seed-01',
          timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
          category: 'VERIFICATION',
          action: 'BATCH_VERIFICATION_COMPLETE',
          status: 'SUCCESS',
          details: 'Verified 42 AI candidate problems for Calculus and Real Analysis track.',
        },
        {
          id: 'log-seed-02',
          timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
          category: 'PRACTICE',
          action: 'SUBMIT_ATTEMPT',
          userId: 'user-alex-001',
          status: 'SUCCESS',
          details: 'Solved Cauchy MVT problem in 45s with 0 hints used. +25 XP awarded.',
          metadata: { questionId: 'q-diff-1', xpAwarded: 25, isCorrect: true },
        },
        {
          id: 'log-seed-03',
          timestamp: new Date(Date.now() - 3600000 * 6).toISOString(),
          category: 'STREAK',
          action: 'STREAK_SYNCHRONIZED',
          userId: 'user-alex-001',
          status: 'INFO',
          details: 'Daily streak confirmed active today for consecutive login momentum.',
        },
        {
          id: 'log-seed-04',
          timestamp: new Date(Date.now() - 3600000 * 8).toISOString(),
          category: 'ZOTERO',
          action: 'BIBTEX_BATCH_EXPORT',
          status: 'SUCCESS',
          details: 'Exported STEM Master Curriculum archive (.bib) with 26 curated DOI references.',
        },
        {
          id: 'log-seed-05',
          timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
          category: 'SYSTEM',
          action: 'ERROR_BOUNDARY_HEALTH_CHECK',
          status: 'SUCCESS',
          details: 'KaTeX math formula renderer and UI error boundaries active with 0 unhandled faults.',
        },
      ];
      memoryDb.auditLogs = [...seedEntries];
      logs = memoryDb.auditLogs;
    }

    if (category && category !== 'ALL') {
      logs = logs.filter((l) => l.category === category);
    }
    if (userId) {
      logs = logs.filter((l) => !l.userId || l.userId === userId);
    }
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      logs = logs.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.details.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q)
      );
    }

    return logs.slice(0, limit);
  }

  /**
   * Alert webhook configuration
   */
  private static alertWebhookConfig: {
    enabled: boolean;
    webhookUrl: string;
    minSeverity: 'ALL' | 'WARNING_AND_ERROR' | 'ERROR_ONLY';
    channelName?: string;
  } = {
    enabled: true,
    webhookUrl: 'https://hooks.slack.com/services/DEMO/STEM_ALERTS/LEARNCO',
    minSeverity: 'WARNING_AND_ERROR',
    channelName: '#stem-curriculum-alerts',
  };

  static getAlertWebhookConfig() {
    return { ...this.alertWebhookConfig };
  }

  static setAlertWebhookConfig(config: Partial<typeof Database.alertWebhookConfig>) {
    this.alertWebhookConfig = { ...this.alertWebhookConfig, ...config };
    this.logEvent(
      'SYSTEM',
      'WEBHOOK_CONFIG_UPDATED',
      `Alert webhook configuration updated (severity: ${this.alertWebhookConfig.minSeverity})`,
      'INFO'
    );
    return { ...this.alertWebhookConfig };
  }

  /**
   * Automated Spaced Repetition Engine: generates review tasks and notifications from mistake records
   */
  static triggerSpacedRepetitionReminders(userId: string): {
    tasksCreated: number;
    notificationsCreated: number;
    remediatedTopics: string[];
  } {
    const mistakes = this.getMistakes(userId).filter((m) => !m.resolved);
    const todayStr = new Date().toISOString().split('T')[0];
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    let tasksCreated = 0;
    let notificationsCreated = 0;
    const remediatedTopics: string[] = [];

    // Group unresolved mistakes by topic
    const topicMistakesMap: Record<string, typeof mistakes> = {};
    mistakes.forEach((m) => {
      const topic = m.topicId || 'General Problem Solving';
      if (!topicMistakesMap[topic]) topicMistakesMap[topic] = [];
      topicMistakesMap[topic].push(m);
    });

    Object.entries(topicMistakesMap).forEach(([topic, topicMistakes]) => {
      remediatedTopics.push(topic);
      const subjectId = topicMistakes[0]?.subjectId || 'math';
      const taskId = `task-spaced-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

      // Create scheduled task in studyTasks
      const newTask = {
        id: taskId,
        planId: 'plan-default',
        userId,
        subjectId,
        topicId: topic,
        taskType: 'PRACTICE' as any,
        title: `Spaced Revision: ${topic} Remediation`,
        description: `Targeted spaced review for ${topicMistakes.length} unresolved mistake invariant(s). Calibrated ladder mode to reinforce mastery.`,
        scheduledDate: tomorrowStr,
        scheduledStartTime: '16:00',
        estimatedDurationMinutes: 25,
        priority: 'HIGH' as any,
        status: 'PENDING' as any,
        isSpacedRevision: true,
        revisionCycle: 1,
        orderIndex: tasksCreated,
        practiceQuestionCount: Math.min(5, topicMistakes.length * 2),
        conceptIds: topicMistakes.map((m) => m.conceptId || '').filter(Boolean),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (!memoryDb.studyTasks) memoryDb.studyTasks = {};
      memoryDb.studyTasks[taskId] = newTask;
      void persistDomainRecordToSql('study_task', taskId, userId, newTask as unknown as Record<string, any>);
      tasksCreated++;

      // Create high-priority notification
      const notifId = `notif-spaced-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const notif = {
        id: notifId,
        userId,
        title: `Spaced Repetition Scheduled: ${topic}`,
        message: `AI diagnostic engine scheduled an optimal review session for "${topic}" tomorrow to prevent forgetting curve decay.`,
        type: 'reminder' as any,
        timestamp: 'Just now',
        isRead: false,
        actionUrl: 'planner',
      };

      if (!memoryDb.notifications) memoryDb.notifications = [];
      memoryDb.notifications.unshift(notif);
      notificationsCreated++;

      this.logEvent(
        'PLANNER',
        'SPACED_REPETITION_SCHEDULED',
        `Automated review task created for topic: ${topic} (${topicMistakes.length} mistakes)`,
        'SUCCESS',
        userId,
        { taskId, topic, scheduledDate: tomorrowStr }
      );
    });

    if (tasksCreated > 0 || notificationsCreated > 0) {
      saveDbToDisk();
    }

    return { tasksCreated, notificationsCreated, remediatedTopics };
  }

  // ==================== AMI SUITE DOMAIN STORAGE ====================

  static listAmiMemories(userId: string): AmiMemoryItem[] {
    return Object.values(memoryDb.amiMemories || {})
      .filter((m) => m.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  static saveAmiMemory(item: AmiMemoryItem): AmiMemoryItem {
    if (!memoryDb.amiMemories) memoryDb.amiMemories = {};
    memoryDb.amiMemories[item.id] = item;
    saveDbToDisk();
    void persistDomainRecordToSql('ami_memory', item.id, item.userId, item as unknown as Record<string, any>);
    return item;
  }

  static deleteAmiMemory(userId: string, memoryId: string): boolean {
    const existing = memoryDb.amiMemories?.[memoryId];
    if (!existing || existing.userId !== userId) return false;
    delete memoryDb.amiMemories[memoryId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('ami_memory', memoryId);
    return true;
  }

  static listAmiResearch(userId: string): AmiResearchReport[] {
    return Object.values(memoryDb.amiResearchReports || {})
      .filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  static saveAmiResearch(report: AmiResearchReport): AmiResearchReport {
    if (!memoryDb.amiResearchReports) memoryDb.amiResearchReports = {};
    memoryDb.amiResearchReports[report.id] = report;
    saveDbToDisk();
    void persistDomainRecordToSql('ami_research', report.id, report.userId, report as unknown as Record<string, any>);
    return report;
  }

  static deleteAmiResearch(userId: string, reportId: string): boolean {
    const existing = memoryDb.amiResearchReports?.[reportId];
    if (!existing || existing.userId !== userId) return false;
    delete memoryDb.amiResearchReports[reportId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('ami_research', reportId);
    return true;
  }

  static listAmiWorkflows(userId: string): AmiWorkflowPlan[] {
    return Object.values(memoryDb.amiWorkflows || {})
      .filter((w) => w.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  static saveAmiWorkflow(workflow: AmiWorkflowPlan): AmiWorkflowPlan {
    if (!memoryDb.amiWorkflows) memoryDb.amiWorkflows = {};
    memoryDb.amiWorkflows[workflow.id] = workflow;
    saveDbToDisk();
    void persistDomainRecordToSql('ami_workflow', workflow.id, workflow.userId, workflow as unknown as Record<string, any>);
    return workflow;
  }

  static deleteAmiWorkflow(userId: string, workflowId: string): boolean {
    const existing = memoryDb.amiWorkflows?.[workflowId];
    if (!existing || existing.userId !== userId) return false;
    delete memoryDb.amiWorkflows[workflowId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('ami_workflow', workflowId);
    return true;
  }

  // ==================== ACHIEVERS RPG DOMAIN STORAGE ====================

  static getAchieversProfile(userId: string): AchieversProfileState | null {
    return memoryDb.achieversUsers?.[userId] || null;
  }

  static saveAchieversProfile(profile: AchieversProfileState): AchieversProfileState {
    if (!memoryDb.achieversUsers) memoryDb.achieversUsers = {};
    memoryDb.achieversUsers[profile.userId] = profile;
    saveDbToDisk();
    void persistDomainRecordToSql('achievers_user', profile.userId, profile.userId, profile as unknown as Record<string, any>);
    return profile;
  }

  static listAchieversProfiles(): AchieversProfileState[] {
    return Object.values(memoryDb.achieversUsers || {});
  }

  static getAchieversGlobal(seasonId = 'season1'): AchieversGlobalState | null {
    return memoryDb.achieversGlobal?.[seasonId] || null;
  }

  static saveAchieversGlobal(globalState: AchieversGlobalState): AchieversGlobalState {
    if (!memoryDb.achieversGlobal) memoryDb.achieversGlobal = {};
    memoryDb.achieversGlobal[globalState.seasonId] = globalState;
    saveDbToDisk();
    void persistDomainRecordToSql('achievers_global', globalState.seasonId, null, globalState as unknown as Record<string, any>);
    return globalState;
  }

  // ==================== PERSONALIZATION & GAMIFICATION EXTRAS ====================

  static listSavedNotes(userId: string): SavedNote[] {
    return Object.values(memoryDb.savedNotes || {})
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
  }

  static saveNote(note: SavedNote): SavedNote {
    if (!memoryDb.savedNotes) memoryDb.savedNotes = {};
    memoryDb.savedNotes[note.id] = note;
    saveDbToDisk();
    void persistDomainRecordToSql('saved_note', note.id, note.userId, note as unknown as Record<string, any>);
    return note;
  }

  static deleteNote(userId: string, noteId: string): boolean {
    const existing = memoryDb.savedNotes?.[noteId];
    if (!existing || existing.userId !== userId) return false;
    delete memoryDb.savedNotes[noteId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('saved_note', noteId);
    return true;
  }

  static listSavedFlashcards(userId: string): SavedFlashcard[] {
    return Object.values(memoryDb.savedFlashcards || {})
      .filter((c) => c.userId === userId)
      .sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime());
  }

  static saveFlashcard(card: SavedFlashcard): SavedFlashcard {
    if (!memoryDb.savedFlashcards) memoryDb.savedFlashcards = {};
    memoryDb.savedFlashcards[card.id] = card;
    saveDbToDisk();
    void persistDomainRecordToSql('saved_flashcard', card.id, card.userId, card as unknown as Record<string, any>);
    return card;
  }

  static reviewFlashcard(userId: string, cardId: string, quality: number): SavedFlashcard | null {
    if (!Number.isFinite(quality) || quality < 0 || quality > 5) {
      throw new Error('Quality rating must be a finite number between 0 and 5.');
    }
    const existing = memoryDb.savedFlashcards?.[cardId];
    if (!existing || existing.userId !== userId) return null;

    const q = Math.min(5, Math.max(0, Math.round(quality)));
    let repetitions = existing.repetitions || 0;
    let intervalDays = existing.intervalDays || 1;
    let easeFactor = existing.easeFactor || 2.5;

    if (q < 3) {
      repetitions = 0;
      intervalDays = 1;
    } else {
      if (repetitions === 0) intervalDays = 1;
      else if (repetitions === 1) intervalDays = 6;
      else intervalDays = Math.round(intervalDays * easeFactor);
      repetitions += 1;
      easeFactor = Math.max(1.3, +(easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2));
    }

    const now = new Date();
    const nextReview = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000).toISOString();
    const updated: SavedFlashcard = {
      ...existing,
      repetitions,
      intervalDays,
      easeFactor,
      lastReviewedAt: now.toISOString(),
      nextReviewAt: nextReview,
    };

    memoryDb.savedFlashcards[cardId] = updated;
    saveDbToDisk();
    void persistDomainRecordToSql('saved_flashcard', updated.id, updated.userId, updated as unknown as Record<string, any>);
    return updated;
  }

  static deleteFlashcard(userId: string, cardId: string): boolean {
    const existing = memoryDb.savedFlashcards?.[cardId];
    if (!existing || existing.userId !== userId) return false;
    delete memoryDb.savedFlashcards[cardId];
    saveDbToDisk();
    void deleteDomainRecordFromSql('saved_flashcard', cardId);
    return true;
  }

  static getGamificationExtras(userId: string): UserGamificationExtras {
    if (!memoryDb.gamificationExtras) memoryDb.gamificationExtras = {};
    const existing = memoryDb.gamificationExtras[userId];
    if (existing) return existing;

    const created: UserGamificationExtras = {
      userId,
      selectedAvatarId: 'avatar-scholar',
      selectedThemeId: 'theme-default',
      claimedMissionKeys: [],
      unlockedBadgeIds: [],
      survivalBestStreak: 0,
      completedChapterBosses: [],
      mysteryCompletedDates: [],
      studyMinutesLogged: 0,
      updatedAt: new Date().toISOString(),
    };
    memoryDb.gamificationExtras[userId] = created;
    return created;
  }

  static saveGamificationExtras(extras: UserGamificationExtras): UserGamificationExtras {
    if (!memoryDb.gamificationExtras) memoryDb.gamificationExtras = {};
    extras.updatedAt = new Date().toISOString();
    memoryDb.gamificationExtras[extras.userId] = extras;
    saveDbToDisk();
    void persistDomainRecordToSql('gamification_extras', extras.userId, extras.userId, extras as unknown as Record<string, any>);
    return extras;
  }

  static getLearningContest(contestId: string): LearningContestRecord | null {
    return memoryDb.learningContests?.[contestId] || null;
  }

  static getActiveLearningContestForUser(userId: string): LearningContestRecord | null {
    return Object.values(memoryDb.learningContests || {})
      .filter((record) => record.userId === userId && record.status === 'active')
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0] || null;
  }

  static async saveLearningContest(record: LearningContestRecord): Promise<void> {
    if (!memoryDb.learningContests) memoryDb.learningContests = {};
    memoryDb.learningContests[record.contestId] = record;
    saveDbToDisk();
    await persistDomainRecordToSql('learning_contest', record.contestId, record.userId, record as unknown as Record<string, any>);
  }

  static async deleteLearningContest(contestId: string): Promise<void> {
    if (memoryDb.learningContests) delete memoryDb.learningContests[contestId];
    saveDbToDisk();
    await deleteDomainRecordFromSql('learning_contest', contestId);
  }

  // ==================== AI COST GOVERNANCE, CREDITS, CACHE & BANK ====================

  static getUserById(userId: string): UserAccount | null {
    return this.findUserById(userId);
  }

  static addAuditLog(entry: {
    category: AuditLogEntry['category'];
    action: string;
    details: string;
    status?: AuditLogEntry['status'];
    userId?: string;
    metadata?: Record<string, any>;
  }): AuditLogEntry {
    return this.logEvent(
      entry.category,
      entry.action,
      entry.details,
      entry.status || 'INFO',
      entry.userId,
      entry.metadata
    );
  }

  static getStoredAiCostConfig(): AiCostConfigState | null {
    return memoryDb.aiCostConfig || null;
  }

  static saveAiCostConfig(config: AiCostConfigState): AiCostConfigState {
    memoryDb.aiCostConfig = config;
    saveDbToDisk();
    void persistDomainRecordToSql('ai_cost_config', 'global', undefined, config as unknown as Record<string, any>);
    return config;
  }

  static saveStoredAiCostConfig(config: AiCostConfigState): AiCostConfigState {
    return this.saveAiCostConfig(config);
  }

  static listAiUsageRecords(userId?: string): AiUsageRecord[] {
    const records = memoryDb.aiUsageRecords || [];
    if (!userId) return records;
    return records.filter((r) => r.userId === userId);
  }

  static appendAiUsageRecord(record: AiUsageRecord): AiUsageRecord {
    if (!memoryDb.aiUsageRecords) memoryDb.aiUsageRecords = [];
    memoryDb.aiUsageRecords.unshift(record);
    if (memoryDb.aiUsageRecords.length > 5000) {
      memoryDb.aiUsageRecords.length = 5000;
    }
    saveDbToDisk();
    void persistDomainRecordToSql('ai_usage_record', record.id, record.userId, record as unknown as Record<string, any>);
    return record;
  }

  static getAiCreditAccount(userId: string): AiCreditAccount | null {
    return memoryDb.aiCreditAccounts?.[userId] || null;
  }

  static listAllAiCreditAccounts(): AiCreditAccount[] {
    return Object.values(memoryDb.aiCreditAccounts || {});
  }

  static saveAiCreditAccount(account: AiCreditAccount): AiCreditAccount {
    if (!memoryDb.aiCreditAccounts) memoryDb.aiCreditAccounts = {};
    memoryDb.aiCreditAccounts[account.userId] = account;
    saveDbToDisk();
    void persistDomainRecordToSql('ai_credit_account', account.userId, account.userId, account as unknown as Record<string, any>);
    return account;
  }

  static listAiCreditTransactions(userId?: string, limit = 100): AiCreditTransaction[] {
    const all = memoryDb.aiCreditTransactions || [];
    const filtered = userId ? all.filter((t) => t.userId === userId) : all;
    return filtered.slice(0, limit);
  }

  static findAiCreditTxByIdempotency(userId: string, idempotencyKey: string): AiCreditTransaction | undefined {
    if (!idempotencyKey) return undefined;
    return (memoryDb.aiCreditTransactions || []).find(
      (t) => t.userId === userId && t.idempotencyKey === idempotencyKey
    );
  }

  static appendAiCreditTransaction(tx: AiCreditTransaction): AiCreditTransaction {
    if (!memoryDb.aiCreditTransactions) memoryDb.aiCreditTransactions = [];
    memoryDb.aiCreditTransactions.unshift(tx);
    if (memoryDb.aiCreditTransactions.length > 5000) {
      memoryDb.aiCreditTransactions.length = 5000;
    }
    saveDbToDisk();
    void persistDomainRecordToSql('ai_credit_tx', tx.id, tx.userId, tx as unknown as Record<string, any>);
    return tx;
  }

  static getAiResponseCacheEntry(key: string): AiPersistentCacheEntry | null {
    return memoryDb.aiResponseCache?.[key] || null;
  }

  static listAiResponseCacheEntries(): AiPersistentCacheEntry[] {
    return Object.values(memoryDb.aiResponseCache || {});
  }

  static getAiResponseCacheEntries(): AiPersistentCacheEntry[] {
    return this.listAiResponseCacheEntries();
  }

  static saveAiResponseCacheEntry(entry: AiPersistentCacheEntry, maxEntries = 1200): AiPersistentCacheEntry {
    if (!memoryDb.aiResponseCache) memoryDb.aiResponseCache = {};
    const limit = Math.max(50, Math.round(maxEntries || 1200));
    const keys = Object.keys(memoryDb.aiResponseCache);
    if (keys.length >= limit && !memoryDb.aiResponseCache[entry.key]) {
      const oldest = Object.values(memoryDb.aiResponseCache).sort(
        (a, b) => (a.lastHitAt ?? a.lastAccessedAt ?? 0) - (b.lastHitAt ?? b.lastAccessedAt ?? 0)
      )[0];
      if (oldest) {
        delete memoryDb.aiResponseCache[oldest.key];
        void deleteDomainRecordFromSql('ai_response_cache', oldest.key);
      }
    }
    memoryDb.aiResponseCache[entry.key] = entry;
    saveDbToDisk();
    void persistDomainRecordToSql('ai_response_cache', entry.key, entry.userScope, entry as unknown as Record<string, any>);
    return entry;
  }

  static deleteAiResponseCacheEntry(key: string): boolean {
    if (!memoryDb.aiResponseCache || !memoryDb.aiResponseCache[key]) return false;
    delete memoryDb.aiResponseCache[key];
    saveDbToDisk();
    void deleteDomainRecordFromSql('ai_response_cache', key);
    return true;
  }

  static clearAiResponseCache(): number {
    const entries = Object.keys(memoryDb.aiResponseCache || {});
    memoryDb.aiResponseCache = {};
    saveDbToDisk();
    for (const key of entries) {
      void deleteDomainRecordFromSql('ai_response_cache', key);
    }
    return entries.length;
  }

  static listAiQuestionBank(): ReusableQuestionEntry[] {
    return Object.values(memoryDb.aiQuestionBank || {});
  }

  static saveAiQuestionBankItem(item: ReusableQuestionEntry): ReusableQuestionEntry {
    if (!memoryDb.aiQuestionBank) memoryDb.aiQuestionBank = {};
    memoryDb.aiQuestionBank[item.id] = item;
    saveDbToDisk();
    void persistDomainRecordToSql('ai_question_bank', item.id, undefined, item as unknown as Record<string, any>);
    return item;
  }

  static saveAiQuestionBankBatch(items: ReusableQuestionEntry[]): ReusableQuestionEntry[] {
    if (!memoryDb.aiQuestionBank) memoryDb.aiQuestionBank = {};
    for (const item of items) {
      memoryDb.aiQuestionBank[item.id] = item;
      void persistDomainRecordToSql('ai_question_bank', item.id, undefined, item as unknown as Record<string, any>);
    }
    saveDbToDisk();
    return items;
  }
}

