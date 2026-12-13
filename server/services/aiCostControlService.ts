import { Database, withUserLock } from '../db';
import {
  calculateTokenCostUsd,
  getAiCostConfig,
  resolveModelTierForName,
} from './aiCostConfig';
import { AiResponseCache } from './aiResponseCache';
import { ReusableQuestionBank } from './reusableQuestionBank';
import type {
  AdminAiCostDashboard,
  AiCreditAccount,
  AiCreditTransaction,
  AiFeatureKey,
  AiModelTier,
  AiSpendAlert,
  AiUsageRecord,
  AiUserCreditsSummary,
} from '../../src/types/aiCost';

export class AiCreditError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 402, code = 'INSUFFICIENT_AI_CREDITS') {
    super(message);
    this.name = 'AiCreditError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class AiLimitError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 429, code = 'AI_USAGE_LIMIT_EXCEEDED') {
    super(message);
    this.name = 'AiLimitError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface CreditReservation {
  userId: string;
  feature: AiFeatureKey;
  reservedAmount: number;
  idempotencyKey?: string;
  alreadyReserved?: boolean;
  accountBalance: number;
}

export interface AuthorizeAndReserveResult {
  allowed: boolean;
  statusCode?: number;
  error?: string;
  code?: string;
  creditCost: number;
  creditsRemaining: number;
  alreadyDeducted?: boolean;
  dailyRequestsUsed: number;
  dailyRequestsLimit: number;
  monthlyRequestsUsed: number;
  monthlyRequestsLimit: number;
}

function getTodayDateKey(): string {
  return new Date().toISOString().split('T')[0];
}

function getMonthPrefix(): string {
  return new Date().toISOString().slice(0, 7);
}

export class AiCostControlService {
  private static usageAggregateCache: {
    signature: string;
    today: string;
    monthPrefix: string;
    globalDailySpend: number;
    globalMonthlySpend: number;
    byUser: Map<
      string,
      {
        dailyRequests: number;
        monthlyRequests: number;
        dailyCostUsd: number;
        monthlyCostUsd: number;
        totalTokensToday: number;
        cacheHitsToday: number;
      }
    >;
  } | null = null;

  static invalidateUsageCache() {
    this.usageAggregateCache = null;
  }

  private static getAggregates() {
    const records = Database.listAiUsageRecords();
    const today = getTodayDateKey();
    const monthPrefix = getMonthPrefix();
    const signature = `${records.length}:${records[0]?.id || ''}:${records[records.length - 1]?.id || ''}:${today}:${monthPrefix}`;
    if (this.usageAggregateCache && this.usageAggregateCache.signature === signature) {
      return this.usageAggregateCache;
    }

    let globalDailySpend = 0;
    let globalMonthlySpend = 0;
    const byUser = new Map<
      string,
      {
        dailyRequests: number;
        monthlyRequests: number;
        dailyCostUsd: number;
        monthlyCostUsd: number;
        totalTokensToday: number;
        cacheHitsToday: number;
      }
    >();

    for (const r of records) {
      if (!r.timestamp.startsWith(monthPrefix)) continue;
      const cost = r.estimatedCostUsd || 0;
      globalMonthlySpend += cost;
      const isToday = r.timestamp.startsWith(today);
      if (isToday) globalDailySpend += cost;

      let u = byUser.get(r.userId);
      if (!u) {
        u = {
          dailyRequests: 0,
          monthlyRequests: 0,
          dailyCostUsd: 0,
          monthlyCostUsd: 0,
          totalTokensToday: 0,
          cacheHitsToday: 0,
        };
        byUser.set(r.userId, u);
      }

      if (!r.cached && !r.questionBankHit) u.monthlyRequests += 1;
      u.monthlyCostUsd += cost;
      if (isToday) {
        if (!r.cached && !r.questionBankHit) u.dailyRequests += 1;
        else u.cacheHitsToday += 1;
        u.dailyCostUsd += cost;
        u.totalTokensToday += (r.inputTokens || 0) + (r.outputTokens || 0);
      }
    }

    this.usageAggregateCache = {
      signature,
      today,
      monthPrefix,
      globalDailySpend,
      globalMonthlySpend,
      byUser,
    };
    return this.usageAggregateCache;
  }

  static resolveUserTier(userId: string): 'free' | 'pro' | 'super' | 'admin' {
    const user = Database.getUserById(userId);
    const profile = Database.getProfile(userId);
    if (profile?.role === 'admin') return 'admin';
    if (user?.subscription === 'super') return 'super';
    if (user?.subscription === 'pro') return 'pro';
    return 'free';
  }

