import { Database } from '../db';
import type {
  AiCostConfigState,
  AiModelPricingEntry,
  AiModelTier,
  AiTokenBudget,
} from '../../src/types/aiCost';

const DEPRECATED_MODEL_RE =
  /^(?:gemini-(?:1\.5|2\.0|2\.5)|gemini-flash-latest$|gemini-pro$|gemini-3\.8-live$)/i;

export function normalizeActiveModel(
  raw: string | undefined,
  tier: AiModelTier
): string {
  const trimmed = String(raw || '').trim();
  const fallbackByTier: Record<AiModelTier, string> = {
    lite: 'gemini-3.1-flash-lite',
    standard: 'gemini-4-hydrogen',
    advanced: 'gemini-4-hydrogen',
    vision: 'gemini-4-hydrogen',
    transcribe: 'gemini-3.5-transcribe',
    live: 'gemini-4-live',
  };
  if (!trimmed || DEPRECATED_MODEL_RE.test(trimmed)) {
    return fallbackByTier[tier] || 'gemini-4-hydrogen';
  }
  return trimmed;
}

export function buildDefaultAiCostConfig(): AiCostConfigState {
  const lite = normalizeActiveModel(process.env.AI_MODEL_LITE, 'lite');
  const standard = normalizeActiveModel(
    process.env.AI_MODEL_STANDARD || process.env.COPILOT_MODEL,
    'standard'
  );
  const advanced = normalizeActiveModel(
    process.env.AI_MODEL_ADVANCED || process.env.COPILOT_REASONING_MODEL,
    'advanced'
  );
  const vision = normalizeActiveModel(
    process.env.AI_MODEL_VISION || process.env.COPILOT_VISION_MODEL || process.env.COPILOT_MODEL,
    'vision'
  );
  const transcribe = normalizeActiveModel(process.env.AI_MODEL_TRANSCRIBE, 'transcribe');
  const live = normalizeActiveModel(process.env.AI_MODEL_LIVE, 'live');

  const pricingPer1MTokens: Record<string, AiModelPricingEntry> = {
    'gemini-3.1-flash-lite': { inputUsdPer1M: 0.1, outputUsdPer1M: 0.4 },
    'gemini-4-hydrogen': { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
    'gemini-3.5-transcribe': { inputUsdPer1M: 0.15, outputUsdPer1M: 0.6 },
    'gemini-4-live': { inputUsdPer1M: 0.35, outputUsdPer1M: 1.5 },
    // Retained strictly for historical usage-record USD lookup:
    'gemini-2.5-flash-lite': { inputUsdPer1M: 0.1, outputUsdPer1M: 0.4 },
    [lite]: { inputUsdPer1M: 0.1, outputUsdPer1M: 0.4 },
    [standard]: { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
    [advanced]: { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
    [vision]: { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
    [transcribe]: { inputUsdPer1M: 0.15, outputUsdPer1M: 0.6 },
    [live]: { inputUsdPer1M: 0.35, outputUsdPer1M: 1.5 },
  };

  const features: Record<string, AiTokenBudget> = {
    ai_chat: { tier: 'lite', creditCost: 1, maxInputTokens: 1200, maxOutputTokens: 1600, maxHistoryTurns: 4, summaryTriggerTurns: 6, cacheable: true, semanticCache: true },
    ai_teacher: { tier: 'standard', creditCost: 2, maxInputTokens: 1000, maxOutputTokens: 2400, maxHistoryTurns: 4, summaryTriggerTurns: 6, cacheable: true, semanticCache: true },
    ai_doubt_solver: { tier: 'lite', creditCost: 1, maxInputTokens: 1200, maxOutputTokens: 1600, maxHistoryTurns: 6, summaryTriggerTurns: 8, cacheable: true, semanticCache: true },
    ai_quiz_generate: { tier: 'standard', creditCost: 3, maxInputTokens: 1000, maxOutputTokens: 2800, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: true },
    ai_quiz_generator: { tier: 'standard', creditCost: 3, maxInputTokens: 1000, maxOutputTokens: 2800, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: true },
    ai_notes_maker: { tier: 'standard', creditCost: 2, maxInputTokens: 2800, maxOutputTokens: 2800, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: true },
    ai_revision_assistant: { tier: 'standard', creditCost: 2, maxInputTokens: 1400, maxOutputTokens: 2800, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: false },
    ai_test_evaluator: { tier: 'standard', creditCost: 2, maxInputTokens: 2200, maxOutputTokens: 2200, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: false },
    copilot_chat: { tier: 'standard', creditCost: 2, maxInputTokens: 2200, maxOutputTokens: 2200, maxHistoryTurns: 6, summaryTriggerTurns: 8, cacheable: true, semanticCache: true },
    copilot_hint: { tier: 'lite', creditCost: 1, maxInputTokens: 900, maxOutputTokens: 900, maxHistoryTurns: 4, summaryTriggerTurns: 6, cacheable: true, semanticCache: true },
    creator_generate: { tier: 'standard', creditCost: 3, maxInputTokens: 3200, maxOutputTokens: 4096, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: false },
    planner_ai: { tier: 'standard', creditCost: 3, maxInputTokens: 2200, maxOutputTokens: 2800, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: false },
    planner_topics: { tier: 'lite', creditCost: 1, maxInputTokens: 900, maxOutputTokens: 1600, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: true },
    socratic_hint: { tier: 'lite', creditCost: 1, maxInputTokens: 650, maxOutputTokens: 700, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: true },
    ami_chat: { tier: 'standard', creditCost: 2, maxInputTokens: 2600, maxOutputTokens: 2200, maxHistoryTurns: 6, summaryTriggerTurns: 8, cacheable: false, semanticCache: false },
    ami_research: { tier: 'advanced', creditCost: 4, maxInputTokens: 2400, maxOutputTokens: 3200, maxHistoryTurns: 4, summaryTriggerTurns: 6, cacheable: true, semanticCache: false },
    ami_vision: { tier: 'vision', creditCost: 3, maxInputTokens: 2400, maxOutputTokens: 2200, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: false, semanticCache: false },
    ami_simulate: { tier: 'advanced', creditCost: 3, maxInputTokens: 1800, maxOutputTokens: 2200, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: false },
    ami_workflow: { tier: 'standard', creditCost: 2, maxInputTokens: 1600, maxOutputTokens: 2000, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: false, semanticCache: false },
    ami_brief: { tier: 'lite', creditCost: 1, maxInputTokens: 1200, maxOutputTokens: 1400, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: false, semanticCache: false },
    ami_memory_summary: { tier: 'lite', creditCost: 1, maxInputTokens: 1400, maxOutputTokens: 900, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: false, semanticCache: false },
    ami_transcribe: { tier: 'transcribe', creditCost: 2, maxInputTokens: 1000, maxOutputTokens: 1000, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: false, semanticCache: false },
    ami_live: { tier: 'live', creditCost: 3, maxInputTokens: 1200, maxOutputTokens: 1000, maxHistoryTurns: 6, summaryTriggerTurns: 8, cacheable: false, semanticCache: false },
    achievers_ai: { tier: 'standard', creditCost: 2, maxInputTokens: 1400, maxOutputTokens: 2200, maxHistoryTurns: 4, summaryTriggerTurns: 6, cacheable: true, semanticCache: false },
    achievers_mentor: { tier: 'lite', creditCost: 1, maxInputTokens: 1000, maxOutputTokens: 900, maxHistoryTurns: 6, summaryTriggerTurns: 8, cacheable: true, semanticCache: false },
    achievers_quiz: { tier: 'standard', creditCost: 2, maxInputTokens: 900, maxOutputTokens: 1800, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: true },
    achievers_weekly_exam: { tier: 'standard', creditCost: 5, maxInputTokens: 1000, maxOutputTokens: 16384, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: false, semanticCache: false },
    achievers_code: { tier: 'standard', creditCost: 2, maxInputTokens: 1500, maxOutputTokens: 1800, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: false },
    achievers_vision: { tier: 'vision', creditCost: 3, maxInputTokens: 1800, maxOutputTokens: 1800, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: false, semanticCache: false },
    achievers_workout: { tier: 'lite', creditCost: 1, maxInputTokens: 800, maxOutputTokens: 1400, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: false },
    achievers_goals: { tier: 'lite', creditCost: 1, maxInputTokens: 600, maxOutputTokens: 1000, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: false },
    achievers_flashcards: { tier: 'lite', creditCost: 2, maxInputTokens: 700, maxOutputTokens: 1400, maxHistoryTurns: 2, summaryTriggerTurns: 4, cacheable: true, semanticCache: true },
    question_bank_batch: { tier: 'standard', creditCost: 3, maxInputTokens: 900, maxOutputTokens: 2800, maxHistoryTurns: 1, summaryTriggerTurns: 2, cacheable: false, semanticCache: false },
    default: { tier: 'standard', creditCost: 1, maxInputTokens: 1500, maxOutputTokens: 1800, maxHistoryTurns: 4, summaryTriggerTurns: 6, cacheable: true, semanticCache: false },
  };

  const parseNonNegativeEnvNumber = (raw: string | undefined, fallback: number): number => {
    if (raw === undefined || raw.trim() === '') return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  };

  const freeDailyReq = parseNonNegativeEnvNumber(process.env.AI_FREE_DAILY_REQUESTS, 40);
  const freeMonthlyReq = parseNonNegativeEnvNumber(process.env.AI_FREE_MONTHLY_REQUESTS, 600);
  const freeDailyUsd = parseNonNegativeEnvNumber(process.env.AI_FREE_DAILY_USD_CAP, 0.25);
  const freeMonthlyUsd = parseNonNegativeEnvNumber(process.env.AI_FREE_MONTHLY_USD_CAP, 3.0);

  const proDailyReq = parseNonNegativeEnvNumber(process.env.AI_PRO_DAILY_REQUESTS, 200);
  const proMonthlyReq = parseNonNegativeEnvNumber(process.env.AI_PRO_MONTHLY_REQUESTS, 3500);
  const proDailyUsd = parseNonNegativeEnvNumber(process.env.AI_PRO_DAILY_USD_CAP, 2.0);
  const proMonthlyUsd = parseNonNegativeEnvNumber(process.env.AI_PRO_MONTHLY_USD_CAP, 25.0);

  const superDailyReq = parseNonNegativeEnvNumber(process.env.AI_SUPER_DAILY_REQUESTS, 800);
  const superMonthlyReq = parseNonNegativeEnvNumber(process.env.AI_SUPER_MONTHLY_REQUESTS, 15000);
  const superDailyUsd = parseNonNegativeEnvNumber(process.env.AI_SUPER_DAILY_USD_CAP, 8.0);
  const superMonthlyUsd = parseNonNegativeEnvNumber(process.env.AI_SUPER_MONTHLY_USD_CAP, 100.0);

  const dailySpendLimitUsd = parseNonNegativeEnvNumber(process.env.AI_GLOBAL_DAILY_SPEND_LIMIT_USD, 25.0);
  const monthlySpendLimitUsd = parseNonNegativeEnvNumber(process.env.AI_GLOBAL_MONTHLY_SPEND_LIMIT_USD, 400.0);

  const creditsPerDayByTier = {
    free: 25,
    pro: 250,
    super: 1500,
    admin: 5000,
  };

  const featureCreditCosts: Record<string, number> = {
    socratic_hint: 1,
    copilot_hint: 1,
    ai_chat: 1,
    ai_doubt_solver: 1,
    ai_teacher: 2,
    ai_notes_maker: 2,
    ai_quiz_generate: 3,
    ai_quiz_generator: 3,
    ai_revision_assistant: 2,
    ai_test_evaluator: 2,
    copilot_chat: 2,
    creator_generate: 3,
    planner_ai: 3,
    planner_topics: 1,
    ami_chat: 2,
    ami_research: 4,
    ami_vision: 3,
    ami_simulate: 3,
    ami_workflow: 2,
    ami_brief: 1,
    ami_memory_summary: 1,
    ami_transcribe: 2,
    ami_live: 3,
    achievers_ai: 2,
    achievers_mentor: 1,
    achievers_quiz: 2,
    achievers_weekly_exam: 5,
    achievers_code: 2,
    achievers_vision: 3,
    achievers_workout: 1,
    achievers_goals: 1,
    achievers_flashcards: 2,
    question_bank_batch: 3,
    other: 1,
  };

  const ttlSeconds = 60 * 60 * 24;
  const semanticThreshold = 0.78;
  const dailyWarn = parseNonNegativeEnvNumber(process.env.AI_DAILY_WARN_USD, 5.0);
  const dailyCrit = parseNonNegativeEnvNumber(process.env.AI_DAILY_CRITICAL_USD, 15.0);
  const monthlyWarn = parseNonNegativeEnvNumber(process.env.AI_MONTHLY_WARN_USD, 75.0);
  const monthlyCrit = parseNonNegativeEnvNumber(process.env.AI_MONTHLY_CRITICAL_USD, 200.0);

  return {
    models: {
      lite,
      standard,
      advanced,
      vision,
      transcribe,
      live,
    },
    fallbackCascades: {
      lite: [lite, standard],
      standard: [standard, lite],
      advanced: [advanced, lite],
      vision: [vision, lite],
      transcribe: [transcribe, standard, lite],
    },
    pricingPer1MTokens,
    features,
    featureBudgets: features,
    limits: {
      dailySpendLimitUsd,
      monthlySpendLimitUsd,
      dailyRequestLimitByTier: {
        free: freeDailyReq,
        pro: proDailyReq,
        super: superDailyReq,
        admin: 2500,
      },
      monthlyRequestLimitByTier: {
        free: freeMonthlyReq,
        pro: proMonthlyReq,
        super: superMonthlyReq,
        admin: 50000,
      },
      dailyUsdCapByTier: {
        free: freeDailyUsd,
        pro: proDailyUsd,
        super: superDailyUsd,
        admin: 50.0,
      },
      monthlyUsdCapByTier: {
        free: freeMonthlyUsd,
        pro: proMonthlyUsd,
        super: superMonthlyUsd,
        admin: 500.0,
      },
    },
    tierLimits: {
      free: {
        dailyRequests: freeDailyReq,
        monthlyRequests: freeMonthlyReq,
        dailyUsdCap: freeDailyUsd,
        monthlyUsdCap: freeMonthlyUsd,
      },
      pro: {
        dailyRequests: proDailyReq,
        monthlyRequests: proMonthlyReq,
        dailyUsdCap: proDailyUsd,
        monthlyUsdCap: proMonthlyUsd,
      },
      super: {
        dailyRequests: superDailyReq,
        monthlyRequests: superMonthlyReq,
        dailyUsdCap: superDailyUsd,
        monthlyUsdCap: superMonthlyUsd,
      },
      admin: {
        dailyRequests: 2500,
        monthlyRequests: 50000,
        dailyUsdCap: 50.0,
        monthlyUsdCap: 500.0,
      },
    },
    credits: {
      initialGrantByTier: { ...creditsPerDayByTier },
      dailyGrantByTier: { ...creditsPerDayByTier },
    },
    creditsPerDayByTier,
    featureCreditCosts,
    cache: {
      enabled: true,
      semanticEnabled: true,
      semanticThreshold,
      semanticSimilarityThreshold: semanticThreshold,
      ttlMs: ttlSeconds * 1000,
      ttlSeconds,
      maxEntries: 600,
    },
    questionBank: {
      enabled: true,
      batchGenerationSize: 6,
    },
    alerts: {
      dailySpendAlertUsd: dailyCrit,
      monthlySpendAlertUsd: monthlyCrit,
      dailySpendWarnUsd: dailyWarn,
      dailySpendCriticalUsd: dailyCrit,
      monthlySpendWarnUsd: monthlyWarn,
      monthlySpendCriticalUsd: monthlyCrit,
    },
    updatedAt: new Date().toISOString(),
  };
}

function syncDerivedConfigFields(cfg: AiCostConfigState): AiCostConfigState {
  // Sync featureBudgets <-> features
  const mergedFeatures = { ...cfg.features, ...cfg.featureBudgets };
  cfg.features = mergedFeatures;
  cfg.featureBudgets = mergedFeatures;

  // Sync featureCreditCosts from features where defined
  for (const [k, v] of Object.entries(mergedFeatures)) {
    if (typeof v?.creditCost === 'number') {
      cfg.featureCreditCosts[k] = v.creditCost;
    }
  }

  // Sync limits <-> tierLimits
  for (const tier of ['free', 'pro', 'super', 'admin'] as const) {
    cfg.tierLimits[tier] = {
      dailyRequests: cfg.limits.dailyRequestLimitByTier[tier],
      monthlyRequests: cfg.limits.monthlyRequestLimitByTier[tier],
      dailyUsdCap: cfg.limits.dailyUsdCapByTier[tier],
      monthlyUsdCap: cfg.limits.monthlyUsdCapByTier[tier],
    };
  }

  // Sync credits <-> creditsPerDayByTier
  cfg.creditsPerDayByTier = { ...cfg.credits.dailyGrantByTier };

  // Sync cache threshold/ttl aliases
  cfg.cache.semanticSimilarityThreshold = cfg.cache.semanticThreshold;
  cfg.cache.ttlMs = cfg.cache.ttlSeconds * 1000;

  // Sync alerts
  cfg.alerts.dailySpendCriticalUsd = cfg.alerts.dailySpendAlertUsd;
  cfg.alerts.monthlySpendCriticalUsd = cfg.alerts.monthlySpendAlertUsd;

  return cfg;
}

export function getAiCostConfig(): AiCostConfigState {
  const stored = Database.getStoredAiCostConfig();
  const defaults = buildDefaultAiCostConfig();
  if (!stored) return defaults;

  const sanitizeCascade = (list: unknown, tier: AiModelTier, fallback: string[]) => {
    const arr = Array.isArray(list) ? list : fallback;
    const cleaned = arr
      .map((m) => normalizeActiveModel(String(m || ''), tier))
      .filter(Boolean);
    return Array.from(new Set(cleaned.length > 0 ? cleaned : fallback));
  };

  const normalizedModels = {
    lite: normalizeActiveModel(stored.models?.lite ?? defaults.models.lite, 'lite'),
    standard: normalizeActiveModel(stored.models?.standard ?? defaults.models.standard, 'standard'),
    advanced: normalizeActiveModel(stored.models?.advanced ?? defaults.models.advanced, 'advanced'),
    vision: normalizeActiveModel(stored.models?.vision ?? defaults.models.vision, 'vision'),
    transcribe: normalizeActiveModel(stored.models?.transcribe ?? defaults.models.transcribe, 'transcribe'),
    live: normalizeActiveModel(stored.models?.live ?? defaults.models.live, 'live'),
  };

  const normalizedFeatures: Record<string, AiTokenBudget> = { ...defaults.features };
  for (const [key, val] of Object.entries(stored.features || stored.featureBudgets || {})) {
    const def = defaults.features[key] || defaults.features.default;
    normalizedFeatures[key] = {
      ...def,
      ...(val || {}),
      maxOutputTokens: Math.max(Number(val?.maxOutputTokens) || 0, def.maxOutputTokens),
    };
  }

  const merged: AiCostConfigState = {
    ...defaults,
    ...stored,
    models: normalizedModels,
    fallbackCascades: {
      lite: sanitizeCascade(stored.fallbackCascades?.lite, 'lite', [normalizedModels.lite, normalizedModels.standard]),
      standard: sanitizeCascade(stored.fallbackCascades?.standard, 'standard', [normalizedModels.standard, normalizedModels.lite]),
      advanced: sanitizeCascade(stored.fallbackCascades?.advanced, 'advanced', [normalizedModels.advanced, normalizedModels.lite]),
      vision: sanitizeCascade(stored.fallbackCascades?.vision, 'vision', [normalizedModels.vision, normalizedModels.lite]),
      transcribe: sanitizeCascade(stored.fallbackCascades?.transcribe, 'transcribe', [normalizedModels.transcribe, normalizedModels.standard, normalizedModels.lite]),
    },
    pricingPer1MTokens: { ...defaults.pricingPer1MTokens, ...(stored.pricingPer1MTokens || {}) },
    features: normalizedFeatures,
    featureBudgets: normalizedFeatures,
    limits: {
      dailySpendLimitUsd: stored.limits?.dailySpendLimitUsd ?? defaults.limits.dailySpendLimitUsd,
      monthlySpendLimitUsd: stored.limits?.monthlySpendLimitUsd ?? defaults.limits.monthlySpendLimitUsd,
      dailyRequestLimitByTier: {
        ...defaults.limits.dailyRequestLimitByTier,
        ...(stored.limits?.dailyRequestLimitByTier || {}),
      },
      monthlyRequestLimitByTier: {
        ...defaults.limits.monthlyRequestLimitByTier,
        ...(stored.limits?.monthlyRequestLimitByTier || {}),
      },
      dailyUsdCapByTier: {
        ...defaults.limits.dailyUsdCapByTier,
        ...(stored.limits?.dailyUsdCapByTier || {}),
      },
      monthlyUsdCapByTier: {
        ...defaults.limits.monthlyUsdCapByTier,
        ...(stored.limits?.monthlyUsdCapByTier || {}),
      },
    },
    tierLimits: {
      free: { ...defaults.tierLimits.free, ...(stored.tierLimits?.free || {}) },
      pro: { ...defaults.tierLimits.pro, ...(stored.tierLimits?.pro || {}) },
      super: { ...defaults.tierLimits.super, ...(stored.tierLimits?.super || {}) },
      admin: { ...defaults.tierLimits.admin, ...(stored.tierLimits?.admin || {}) },
    },
    credits: {
      initialGrantByTier: { ...defaults.credits.initialGrantByTier, ...(stored.credits?.initialGrantByTier || {}) },
      dailyGrantByTier: { ...defaults.credits.dailyGrantByTier, ...(stored.credits?.dailyGrantByTier || stored.creditsPerDayByTier || {}) },
    },
    creditsPerDayByTier: { ...defaults.creditsPerDayByTier, ...(stored.creditsPerDayByTier || {}) },
    featureCreditCosts: { ...defaults.featureCreditCosts, ...(stored.featureCreditCosts || {}) },
    cache: {
      ...defaults.cache,
      ...(stored.cache || {}),
      semanticThreshold:
        stored.cache?.semanticThreshold ??
        stored.cache?.semanticSimilarityThreshold ??
        defaults.cache.semanticThreshold,
      semanticSimilarityThreshold:
        stored.cache?.semanticSimilarityThreshold ??
        stored.cache?.semanticThreshold ??
        defaults.cache.semanticSimilarityThreshold,
    },
    questionBank: { ...defaults.questionBank, ...(stored.questionBank || {}) },
    alerts: {
      ...defaults.alerts,
      ...(stored.alerts || {}),
      dailySpendAlertUsd:
        stored.alerts?.dailySpendAlertUsd ??
        stored.alerts?.dailySpendCriticalUsd ??
        defaults.alerts.dailySpendAlertUsd,
      monthlySpendAlertUsd:
        stored.alerts?.monthlySpendAlertUsd ??
        stored.alerts?.monthlySpendCriticalUsd ??
        defaults.alerts.monthlySpendAlertUsd,
    },
  };

  return syncDerivedConfigFields(merged);
}

export function updateAiCostConfig(partial: Partial<AiCostConfigState>): AiCostConfigState {
  const current = getAiCostConfig();

  const mergedDailyRequests = {
    ...current.limits.dailyRequestLimitByTier,
    ...(partial.limits?.dailyRequestLimitByTier || {}),
  };
  const mergedMonthlyRequests = {
    ...current.limits.monthlyRequestLimitByTier,
    ...(partial.limits?.monthlyRequestLimitByTier || {}),
  };
  const mergedDailyUsdCap = {
    ...current.limits.dailyUsdCapByTier,
    ...(partial.limits?.dailyUsdCapByTier || {}),
  };
  const mergedMonthlyUsdCap = {
    ...current.limits.monthlyUsdCapByTier,
    ...(partial.limits?.monthlyUsdCapByTier || {}),
  };

  if (partial.tierLimits) {
    for (const tier of ['free', 'pro', 'super', 'admin'] as const) {
      if (partial.tierLimits[tier]) {
        if (typeof partial.tierLimits[tier].dailyRequests === 'number') {
          mergedDailyRequests[tier] = partial.tierLimits[tier].dailyRequests;
        }
        if (typeof partial.tierLimits[tier].monthlyRequests === 'number') {
          mergedMonthlyRequests[tier] = partial.tierLimits[tier].monthlyRequests;
        }
        if (typeof partial.tierLimits[tier].dailyUsdCap === 'number') {
          mergedDailyUsdCap[tier] = partial.tierLimits[tier].dailyUsdCap;
        }
        if (typeof partial.tierLimits[tier].monthlyUsdCap === 'number') {
          mergedMonthlyUsdCap[tier] = partial.tierLimits[tier].monthlyUsdCap;
        }
      }
    }
  }

  const nextSemanticThreshold =
    partial.cache?.semanticThreshold ??
    partial.cache?.semanticSimilarityThreshold ??
    current.cache.semanticThreshold;

  const clampedSemantic =
    nextSemanticThreshold >= 0.5 && nextSemanticThreshold <= 0.99
      ? nextSemanticThreshold
      : current.cache.semanticThreshold;

  const nextTtlSeconds =
    typeof partial.cache?.ttlSeconds === 'number'
      ? Math.max(60, partial.cache.ttlSeconds)
      : typeof partial.cache?.ttlMs === 'number'
      ? Math.max(60, Math.round(partial.cache.ttlMs / 1000))
      : current.cache.ttlSeconds;

  const nextDailyAlert =
    partial.alerts?.dailySpendAlertUsd ??
    partial.alerts?.dailySpendCriticalUsd ??
    current.alerts.dailySpendAlertUsd;

  const nextMonthlyAlert =
    partial.alerts?.monthlySpendAlertUsd ??
    partial.alerts?.monthlySpendCriticalUsd ??
    current.alerts.monthlySpendAlertUsd;

  const nextFeatures = {
    ...current.features,
    ...(partial.features || {}),
    ...(partial.featureBudgets || {}),
  };

  const next: AiCostConfigState = {
    ...current,
    models: { ...current.models, ...(partial.models || {}) },
    fallbackCascades: { ...current.fallbackCascades, ...(partial.fallbackCascades || {}) },
    pricingPer1MTokens: { ...current.pricingPer1MTokens, ...(partial.pricingPer1MTokens || {}) },
    features: nextFeatures,
    featureBudgets: nextFeatures,
    limits: {
      dailySpendLimitUsd: partial.limits?.dailySpendLimitUsd ?? current.limits.dailySpendLimitUsd,
      monthlySpendLimitUsd: partial.limits?.monthlySpendLimitUsd ?? current.limits.monthlySpendLimitUsd,
      dailyRequestLimitByTier: mergedDailyRequests,
      monthlyRequestLimitByTier: mergedMonthlyRequests,
      dailyUsdCapByTier: mergedDailyUsdCap,
      monthlyUsdCapByTier: mergedMonthlyUsdCap,
    },
    tierLimits: {
      free: { ...current.tierLimits.free, ...(partial.tierLimits?.free || {}) },
      pro: { ...current.tierLimits.pro, ...(partial.tierLimits?.pro || {}) },
      super: { ...current.tierLimits.super, ...(partial.tierLimits?.super || {}) },
      admin: { ...current.tierLimits.admin, ...(partial.tierLimits?.admin || {}) },
    },
    credits: {
      initialGrantByTier: {
        ...current.credits.initialGrantByTier,
        ...(partial.credits?.initialGrantByTier || {}),
      },
      dailyGrantByTier: {
        ...current.credits.dailyGrantByTier,
        ...(partial.credits?.dailyGrantByTier || {}),
        ...(partial.creditsPerDayByTier || {}),
      },
    },
    creditsPerDayByTier: {
      ...current.creditsPerDayByTier,
      ...(partial.creditsPerDayByTier || {}),
      ...(partial.credits?.dailyGrantByTier || {}),
    },
    featureCreditCosts: { ...current.featureCreditCosts, ...(partial.featureCreditCosts || {}) },
    cache: {
      ...current.cache,
      ...(partial.cache || {}),
      semanticThreshold: clampedSemantic,
      semanticSimilarityThreshold: clampedSemantic,
      ttlSeconds: nextTtlSeconds,
      ttlMs: nextTtlSeconds * 1000,
    },
    questionBank: { ...current.questionBank, ...(partial.questionBank || {}) },
    alerts: {
      ...current.alerts,
      ...(partial.alerts || {}),
      dailySpendAlertUsd: nextDailyAlert,
      dailySpendCriticalUsd: nextDailyAlert,
      monthlySpendAlertUsd: nextMonthlyAlert,
      monthlySpendCriticalUsd: nextMonthlyAlert,
    },
    updatedAt: new Date().toISOString(),
  };

  if (next.questionBank.batchGenerationSize < 2 || next.questionBank.batchGenerationSize > 12) {
    next.questionBank.batchGenerationSize = Math.max(
      2,
      Math.min(12, Math.round(next.questionBank.batchGenerationSize || 6))
    );
  }

  // Keep fallback cascades using latest configured active primary models cleanly
  next.models = {
    lite: normalizeActiveModel(next.models.lite, 'lite'),
    standard: normalizeActiveModel(next.models.standard, 'standard'),
    advanced: normalizeActiveModel(next.models.advanced, 'advanced'),
    vision: normalizeActiveModel(next.models.vision, 'vision'),
    transcribe: normalizeActiveModel(next.models.transcribe, 'transcribe'),
    live: normalizeActiveModel(next.models.live, 'live'),
  };
  if (partial.models) {
    next.fallbackCascades = {
      lite: Array.from(new Set([next.models.lite, next.models.standard])),
      standard: Array.from(new Set([next.models.standard, next.models.lite])),
      advanced: Array.from(new Set([next.models.advanced, next.models.lite])),
      vision: Array.from(new Set([next.models.vision, next.models.lite])),
      transcribe: Array.from(new Set([next.models.transcribe, next.models.standard, next.models.lite])),
    };
  }

  return Database.saveStoredAiCostConfig(syncDerivedConfigFields(next));
}

export function getFeatureTokenBudget(feature: string): AiTokenBudget {
  const cfg = getAiCostConfig();
  return cfg.features[feature] || cfg.featureBudgets[feature] || cfg.features.default;
}

export function calculateTokenCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const cfg = getAiCostConfig();
  const pricing =
    cfg.pricingPer1MTokens[model] ||
    cfg.pricingPer1MTokens[cfg.models.standard] ||
    { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 };

  const inCost = (Math.max(0, inputTokens) / 1_000_000) * pricing.inputUsdPer1M;
  const outCost = (Math.max(0, outputTokens) / 1_000_000) * pricing.outputUsdPer1M;
  return Number((inCost + outCost).toFixed(8));
}

export function resolveModelTierForName(model: string): AiModelTier {
  const cfg = getAiCostConfig();
  if (model === cfg.models.lite || /lite/i.test(model)) return 'lite';
  if (model === cfg.models.advanced || /pro|hydrogen/i.test(model)) return 'advanced';
  if (model === cfg.models.transcribe || /transcribe/i.test(model)) return 'transcribe';
  if (model === cfg.models.live || /live/i.test(model)) return 'live';
  if (model === cfg.models.vision) return 'vision';
  return 'standard';
}
