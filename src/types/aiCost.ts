export type AiModelTier = 'lite' | 'standard' | 'advanced' | 'vision' | 'transcribe' | 'live';

export type AiFeatureName =
  | 'ai_teacher'
  | 'ai_doubt_solver'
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

export interface AiModelPricingEntry {
  inputUsdPer1M: number;
  outputUsdPer1M: number;
}

export interface AiTokenBudget {
  maxInputTokens: number;
  maxOutputTokens: number;
  maxHistoryTurns: number;
  summaryTriggerTurns: number;
}

export interface AiTierUsageLimit {
  dailyRequests: number;
  monthlyRequests: number;
  dailyUsdCap: number;
  monthlyUsdCap: number;
}

export interface AiCostConfig {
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
  featureBudgets: Record<string, AiTokenBudget>;
  tierLimits: Record<'free' | 'pro' | 'super' | 'admin', AiTierUsageLimit>;
  creditsPerDayByTier: Record<'free' | 'pro' | 'super' | 'admin', number>;
  featureCreditCosts: Record<string, number>;
  cache: {
    enabled: boolean;
    semanticEnabled: boolean;
    semanticSimilarityThreshold: number;
    ttlSeconds: number;
    maxEntries: number;
  };
  questionBank: {
    enabled: boolean;
    batchGenerationSize: number;
  };
  alerts: {
    dailySpendWarnUsd: number;
    dailySpendCriticalUsd: number;
    monthlySpendWarnUsd: number;
    monthlySpendCriticalUsd: number;
  };
  updatedAt: string;
}

export interface AiUsageRecord {
  id: string;
  userId: string;
  feature: AiFeatureName;
  model: string;
  tier: AiModelTier;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  cached: boolean;
  cacheMatchType?: 'exact' | 'semantic' | 'faq' | 'question_bank' | 'none';
  questionBankHit?: boolean;
  creditsCharged: number;
  latencyMs: number;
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
}

export interface AiCachedResponseEntry {
  key: string;
  feature: string;
  normalizedPrompt: string;
  keywords: string[];
  contextHash: string;
  contextMeta: AiCachedResponseContextMeta;
  userScope: string; // 'public' | userId
  responseText: string;
  responseMeta?: Record<string, any>;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  hitCount: number;
  isFaq: boolean;
  createdAt: number;
  expiresAt: number;
  lastAccessedAt: number;
}

export type ReusableQuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'fill_in_blank'
  | 'match';

export interface ReusableQuestionRecord {
  id: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  questionType: ReusableQuestionType;
  questionText: string;
  options: string[];
  correctAnswer: string;
  pairs?: Array<{ left: string; right: string }>;
  explanation: string;
  tags: string[];
  source: 'master_bank' | 'ai_batch' | 'admin_seed';
  createdAt: string;
  usageCount: number;
}

export interface AiSpendAlert {
  id: string;
  severity: 'warning' | 'critical';
  title: string;
  message: string;
  currentValueUsd: number;
  thresholdUsd: number;
  period: 'daily' | 'monthly';
}

export interface AdminAiDashboardMetrics {
  totals: {
    totalExpenditureUsd: number;
    dailyExpenditureUsd: number;
    monthlyExpenditureUsd: number;
    totalRequests: number;
    aiRequests: number;
    cacheHits: number;
    questionBankHits: number;
    cacheHitRatePercent: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    avgCostPerActiveUserUsd: number;
    activeUsersCount: number;
    estimatedCostSavedUsd: number;
  };
  costPerFeature: Array<{
    feature: string;
    requests: number;
    cacheHits: number;
    inputTokens: number;
    outputTokens: number;
    costUsd: number;
    creditsCharged: number;
  }>;
  modelDistribution: Array<{
    model: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    costUsd: number;
    sharePercent: number;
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
  dailySpendTrend: Array<{
    date: string;
    costUsd: number;
    requests: number;
    cacheHits: number;
  }>;
  cacheStats: {
    entriesCount: number;
    exactHits: number;
    semanticHits: number;
    faqHits: number;
    questionBankReuseCount: number;
    redisConnected: boolean;
  };
  questionBankStats: {
    totalQuestions: number;
    bySubject: Record<string, number>;
    byType: Record<string, number>;
    totalReuses: number;
  };
  alerts: AiSpendAlert[];
  config: AiCostConfig;
}