  static ensureCreditAccountSync(userId: string): AiCreditAccount {
    const cfg = getAiCostConfig();
    const tier = this.resolveUserTier(userId);
    const today = getTodayDateKey();
    const dailyGrant = cfg.credits.dailyGrantByTier[tier] ?? cfg.creditsPerDayByTier[tier] ?? 25;
    let acct = Database.getAiCreditAccount(userId);

    if (!acct) {
      const initialGrant = cfg.credits.initialGrantByTier[tier] ?? dailyGrant;
      acct = {
        userId,
        balance: initialGrant,
        tier,
        lifetimeUsed: 0,
        lifetimeGranted: initialGrant,
        lastRefillDate: today,
        updatedAt: new Date().toISOString(),
      };
      Database.saveAiCreditAccount(acct);
      Database.appendAiCreditTransaction({
        id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        amount: initialGrant,
        balanceAfter: acct.balance,
        reason: `Initial ${tier.toUpperCase()} AI credits allocation`,
        createdBy: 'system',
        timestamp: new Date().toISOString(),
      });
      return acct;
    }

    if (acct.lastRefillDate !== today || acct.tier !== tier) {
      const previousBalance = acct.balance;
      const nextBalance =
        acct.lastRefillDate !== today ? Math.max(previousBalance, dailyGrant) : previousBalance;
      const delta = nextBalance - previousBalance;
      acct = {
        ...acct,
        tier,
        balance: nextBalance,
        lifetimeGranted: (acct.lifetimeGranted || 0) + Math.max(0, delta),
        lastRefillDate: today,
        updatedAt: new Date().toISOString(),
      };
      Database.saveAiCreditAccount(acct);
      if (delta > 0) {
        Database.appendAiCreditTransaction({
          id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId,
          amount: delta,
          balanceAfter: acct.balance,
          reason: `Daily ${tier.toUpperCase()} credits refill`,
          createdBy: 'system',
          timestamp: new Date().toISOString(),
        });
      }
    }

    return acct;
  }

  static async getOrInitializeCreditAccount(userId: string): Promise<AiCreditAccount> {
    return withUserLock(`ai-credits:${userId}`, async () => {
      return this.ensureCreditAccountSync(userId);
    });
  }

  static getUserUsageSummary(userId: string) {
    const cfg = getAiCostConfig();
    const tier = this.resolveUserTier(userId);
    const dailyRequestLimit = cfg.limits.dailyRequestLimitByTier[tier] ?? cfg.tierLimits[tier].dailyRequests;
    const monthlyRequestLimit = cfg.limits.monthlyRequestLimitByTier[tier] ?? cfg.tierLimits[tier].monthlyRequests;
    const dailyUsdCap = cfg.limits.dailyUsdCapByTier[tier] ?? cfg.tierLimits[tier].dailyUsdCap;
    const monthlyUsdCap = cfg.limits.monthlyUsdCapByTier[tier] ?? cfg.tierLimits[tier].monthlyUsdCap;

    const u = this.getAggregates().byUser.get(userId);

    return {
      userId,
      tier,
      dailyRequests: u?.dailyRequests || 0,
      dailyRequestLimit,
      monthlyRequests: u?.monthlyRequests || 0,
      monthlyRequestLimit,
      dailyCostUsd: Number((u?.dailyCostUsd || 0).toFixed(6)),
      dailyUsdCap,
      monthlyCostUsd: Number((u?.monthlyCostUsd || 0).toFixed(6)),
      monthlyUsdCap,
      totalTokensToday: u?.totalTokensToday || 0,
      cacheHitsToday: u?.cacheHitsToday || 0,
    };
  }

  static getUserCreditsSummary(userId: string): AiUserCreditsSummary {
    const acct = this.ensureCreditAccountSync(userId);
    const usage = this.getUserUsageSummary(userId);
    const txs = Database.listAiCreditTransactions(userId, 40);

    return {
      userId,
      balance: acct.balance,
      tier: usage.tier,
      dailyRequestsUsed: usage.dailyRequests,
      dailyRequestLimit: usage.dailyRequestLimit,
      dailyRequestsLimit: usage.dailyRequestLimit,
      monthlyRequestsUsed: usage.monthlyRequests,
      monthlyRequestLimit: usage.monthlyRequestLimit,
      monthlyRequestsLimit: usage.monthlyRequestLimit,
      dailySpendUsd: usage.dailyCostUsd,
      dailySpendCapUsd: usage.dailyUsdCap,
      monthlySpendUsd: usage.monthlyCostUsd,
      monthlySpendCapUsd: usage.monthlyUsdCap,
      totalEarned: acct.lifetimeGranted || 0,
      totalSpent: acct.lifetimeUsed || 0,
      lifetimeUsed: acct.lifetimeUsed || 0,
      lifetimeGranted: acct.lifetimeGranted || 0,
      transactions: txs,
    };
  }

