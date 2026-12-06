export type AiModelTier = 'lite' | 'standard' | 'advanced' | 'vision' | 'transcribe' | 'live';

export type AiFeatureKey =
  | 'ai_chat'
  | 'ai_teacher'
  | 'ai_doubt_solver'
  | 'ai_quiz_generate'
  | 'ai_quiz_generator'
  | 'ai_notes_maker'
  | 'ai_revision_assistant'
  | 'ai_test_evaluator'
  | 'copilot_chat'
  | 'copilot_hint'
  | 'creator_generate'
  | 'planner_ai'
  | 'planner_topics'
  | 'socratic_hint'
  | 'ami_chat'
  | 'ami_research'
  | 'ami_vision'
  | 'ami_simulate'
  | 'ami_workflow'
  | 'ami_brief'
  | 'ami_memory_summary'
  | 'ami_transcribe'
  | 'ami_live'
  | 'achievers_ai'
  | 'achievers_mentor'
  | 'achievers_quiz'
  | 'achievers_weekly_exam'
  | 'achievers_code'
  | 'achievers_vision'
  | 'achievers_workout'
  | 'achievers_goals'
  | 'achievers_flashcards'
  | 'question_bank_batch'
  | 'other';

export type AiFeatureName = AiFeatureKey;

export interface AiModelPricingEntry {
  inputUsdPer1M: number;
  outputUsdPer1M: number;
}

export interface AiTokenBudget {
  tier?: AiModelTier;
  creditCost?: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  maxHistoryTurns: number;
  summaryTriggerTurns: number;
  cacheable?: boolean;
  semanticCache?: boolean;
}

export interface AiTierUsageLimit {
  dailyRequests: number;
  monthlyRequests: number;
  dailyUsdCap: number;
  monthlyUsdCap: number;
}

export interface AiCostConfigState {
  models: {
    lite: string;
    standard: string;
    advanced: string;
    vision: string;
    transcribe: string;
    live: string;
  };
  fallbackCascades: Record<'lite' | 'standard' | 'advanced' | 'vision' | 'transcribe', string[]>;
  pricingPer1MTokens: Record<string, AiModelPricingEntry>;
  features: Record<string, AiTokenBudget>;
  featureBudgets: Record<string, AiTokenBudget>;
  limits: {
    dailySpendLimitUsd: number;
    monthlySpendLimitUsd: number;
    dailyRequestLimitByTier: Record<'free' | 'pro' | 'super' | 'admin', number>;
    monthlyRequestLimitByTier: Record<'free' | 'pro' | 'super' | 'admin', number>;
    dailyUsdCapByTier: Record<'free' | 'pro' | 'super' | 'admin', number>;
    monthlyUsdCapByTier: Record<'free' | 'pro' | 'super' | 'admin', number>;
  };
  tierLimits: Record<'free' | 'pro' | 'super' | 'admin', AiTierUsageLimit>;
  credits: {
    initialGrantByTier: Record<'free' | 'pro' | 'super' | 'admin', number>;
    dailyGrantByTier: Record<'free' | 'pro' | 'super' | 'admin', number>;
  };
  creditsPerDayByTier: Record<'free' | 'pro' | 'super' | 'admin', number>;
  featureCreditCosts: Record<string, number>;
  cache: {
    enabled: boolean;
    semanticEnabled: boolean;
    semanticThreshold: number;
    semanticSimilarityThreshold: number;
    ttlMs: number;
    ttlSeconds: number;
    maxEntries: number;
  };
  questionBank: {
    enabled: boolean;
    batchGenerationSize: number;
  };
  alerts: {
    dailySpendAlertUsd: number;
    monthlySpendAlertUsd: number;
    dailySpendWarnUsd: number;
    dailySpendCriticalUsd: number;
    monthlySpendWarnUsd: number;
    monthlySpendCriticalUsd: number;
  };
  updatedAt: string;
}

export type AiCostConfig = AiCostConfigState;

export interface AiUsageRecord {
  id: string;
  userId: string;
  feature: AiFeatureKey;
  model: string;
  tier: AiModelTier;
  inputTokens: number;
  outputTokens: number;
  tokensSaved?: number;
  estimatedCostUsd: number;
  cached: boolean;
  cacheMatchType?: 'exact' | 'semantic' | 'faq' | 'question_bank' | 'none';
  cacheLayer?: 'exact' | 'semantic' | 'faq' | 'question_bank' | 'none';
  questionBankHit?: boolean;
  creditsCharged: number;
  latencyMs: number;
  success?: boolean;
  errorCode?: string;
  timestamp: string;
}

