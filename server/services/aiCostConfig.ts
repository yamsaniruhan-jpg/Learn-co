import { Database } from '../db';
import type { AiCostConfig, AiModelPricingEntry, AiModelTier, AiTokenBudget } from '../../src/types/aiCost';

export function buildDefaultAiCostConfig(): AiCostConfig {
  const lite = process.env.AI_MODEL_LITE || 'gemini-2.5-flash-lite';
  const standard = process.env.AI_MODEL_STANDARD || process.env.COPILOT_MODEL || 'gemini-2.5-flash';
  const advanced = process.env.AI_MODEL_ADVANCED || process.env.COPILOT_REASONING_MODEL || 'gemini-2.5-pro';
  const vision = process.env.AI_MODEL_VISION || process.env.COPILOT_VISION_MODEL || process.env.COPILOT_MODEL || 'gemini-2.5-flash';
  const transcribe = process.env.AI_MODEL_TRANSCRIBE || 'gemini-3.5-transcribe';
  const live = process.env.AI_MODEL_LIVE || 'gemini-3.8-live';

  const pricingPer1MTokens: Record<string, AiModelPricingEntry> = {
    'gemini-2.5-flash-lite': { inputUsdPer1M: 0.1, outputUsdPer1M: 0.4 },
    'gemini-3.1-flash-lite': { inputUsdPer1M: 0.1, outputUsdPer1M: 0.4 },
    'gemini-2.5-flash': { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
    'gemini-flash-latest': { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
    'gemini-2.5-pro': { inputUsdPer1M: 1.25, outputUsdPer1M: 10.0 },
    'gemini-4-hydrogen': { inputUsdPer1M: 1.25, outputUsdPer1M: 10.0 },
    'gemini-3.5-transcribe': { inputUsdPer1M: 0.15, outputUsdPer1M: 0.6 },
    'gemini-3.8-live': { inputUsdPer1M: 0.35, outputUsdPer1M: 1.5 },
    // Ensure overridden custom env models still have deterministic fallback rates
    [lite]: { inputUsdPer1M: 0.1, outputUsdPer1M: 0.4 },
    [standard]: { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
    [advanced]: { inputUsdPer1M: 1.25, outputUsdPer1M: 10.0 },
    [vision]: { inputUsdPer1M: 0.3, outputUsdPer1M: 2.5 },
    [transcribe]: { inputUsdPer1M: 0.15, outputUsdPer1M: 0.6 },
    [live]: { inputUsdPer1M: 0.35, outputUsdPer1M: 1.5 },
  };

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
      lite: [lite, standard, 'gemini-flash-latest'],
      standard: [standard, lite, 'gemini-flash-latest'],
      advanced: [advanced, standard, lite],
      vision: [vision, standard, lite],
      transcribe: [transcribe, standard, lite],
    },
    pricingPer1MTokens,
    featureBudgets: {
      ai_teacher: { maxInputTokens: 900, maxOutputTokens: 700, maxHistoryTurns: 4, summaryTriggerTurns: 6 },
      ai_doubt_solver: { maxInputTokens: 1200, maxOutputTokens: 600, maxHistoryTurns: 6, summaryTriggerTurns: 8 },
      ai_quiz_generator: { maxInputTokens: 800, maxOutputTokens: 1200, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ai_notes_maker: { maxInputTokens: 2800, maxOutputTokens: 900, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ai_revision_assistant: { maxInputTokens: 1400, maxOutputTokens: 900, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ai_test_evaluator: { maxInputTokens: 2200, maxOutputTokens: 800, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      copilot_chat: { maxInputTokens: 2400, maxOutputTokens: 950, maxHistoryTurns: 6, summaryTriggerTurns: 8 },
      copilot_hint: { maxInputTokens: 900, maxOutputTokens: 320, maxHistoryTurns: 4, summaryTriggerTurns: 6 },
      creator_generate: { maxInputTokens: 3200, maxOutputTokens: 1100, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      planner_ai: { maxInputTokens: 2200, maxOutputTokens: 2000, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      planner_topics: { maxInputTokens: 900, maxOutputTokens: 1200, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      socratic_hint: { maxInputTokens: 650, maxOutputTokens: 220, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ami_chat: { maxInputTokens: 2600, maxOutputTokens: 1000, maxHistoryTurns: 6, summaryTriggerTurns: 8 },
      ami_research: { maxInputTokens: 2400, maxOutputTokens: 1800, maxHistoryTurns: 4, summaryTriggerTurns: 6 },
      ami_vision: { maxInputTokens: 2400, maxOutputTokens: 1200, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ami_simulate: { maxInputTokens: 1800, maxOutputTokens: 1200, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ami_workflow: { maxInputTokens: 1600, maxOutputTokens: 1100, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ami_brief: { maxInputTokens: 1200, maxOutputTokens: 700, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ami_memory_summary: { maxInputTokens: 1400, maxOutputTokens: 450, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ami_transcribe: { maxInputTokens: 1000, maxOutputTokens: 600, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      ami_live: { maxInputTokens: 1200, maxOutputTokens: 600, maxHistoryTurns: 6, summaryTriggerTurns: 8 },
      achievers_mentor: { maxInputTokens: 1000, maxOutputTokens: 350, maxHistoryTurns: 6, summaryTriggerTurns: 8 },
      achievers_quiz: { maxInputTokens: 900, maxOutputTokens: 900, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      achievers_weekly_exam: { maxInputTokens: 1000, maxOutputTokens: 3200, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      achievers_code: { maxInputTokens: 1500, maxOutputTokens: 900, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      achievers_vision: { maxInputTokens: 1800, maxOutputTokens: 900, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      achievers_workout: { maxInputTokens: 800, maxOutputTokens: 800, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      achievers_goals: { maxInputTokens: 600, maxOutputTokens: 450, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      achievers_flashcards: { maxInputTokens: 700, maxOutputTokens: 600, maxHistoryTurns: 2, summaryTriggerTurns: 4 },
      question_bank_batch: { maxInputTokens: 900, maxOutputTokens: 1600, maxHistoryTurns: 1, summaryTriggerTurns: 2 },
      default: { maxInputTokens: 1500, maxOutputTokens: 800, maxHistoryTurns: 4, summaryTriggerTurns: 6 },
    },
    tierLimits: {
      free: {
        dailyRequests: Number(process.env.AI_FREE_DAILY_REQUESTS || 40),
        monthlyRequests: Number(process.env.AI_FREE_MONTHLY_REQUESTS || 600),
        dailyUsdCap: Number(process.env.AI_FREE_DAILY_USD_CAP || 0.25),
        monthlyUsdCap: Number(process.env.AI_FREE_MONTHLY_USD_CAP || 3.0),
      },
      pro: {
        dailyRequests: Number(process.env.AI_PRO_DAILY_REQUESTS || 200),
        monthlyRequests: Number(process.env.AI_PRO_MONTHLY_REQUESTS || 3500),
        dailyUsdCap: Number(process.env.AI_PRO_DAILY_USD_CAP || 2.0),
        monthlyUsdCap: Number(process.env.AI_PRO_MONTHLY_USD_CAP || 25.0),
      },
      super: {
        dailyRequests: Number(process.env.AI_SUPER_DAILY_REQUESTS || 800),
        monthlyRequests: Number(process.env.AI_SUPER_MONTHLY_REQUESTS || 15000),
        dailyUsdCap: Number(process.env.AI_SUPER_DAILY_USD_CAP || 8.0),
        monthlyUsdCap: Number(process.env.AI_SUPER_MONTHLY_USD_CAP || 100.0),
      },
      admin: {
        dailyRequests: 2500,
        monthlyRequests: 50000,
        dailyUsdCap: 50.0,
        monthlyUsdCap: 500.0,
      },
    },
    creditsPerDayByTier: {
      free: 25,
      pro: 250,
      super: 1500,
      admin: 5000,
    },
    featureCreditCosts: {
      socratic_hint: 1,
      copilot_hint: 1,
      ai_doubt_solver: 1,
      ai_teacher: 2,
      ai_notes_maker: 2,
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
    },
    cache: {
      enabled: true,
      semanticEnabled: true,
      semanticSimilarityThreshold: 0.78,
      ttlSeconds: 60 * 60 * 24, // 24 hours
      maxEntries: 600,
    },
    questionBank: {
      enabled: true,
      batchGenerationSize: 6,
    },
    alerts: {
      dailySpendWarnUsd: Number(process.env.AI_DAILY_WARN_USD || 5.0),
      dailySpendCriticalUsd: Number(process.env.AI_DAILY_CRITICAL_USD || 15.0),
      monthlySpendWarnUsd: Number(process.env.AI_MONTHLY_WARN_USD || 75.0),
      monthlySpendCriticalUsd: Number(process.env.AI_MONTHLY_CRITICAL_USD || 200.0),
    },
    updatedAt: new Date().toISOString(),
  };
}

export function getAiCostConfig(): AiCostConfig {
  const stored = Database.getStoredAiCostConfig();
  const defaults = buildDefaultAiCostConfig();
  if (!stored) return defaults;

  return {
    ...defaults,
    ...stored,
    models: { ...defaults.models, ...(stored.models || {}) },
    fallbackCascades: { ...defaults.fallbackCascades, ...(stored.fallbackCascades || {}) },
    pricingPer1MTokens: { ...defaults.pricingPer1MTokens, ...(stored.pricingPer1MTokens || {}) },
    featureBudgets: { ...defaults.featureBudgets, ...(stored.featureBudgets || {}) },
    tierLimits: {
      free: { ...defaults.tierLimits.free, ...(stored.tierLimits?.free || {}) },
      pro: { ...defaults.tierLimits.pro, ...(stored.tierLimits?.pro || {}) },
      super: { ...defaults.tierLimits.super, ...(stored.tierLimits?.super || {}) },
      admin: { ...defaults.tierLimits.admin, ...(stored.tierLimits?.admin || {}) },
    },
    creditsPerDayByTier: { ...defaults.creditsPerDayByTier, ...(stored.creditsPerDayByTier || {}) },
    featureCreditCosts: { ...defaults.featureCreditCosts, ...(stored.featureCreditCosts || {}) },
    cache: { ...defaults.cache, ...(stored.cache || {}) },
    questionBank: { ...defaults.questionBank, ...(stored.questionBank || {}) },
    alerts: { ...defaults.alerts, ...(stored.alerts || {}) },
  };
}

export function updateAiCostConfig(partial: Partial<AiCostConfig>): AiCostConfig {
  const current = getAiCostConfig();
  const next: AiCostConfig = {
    ...current,
    models: { ...current.models, ...(partial.models || {}) },
    fallbackCascades: { ...current.fallbackCascades, ...(partial.fallbackCascades || {}) },
    pricingPer1MTokens: { ...current.pricingPer1MTokens, ...(partial.pricingPer1MTokens || {}) },
    featureBudgets: { ...current.featureBudgets, ...(partial.featureBudgets || {}) },
    tierLimits: {
      free: { ...current.tierLimits.free, ...(partial.tierLimits?.free || {}) },
      pro: { ...current.tierLimits.pro, ...(partial.tierLimits?.pro || {}) },
      super: { ...current.tierLimits.super, ...(partial.tierLimits?.super || {}) },
      admin: { ...current.tierLimits.admin, ...(partial.tierLimits?.admin || {}) },
    },
    creditsPerDayByTier: { ...current.creditsPerDayByTier, ...(partial.creditsPerDayByTier || {}) },
    featureCreditCosts: { ...current.featureCreditCosts, ...(partial.featureCreditCosts || {}) },
    cache: { ...current.cache, ...(partial.cache || {}) },
    questionBank: { ...current.questionBank, ...(partial.questionBank || {}) },
    alerts: { ...current.alerts, ...(partial.alerts || {}) },
    updatedAt: new Date().toISOString(),
  };

  if (next.cache.semanticSimilarityThreshold < 0.5 || next.cache.semanticSimilarityThreshold > 0.99) {
    next.cache.semanticSimilarityThreshold = current.cache.semanticSimilarityThreshold;
  }
  if (next.questionBank.batchGenerationSize < 2 || next.questionBank.batchGenerationSize > 12) {
    next.questionBank.batchGenerationSize = Math.max(2, Math.min(12, Math.round(next.questionBank.batchGenerationSize || 6)));
  }

  return Database.saveStoredAiCostConfig(next);
}

export function getFeatureTokenBudget(feature: string): AiTokenBudget {
  const cfg = getAiCostConfig();
  return cfg.featureBudgets[feature] || cfg.featureBudgets.default;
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