  static async reserveForRequest(params: {
    userId: string;
    feature: AiFeatureKey;
    bypassCredits?: boolean;
    skipCredits?: boolean;
    idempotencyKey?: string;
  }): Promise<CreditReservation> {
    const bypass = Boolean(params.bypassCredits || params.skipCredits);
    const cfg = getAiCostConfig();
    const creditCost = bypass
      ? 0
      : Math.max(0, cfg.featureCreditCosts[params.feature] ?? cfg.features[params.feature]?.creditCost ?? 1);

    await this.getOrInitializeCreditAccount(params.userId);

    return withUserLock(`ai-credits:${params.userId}`, async () => {
      const usage = this.getUserUsageSummary(params.userId);
      const acct = Database.getAiCreditAccount(params.userId)!;

      // Global daily & monthly spend governance caps
      const agg = this.getAggregates();
      const globalDailySpend = agg.globalDailySpend;
      const globalMonthlySpend = agg.globalMonthlySpend;
      if (!bypass && usage.tier !== 'admin') {
        if (globalDailySpend >= cfg.limits.dailySpendLimitUsd) {
          throw new AiLimitError(
            `Global daily AI spend limit ($${cfg.limits.dailySpendLimitUsd.toFixed(2)}) reached.`,
            429,
            'AI_GLOBAL_DAILY_SPEND_CAP'
          );
        }
        if (globalMonthlySpend >= cfg.limits.monthlySpendLimitUsd) {
          throw new AiLimitError(
            `Global monthly AI spend limit ($${cfg.limits.monthlySpendLimitUsd.toFixed(2)}) reached.`,
            429,
            'AI_GLOBAL_MONTHLY_SPEND_CAP'
          );
        }
      }

      if (!bypass) {
        if (usage.dailyRequests >= usage.dailyRequestLimit || usage.dailyCostUsd >= usage.dailyUsdCap) {
          throw new AiLimitError(
            `Daily AI usage limit reached (${usage.dailyRequests}/${usage.dailyRequestLimit} requests or $${usage.dailyUsdCap} spend cap). Try again tomorrow or upgrade your plan.`,
            429,
            'AI_DAILY_LIMIT_EXCEEDED'
          );
        }

        if (usage.monthlyRequests >= usage.monthlyRequestLimit || usage.monthlyCostUsd >= usage.monthlyUsdCap) {
          throw new AiLimitError(
            `Monthly AI usage limit reached (${usage.monthlyRequests}/${usage.monthlyRequestLimit} requests or $${usage.monthlyUsdCap} spend cap).`,
            429,
            'AI_MONTHLY_LIMIT_EXCEEDED'
          );
        }
      }

      // Idempotency check prevents duplicate deductions
      if (params.idempotencyKey && !bypass) {
        const existingTx = Database.findAiCreditTxByIdempotency(params.userId, params.idempotencyKey);
        if (existingTx && existingTx.amount < 0) {
          return {
            userId: params.userId,
            feature: params.feature,
            reservedAmount: 0,
            idempotencyKey: params.idempotencyKey,
            alreadyReserved: true,
            accountBalance: acct.balance,
          };
        }
      }

      if (creditCost > 0 && acct.balance < creditCost) {
        throw new AiCreditError(
          `Insufficient AI credits (${acct.balance} remaining, requires ${creditCost}). Cached & Question Bank responses cost 0 credits.`,
          402,
          'INSUFFICIENT_AI_CREDITS'
        );
      }

      if (creditCost > 0) {
        const updatedAcct: AiCreditAccount = {
          ...acct,
          balance: Math.max(0, acct.balance - creditCost),
          lifetimeUsed: (acct.lifetimeUsed || 0) + creditCost,
          updatedAt: new Date().toISOString(),
        };
        Database.saveAiCreditAccount(updatedAcct);
        Database.appendAiCreditTransaction({
          id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: params.userId,
          amount: -creditCost,
          balanceAfter: updatedAcct.balance,
          reason: `AI request (${params.feature.replace(/_/g, ' ')})`,
          feature: params.feature,
          ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
          createdBy: params.userId,
          timestamp: new Date().toISOString(),
        });

        return {
          userId: params.userId,
          feature: params.feature,
          reservedAmount: creditCost,
          idempotencyKey: params.idempotencyKey,
          alreadyReserved: false,
          accountBalance: updatedAcct.balance,
        };
      }

      return {
        userId: params.userId,
        feature: params.feature,
        reservedAmount: 0,
        idempotencyKey: params.idempotencyKey,
        alreadyReserved: false,
        accountBalance: acct.balance,
      };
    });
  }