export interface AiCreditAccount {
  userId: string;
  balance: number;
  tier: string;
  lifetimeUsed: number;
  lifetimeGranted: number;
  lastRefillDate: string;
  updatedAt: string;
}

export interface AiCreditTransaction {
  id: string;
  userId: string;
  amount: number;
  balanceAfter: number;
  reason: string;
  feature?: string;
  idempotencyKey?: string;
  createdBy?: string;
  timestamp: string;
}

export interface AiUserCreditsSummary {
  userId: string;
  balance: number;
  tier: 'free' | 'pro' | 'super' | 'admin';
  dailyRequestsUsed: number;
  dailyRequestLimit: number;
  dailyRequestsLimit: number;
  monthlyRequestsUsed: number;
  monthlyRequestLimit: number;
  monthlyRequestsLimit: number;
  dailySpendUsd: number;
  dailySpendCapUsd: number;
  monthlySpendUsd: number;
  monthlySpendCapUsd: number;
  totalEarned: number;
  totalSpent: number;
  lifetimeUsed: number;
  lifetimeGranted: number;
  transactions: AiCreditTransaction[];
}

export interface AiCachedResponseContextMeta {
  feature: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  difficulty?: string;
  mode?: string;
  questionType?: string;
  outputFormat?: string;
  count?: number;
  isPrivate?: boolean;
  userId?: string;
}

export interface AiPersistentCacheEntry {
  key: string;
  feature: string;
  normalizedPrompt: string;
  keywords: string[];
  scope?: AiCachedResponseContextMeta;
  scopeKey?: string;
  contextHash: string;
  contextMeta: AiCachedResponseContextMeta;
  userScope: string; // 'public' | userId
  responseText: string;
  responseMeta?: Record<string, any>;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  hits: number;
  hitCount: number;
  isFaq: boolean;
  createdAt: number;
  expiresAt: number;
  lastHitAt: number;
  lastAccessedAt: number;
}

export type AiCachedResponseEntry = AiPersistentCacheEntry;

export type ReusableQuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'fill_in_blank'
  | 'match';

export interface ReusableQuestionEntry {
  id: string;
  subject: string;
  subjectId?: string;
  chapter: string;
  topic: string;
  topicId?: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  questionType: ReusableQuestionType;
  questionText: string;
  options: string[];
  correctAnswer: string;
  pairs?: Array<{ left: string; right: string }>;
  matchPairs?: Array<{ left: string; right: string }>;
  explanation: string;
  tags: string[];
  source: 'master_bank' | 'ai_batch' | 'admin_seed';
  createdByAi?: boolean;
  createdByUserId?: string;
  createdAt: string;
  usageCount: number;
}

export type ReusableQuestionRecord = ReusableQuestionEntry;

export interface AiSpendAlert {
  id: string;
  severity: 'warning' | 'critical';
  title: string;
  message: string;
  currentValueUsd: number;
  thresholdUsd: number;
  period: 'daily' | 'monthly';
}

export interface AdminAiCostDashboard {
  summary: {
    totalSpendUsd: number;
    totalSavedUsd: number;
    dailySpendUsd: number;
    monthlySpendUsd: number;
    totalRequests: number;
    aiRequests: number;
    activeUsers: number;
    avgCostPerUserUsd: number;
    cacheHits: number;
    cacheHitRatePct: number;
    questionBankHits: number;
    questionBankSize: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalTokensSaved: number;
  };
  cacheBreakdown: {
    exactHits: number;
    semanticHits: number;
    faqHits: number;
    questionBankHits: number;
    persistentEntries: number;
    redisActive: boolean;
  };
  dailySeries: Array<{
    date: string;
    spendUsd: number;
    savedUsd: number;
    requests: number;
    cacheHits: number;
  }>;
  byFeature: Array<{
    feature: string;
    requests: number;
    cacheHits: number;
    inputTokens: number;
    outputTokens: number;
    spendUsd: number;
    creditsCharged: number;
  }>;
  byModel: Array<{
    model: string;
    tier: AiModelTier;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    spendUsd: number;
    sharePct: number;
  }>;
  mostExpensiveOperations: Array<{
    id: string;
    feature: string;
    model: string;
    userId: string;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
    timestamp: string;
  }>;
  topUsers: Array<{
    userId: string;
    displayName?: string;
    email?: string;
    requests: number;
    spendUsd: number;
    creditBalance: number;
  }>;
  questionBankStats: {
    curatedCount: number;
    generatedCount: number;
    totalCount: number;
    bySubject: Record<string, number>;
    byType: Record<string, number>;
    totalReuses: number;
  };
  alerts: AiSpendAlert[];
  config: AiCostConfigState;
}