  static async authorizeAndReserveCredits(params: {
    userId: string;
    feature: AiFeatureKey;
    skipCredits?: boolean;
    idempotencyKey?: string;
  }): Promise<AuthorizeAndReserveResult> {
    const usage = this.getUserUsageSummary(params.userId);
    try {
      const reservation = await this.reserveForRequest({
        userId: params.userId,
        feature: params.feature,
        bypassCredits: params.skipCredits,
        idempotencyKey: params.idempotencyKey,
      });
      return {
        allowed: true,
        creditCost: reservation.reservedAmount,
        creditsRemaining: reservation.accountBalance,
        alreadyDeducted: reservation.alreadyReserved,
        dailyRequestsUsed: usage.dailyRequests,
        dailyRequestsLimit: usage.dailyRequestLimit,
        monthlyRequestsUsed: usage.monthlyRequests,
        monthlyRequestsLimit: usage.monthlyRequestLimit,
      };
    } catch (err: any) {
      const acct = Database.getAiCreditAccount(params.userId);
      return {
        allowed: false,
        statusCode: err?.statusCode || 429,
        error: err?.message || 'AI usage limit or credit balance reached.',
        code: err?.code || 'AI_LIMIT_ERROR',
        creditCost: 0,
        creditsRemaining: acct?.balance ?? 0,
        dailyRequestsUsed: usage.dailyRequests,
        dailyRequestsLimit: usage.dailyRequestLimit,
        monthlyRequestsUsed: usage.monthlyRequests,
        monthlyRequestsLimit: usage.monthlyRequestLimit,
      };
    }
  }

  static async refundCredits(
    userId: string,
    amount: number,
    reason: string,
    feature?: AiFeatureKey,
    idempotencyKey?: string
  ): Promise<AiCreditAccount> {
    const cleanAmount = Math.max(0, Math.round(amount));
    const acct = await this.getOrInitializeCreditAccount(userId);
    if (cleanAmount <= 0) return acct;

    return withUserLock(`ai-credits:${userId}`, async () => {
      const latest = Database.getAiCreditAccount(userId) || acct;
      if (idempotencyKey) {
        const dup = Database.findAiCreditTxByIdempotency(userId, `refund:${idempotencyKey}`);
        if (dup) return latest;
      }

      const updated: AiCreditAccount = {
        ...latest,
        balance: latest.balance + cleanAmount,
        lifetimeUsed: Math.max(0, (latest.lifetimeUsed || 0) - cleanAmount),
        updatedAt: new Date().toISOString(),
      };
      Database.saveAiCreditAccount(updated);
      Database.appendAiCreditTransaction({
        id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        amount: cleanAmount,
        balanceAfter: updated.balance,
        reason,
        feature,
        ...(idempotencyKey ? { idempotencyKey: `refund:${idempotencyKey}` } : {}),
        createdBy: 'system',
        timestamp: new Date().toISOString(),
      });
      return updated;
    });
  }

  static async recordUsageOutcome(params: {
    reservation?: CreditReservation;
    userId: string;
    feature: AiFeatureKey;
    model: string;
    tier?: AiModelTier;
    inputTokens: number;
    outputTokens: number;
    tokensSaved?: number;
    cacheHit: boolean;
    cacheLayer?: 'exact' | 'semantic' | 'faq' | 'question_bank' | 'none';
    bankReused?: boolean;
    latencyMs?: number;
    success?: boolean;
    errorCode?: string;
  }): Promise<{ record: AiUsageRecord; creditsRemaining: number }> {
    const isFailure = params.success === false;
    let creditsRemaining =
      Database.getAiCreditAccount(params.userId)?.balance ??
      (await this.getOrInitializeCreditAccount(params.userId)).balance;

    if (isFailure && params.reservation && params.reservation.reservedAmount > 0 && !params.reservation.alreadyReserved) {
      const refunded = await this.refundCredits(
        params.userId,
        params.reservation.reservedAmount,
        `Auto-refund (${params.feature}): ${params.errorCode || 'upstream error'}`,
        params.feature,
        params.reservation.idempotencyKey
      );
      creditsRemaining = refunded.balance;
    }

    const charged = isFailure ? 0 : params.reservation?.reservedAmount ?? 0;
    const isCached = Boolean(params.cacheHit || params.bankReused);
    const inputTokens = Math.max(0, Math.round(params.inputTokens || 0));
    const outputTokens = Math.max(0, Math.round(params.outputTokens || 0));
    const estimatedCostUsd =
      isCached || isFailure
        ? 0
        : calculateTokenCostUsd(params.model, inputTokens, outputTokens);

    const record: AiUsageRecord = {
      id: `aiu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: params.userId,
      feature: params.feature,
      model: params.model,
      tier: params.tier || resolveModelTierForName(params.model),
      inputTokens: isCached ? 0 : inputTokens,
      outputTokens: isCached ? 0 : outputTokens,
      tokensSaved:
        typeof params.tokensSaved === 'number'
          ? Math.max(0, Math.round(params.tokensSaved))
          : isCached
          ? inputTokens + outputTokens
          : 0,
      estimatedCostUsd,
      cached: Boolean(params.cacheHit),
      cacheMatchType: params.cacheLayer || (params.bankReused ? 'question_bank' : params.cacheHit ? 'exact' : 'none'),
      cacheLayer: params.cacheLayer || (params.bankReused ? 'question_bank' : params.cacheHit ? 'exact' : 'none'),
      questionBankHit: Boolean(params.bankReused || params.cacheLayer === 'question_bank'),
      creditsCharged: charged,
      latencyMs: Math.max(0, Math.round(params.latencyMs || 0)),
      success: !isFailure,
      ...(params.errorCode ? { errorCode: params.errorCode } : {}),
      timestamp: new Date().toISOString(),
    };

    Database.appendAiUsageRecord(record);
    this.invalidateUsageCache();
    return { record, creditsRemaining };
  }

  static recordUsage(params: {
    userId: string;
    feature: AiFeatureKey;
    model: string;
    tier?: AiModelTier;
    inputTokens: number;
    outputTokens: number;
    tokensSaved?: number;
    cached: boolean;
    cacheMatchType?: 'exact' | 'semantic' | 'faq' | 'question_bank' | 'none';
    questionBankHit?: boolean;
    creditsCharged?: number;
    latencyMs?: number;
  }): AiUsageRecord {
    const isCached = Boolean(params.cached || params.questionBankHit);
    const inputTokens = Math.max(0, Math.round(params.inputTokens || 0));
    const outputTokens = Math.max(0, Math.round(params.outputTokens || 0));
    const estimatedCostUsd = isCached ? 0 : calculateTokenCostUsd(params.model, inputTokens, outputTokens);

    const rec: AiUsageRecord = {
      id: `aiu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: params.userId,
      feature: params.feature,
      model: params.model,
      tier: params.tier || resolveModelTierForName(params.model),
      inputTokens: isCached ? 0 : inputTokens,
      outputTokens: isCached ? 0 : outputTokens,
      tokensSaved:
        typeof params.tokensSaved === 'number'
          ? params.tokensSaved
          : isCached
          ? inputTokens + outputTokens
          : 0,
      estimatedCostUsd,
      cached: Boolean(params.cached),
      cacheMatchType: params.cacheMatchType || (params.cached ? 'exact' : 'none'),
      cacheLayer: params.cacheMatchType || (params.cached ? 'exact' : 'none'),
      questionBankHit: Boolean(params.questionBankHit),
      creditsCharged: Math.max(0, Math.round(params.creditsCharged || 0)),
      latencyMs: Math.max(0, Math.round(params.latencyMs || 0)),
      success: true,
      timestamp: new Date().toISOString(),
    };

    const saved = Database.appendAiUsageRecord(rec);
    this.invalidateUsageCache();
    return saved;
  }

  static async adminAdjustCredits(params: {
    targetUserId: string;
    amount: number;
    reason: string;
    adminUserId: string;
    idempotencyKey?: string;
  }): Promise<{ account: AiCreditAccount; transaction: AiCreditTransaction }> {
    const delta = Math.round(Number(params.amount) || 0);
    if (!Number.isFinite(delta) || delta === 0) {
      throw new Error('Adjustment amount must be a non-zero integer.');
    }
    const cleanReason = String(params.reason || 'Administrator credit adjustment').trim().slice(0, 180);
    await this.getOrInitializeCreditAccount(params.targetUserId);

    return withUserLock(`ai-credits:${params.targetUserId}`, async () => {
      if (params.idempotencyKey) {
        const existingTx = Database.findAiCreditTxByIdempotency(
          params.targetUserId,
          `admin:${params.idempotencyKey}`
        );
        if (existingTx) {
          const latestAcct = Database.getAiCreditAccount(params.targetUserId)!;
          return { account: latestAcct, transaction: existingTx };
        }
      }

      const latest = Database.getAiCreditAccount(params.targetUserId)!;
      const nextBalance = Math.max(0, latest.balance + delta);
      const actualDelta = nextBalance - latest.balance;
      const updated: AiCreditAccount = {
        ...latest,
        balance: nextBalance,
        lifetimeGranted: delta > 0 ? (latest.lifetimeGranted || 0) + actualDelta : latest.lifetimeGranted,
        updatedAt: new Date().toISOString(),
      };
      Database.saveAiCreditAccount(updated);
      const transaction = Database.appendAiCreditTransaction({
        id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: params.targetUserId,
        amount: actualDelta,
        balanceAfter: updated.balance,
        reason: `[Admin] ${cleanReason}`,
        ...(params.idempotencyKey ? { idempotencyKey: `admin:${params.idempotencyKey}` } : {}),
        createdBy: params.adminUserId,
        timestamp: new Date().toISOString(),
      });
      Database.logEvent(
        'SYSTEM',
        'ADMIN_AI_CREDIT_ADJUSTMENT',
        `Adjusted AI credits for user ${params.targetUserId} by ${actualDelta} (new balance: ${updated.balance}): ${cleanReason}`,
        'INFO',
        params.adminUserId,
        { targetUserId: params.targetUserId, delta: actualDelta, balance: updated.balance }
      );
      return { account: updated, transaction };
    });
  }

  static getCreditLedger(userId: string, limit = 30): AiCreditTransaction[] {
    return Database.listAiCreditTransactions(userId, limit);
  }

  static getAdminCostDashboard(days = 30): AdminAiCostDashboard {
    const cfg = getAiCostConfig();
    const safeDays = Math.max(1, Math.min(365, Math.round(days || 30)));
    const cutoffMs = Date.now() - safeDays * 86400000;
    const allRecords = Database.listAiUsageRecords();
    const windowRecords = allRecords.filter((r) => {
      const ts = new Date(r.timestamp).getTime();
      return Number.isFinite(ts) ? ts >= cutoffMs : true;
    });

    const today = getTodayDateKey();
    const monthPrefix = getMonthPrefix();

    let totalSpendUsd = 0;
    let totalSavedUsd = 0;
    let dailySpendUsd = 0;
    let monthlySpendUsd = 0;
    let aiRequests = 0;
    let cacheHits = 0;
    let questionBankHits = 0;
    let exactHits = 0;
    let semanticHits = 0;
    let faqHits = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalTokensSaved = 0;

    const activeUsers = new Set<string>();
    const featureMap = new Map<
      string,
      { requests: number; cacheHits: number; inputTokens: number; outputTokens: number; spendUsd: number; creditsCharged: number }
    >();
    const modelMap = new Map<
      string,
      { tier: AiModelTier; requests: number; inputTokens: number; outputTokens: number; spendUsd: number }
    >();
    const userMap = new Map<string, { requests: number; spendUsd: number }>();
    const dailyMap = new Map<string, { spendUsd: number; savedUsd: number; requests: number; cacheHits: number }>();

    for (const r of allRecords) {
      const cost = r.estimatedCostUsd || 0;
      if (r.timestamp.startsWith(monthPrefix)) monthlySpendUsd += cost;
      if (r.timestamp.startsWith(today)) dailySpendUsd += cost;
    }

    for (const r of windowRecords) {
      activeUsers.add(r.userId);
      const cost = r.estimatedCostUsd || 0;
      totalSpendUsd += cost;
      totalInputTokens += r.inputTokens || 0;
      totalOutputTokens += r.outputTokens || 0;
      totalTokensSaved += r.tokensSaved || 0;

      const uEntry = userMap.get(r.userId) || { requests: 0, spendUsd: 0 };
      uEntry.requests += 1;
      uEntry.spendUsd += cost;
      userMap.set(r.userId, uEntry);

      let savedThisRecord = 0;
      const layer = r.cacheLayer || r.cacheMatchType;

      if (r.questionBankHit || layer === 'question_bank') {
        questionBankHits += 1;
        cacheHits += 1;
        savedThisRecord = calculateTokenCostUsd(cfg.models.standard, 350, 750);
      } else if (r.cached) {
        cacheHits += 1;
        if (layer === 'semantic') semanticHits += 1;
        else if (layer === 'faq') faqHits += 1;
        else exactHits += 1;
        const estSavedTokens = r.tokensSaved || 700;
        savedThisRecord = calculateTokenCostUsd(r.model || cfg.models.standard, Math.round(estSavedTokens * 0.4), Math.round(estSavedTokens * 0.6));
      } else {
        aiRequests += 1;
        if (r.tokensSaved && r.tokensSaved > 0) {
          savedThisRecord = calculateTokenCostUsd(r.model || cfg.models.standard, r.tokensSaved, 0);
        }
      }
      totalSavedUsd += savedThisRecord;

      const fEntry = featureMap.get(r.feature) || {
        requests: 0,
        cacheHits: 0,
        inputTokens: 0,
        outputTokens: 0,
        spendUsd: 0,
        creditsCharged: 0,
      };
      fEntry.requests += 1;
      if (r.cached || r.questionBankHit) fEntry.cacheHits += 1;
      fEntry.inputTokens += r.inputTokens || 0;
      fEntry.outputTokens += r.outputTokens || 0;
      fEntry.spendUsd += cost;
      fEntry.creditsCharged += r.creditsCharged || 0;
      featureMap.set(r.feature, fEntry);

      if (!r.cached && !r.questionBankHit) {
        const tier = r.tier || resolveModelTierForName(r.model);
        const mKey = `${r.model}::${tier}`;
        const mEntry = modelMap.get(mKey) || { tier, requests: 0, inputTokens: 0, outputTokens: 0, spendUsd: 0 };
        mEntry.requests += 1;
        mEntry.inputTokens += r.inputTokens || 0;
        mEntry.outputTokens += r.outputTokens || 0;
        mEntry.spendUsd += cost;
        modelMap.set(mKey, mEntry);
      }

      const dayKey = r.timestamp.slice(0, 10);
      const dEntry = dailyMap.get(dayKey) || { spendUsd: 0, savedUsd: 0, requests: 0, cacheHits: 0 };
      dEntry.spendUsd += cost;
      dEntry.savedUsd += savedThisRecord;
      dEntry.requests += 1;
      if (r.cached || r.questionBankHit) dEntry.cacheHits += 1;
      dailyMap.set(dayKey, dEntry);
    }

    const totalRequests = windowRecords.length;
    const cacheHitRatePct = totalRequests > 0 ? Number(((cacheHits / totalRequests) * 100).toFixed(1)) : 0;
    const activeUsersCount = activeUsers.size;
    const avgCostPerUserUsd = activeUsersCount > 0 ? Number((totalSpendUsd / activeUsersCount).toFixed(6)) : 0;

    const byFeature = Array.from(featureMap.entries())
      .map(([feature, d]) => ({
        feature,
        requests: d.requests,
        cacheHits: d.cacheHits,
        inputTokens: d.inputTokens,
        outputTokens: d.outputTokens,
        spendUsd: Number(d.spendUsd.toFixed(6)),
        creditsCharged: d.creditsCharged,
      }))
      .sort((a, b) => b.spendUsd - a.spendUsd || b.requests - a.requests);

    const byModel = Array.from(modelMap.entries())
      .map(([k, d]) => ({
        model: k.split('::')[0],
        tier: d.tier,
        requests: d.requests,
        inputTokens: d.inputTokens,
        outputTokens: d.outputTokens,
        spendUsd: Number(d.spendUsd.toFixed(6)),
        sharePct: aiRequests > 0 ? Number(((d.requests / aiRequests) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.requests - a.requests);

    const mostExpensiveOperations = [...windowRecords]
      .filter((r) => !r.cached && !r.questionBankHit)
      .sort((a, b) => (b.estimatedCostUsd || 0) - (a.estimatedCostUsd || 0))
      .slice(0, 10)
      .map((r) => ({
        id: r.id,
        feature: r.feature,
        model: r.model,
        userId: r.userId,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
        estimatedCostUsd: Number((r.estimatedCostUsd || 0).toFixed(6)),
        timestamp: r.timestamp,
      }));

    const topUsers = Array.from(userMap.entries())
      .map(([uid, stats]) => {
        const user = Database.getUserById(uid);
        const profile = Database.getProfile(uid);
        const acct = Database.getAiCreditAccount(uid);
        return {
          userId: uid,
          displayName: profile?.fullName || undefined,
          email: user?.email || undefined,
          requests: stats.requests,
          spendUsd: Number(stats.spendUsd.toFixed(6)),
          creditBalance: acct?.balance ?? 0,
        };
      })
      .sort((a, b) => b.spendUsd - a.spendUsd || b.requests - a.requests)
      .slice(0, 15);

    const seriesDays = Math.min(30, safeDays);
    const dailySeries: AdminAiCostDashboard['dailySeries'] = [];
    for (let i = seriesDays - 1; i >= 0; i--) {
      const dateStr = new Date(Date.now() - i * 86400000).toISOString().split('T')[0];
      const bucket = dailyMap.get(dateStr) || { spendUsd: 0, savedUsd: 0, requests: 0, cacheHits: 0 };
      dailySeries.push({
        date: dateStr,
        spendUsd: Number(bucket.spendUsd.toFixed(6)),
        savedUsd: Number(bucket.savedUsd.toFixed(6)),
        requests: bucket.requests,
        cacheHits: bucket.cacheHits,
      });
    }

    const alerts: AiSpendAlert[] = [];
    if (dailySpendUsd >= cfg.alerts.dailySpendAlertUsd) {
      alerts.push({
        id: 'alert-daily-critical',
        severity: 'critical',
        title: 'Daily AI Spend Alert Threshold Exceeded',
        message: `Today's AI spend ($${dailySpendUsd.toFixed(4)}) exceeded the daily alert threshold ($${cfg.alerts.dailySpendAlertUsd.toFixed(2)}).`,
        currentValueUsd: Number(dailySpendUsd.toFixed(4)),
        thresholdUsd: cfg.alerts.dailySpendAlertUsd,
        period: 'daily',
      });
    } else if (dailySpendUsd >= cfg.alerts.dailySpendWarnUsd) {
      alerts.push({
        id: 'alert-daily-warn',
        severity: 'warning',
        title: 'Daily AI Spend Warning Threshold Reached',
        message: `Today's AI spend ($${dailySpendUsd.toFixed(4)}) crossed the warning threshold ($${cfg.alerts.dailySpendWarnUsd.toFixed(2)}).`,
        currentValueUsd: Number(dailySpendUsd.toFixed(4)),
        thresholdUsd: cfg.alerts.dailySpendWarnUsd,
        period: 'daily',
      });
    }

    if (monthlySpendUsd >= cfg.alerts.monthlySpendAlertUsd) {
      alerts.push({
        id: 'alert-monthly-critical',
        severity: 'critical',
        title: 'Monthly AI Spend Alert Threshold Exceeded',
        message: `Monthly AI spend ($${monthlySpendUsd.toFixed(4)}) exceeded the monthly alert threshold ($${cfg.alerts.monthlySpendAlertUsd.toFixed(2)}).`,
        currentValueUsd: Number(monthlySpendUsd.toFixed(4)),
        thresholdUsd: cfg.alerts.monthlySpendAlertUsd,
        period: 'monthly',
      });
    } else if (monthlySpendUsd >= cfg.alerts.monthlySpendWarnUsd) {
      alerts.push({
        id: 'alert-monthly-warn',
        severity: 'warning',
        title: 'Monthly AI Spend Warning Threshold Reached',
        message: `Monthly AI spend ($${monthlySpendUsd.toFixed(4)}) crossed the warning threshold ($${cfg.alerts.monthlySpendWarnUsd.toFixed(2)}).`,
        currentValueUsd: Number(monthlySpendUsd.toFixed(4)),
        thresholdUsd: cfg.alerts.monthlySpendWarnUsd,
        period: 'monthly',
      });
    }

    const cacheStats = AiResponseCache.getStats();
    const qbStats = ReusableQuestionBank.getStats();

    return {
      summary: {
        totalSpendUsd: Number(totalSpendUsd.toFixed(6)),
        totalSavedUsd: Number(totalSavedUsd.toFixed(6)),
        dailySpendUsd: Number(dailySpendUsd.toFixed(6)),
        monthlySpendUsd: Number(monthlySpendUsd.toFixed(6)),
        totalRequests,
        aiRequests,
        activeUsers: activeUsersCount,
        avgCostPerUserUsd,
        cacheHits,
        cacheHitRatePct,
        questionBankHits,
        questionBankSize: qbStats.totalCount,
        totalInputTokens,
        totalOutputTokens,
        totalTokensSaved,
      },
      cacheBreakdown: {
        exactHits: Math.max(cacheStats.exactHits, exactHits),
        semanticHits: Math.max(cacheStats.semanticHits, semanticHits),
        faqHits: Math.max(cacheStats.faqHits, faqHits),
        questionBankHits,
        persistentEntries: cacheStats.entriesCount,
        redisActive: cacheStats.redisConnected,
      },
      dailySeries,
      byFeature,
      byModel,
      mostExpensiveOperations,
      topUsers,
      questionBankStats: {
        curatedCount: qbStats.curatedCount,
        generatedCount: qbStats.generatedCount,
        totalCount: qbStats.totalCount,
        bySubject: qbStats.bySubject,
        byType: qbStats.byType,
        totalReuses: qbStats.totalReuses,
      },
      alerts,
      config: cfg,
    };
  }
}
