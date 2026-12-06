import { Database, withUserLock } from '../db';
import {
  calculateTokenCostUsd,
  getAiCostConfig,
  resolveModelTierForName,
} from './aiCostConfig';
import { AiResponseCache } from './aiResponseCache';
import { ReusableQuestionBank } from './reusableQuestionBank';
import type {
  AdminAiDashboardMetrics,
  AiCreditAccount,
  AiCreditTransaction,
  AiFeatureName,
  AiModelTier,
  AiSpendAlert,
  AiUsageRecord,
} from '../../src/types/aiCost';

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
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

export class AiCostControlService {
  static resolveUserTier(userId: string): 'free' | 'pro' | 'super' | 'admin' {
    const user = Database.getUserById(userId);
    const profile = Database.getProfile(userId);
    if (profile?.role === 'admin' || user?.role === 'admin') return 'admin';
    if (user?.subscription === 'super') return 'super';
    if (user?.subscription === 'pro') return 'pro';
    return 'free';
  }

  static async getOrInitializeCreditAccount(userId: string): Promise<AiCreditAccount> {
    return withUserLock(`ai-credits:${userId}`, async () => {
      const cfg = getAiCostConfig();
      const tier = this.resolveUserTier(userId);
      const today = getTodayDateKey();
      const dailyGrant = cfg.creditsPerDayByTier[tier] ?? cfg.creditsPerDayByTier.free;
      let acct = Database.getAiCreditAccount(userId);

      if (!acct) {
        acct = {
          userId,
          balance: dailyGrant,
          tier,
          lifetimeUsed: 0,
          lifetimeGranted: dailyGrant,
          lastRefillDate: today,
          updatedAt: new Date().toISOString(),
        };
        Database.saveAiCreditAccount(acct);
        Database.appendAiCreditTransaction({
          id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId,
          amount: dailyGrant,
          balanceAfter: acct.balance,
          reason: `Daily ${tier.toUpperCase()} AI credits allocation`,
          createdBy: 'system',
          timestamp: new Date().toISOString(),
        });
        return acct;
      }

      // Refresh daily credits when UTC calendar date advances (top up at least to dailyGrant)
      if (acct.lastRefillDate !== today || acct.tier !== tier) {
        const previousBalance = acct.balance;
        const nextBalance = acct.lastRefillDate !== today
          ? Math.max(previousBalance, dailyGrant)
          : previousBalance;
        const delta = nextBalance - previousBalance;
        acct = {
          ...acct,
          tier,
          balance: nextBalance,
          lifetimeGranted: acct.lifetimeGranted + Math.max(0, delta),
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
    });
  }

  static getUserUsageSummary(userId: string): {
    userId: string;
    tier: 'free' | 'pro' | 'super' | 'admin';
    dailyRequests: number;
    dailyRequestLimit: number;
    monthlyRequests: number;
    monthlyRequestLimit: number;
    dailyCostUsd: number;
    dailyUsdCap: number;
    monthlyCostUsd: number;
    monthlyUsdCap: number;
    totalTokensToday: number;
    cacheHitsToday: number;
  } {
    const cfg = getAiCostConfig();
    const tier = this.resolveUserTier(userId);
    const limits = cfg.tierLimits[tier] || cfg.tierLimits.free;
    const today = getTodayDateKey();
    const monthPrefix = getMonthPrefix();

    const records = Database.listAiUsageRecords().filter((r) => r.userId === userId);
    let dailyRequests = 0;
    let monthlyRequests = 0;
    let dailyCostUsd = 0;
    let monthlyCostUsd = 0;
    let totalTokensToday = 0;
    let cacheHitsToday = 0;

    for (const r of records) {
      if (r.timestamp.startsWith(monthPrefix)) {
        if (!r.cached) monthlyRequests += 1;
        monthlyCostUsd += r.estimatedCostUsd || 0;
        if (r.timestamp.startsWith(today)) {
          if (!r.cached) dailyRequests += 1;
          else cacheHitsToday += 1;
          dailyCostUsd += r.estimatedCostUsd || 0;
          totalTokensToday += (r.inputTokens || 0) + (r.outputTokens || 0);
        }
      }
    }

    return {
      userId,
      tier,
      dailyRequests,
      dailyRequestLimit: limits.dailyRequests,
      monthlyRequests,
      monthlyRequestLimit: limits.monthlyRequests,
      dailyCostUsd: Number(dailyCostUsd.toFixed(6)),
      dailyUsdCap: limits.dailyUsdCap,
      monthlyCostUsd: Number(monthlyCostUsd.toFixed(6)),
      monthlyUsdCap: limits.monthlyUsdCap,
      totalTokensToday,
      cacheHitsToday,
    };
  }

  /**
   * Checks daily & monthly usage limits + USD spend caps, and atomically deducts AI credits
   * with idempotency-key deduplication so double-submits never double-charge.
   */
  static async authorizeAndReserveCredits(params: {
    userId: string;
    feature: AiFeatureName;
    skipCredits?: boolean;
    idempotencyKey?: string;
  }): Promise<AuthorizeAndReserveResult> {
    const cfg = getAiCostConfig();
    const creditCost = params.skipCredits
      ? 0
      : Math.max(0, cfg.featureCreditCosts[params.feature] ?? cfg.featureCreditCosts.other ?? 1);

    // Ensure daily refill has run before locking
    await this.getOrInitializeCreditAccount(params.userId);

    return withUserLock(`ai-credits:${params.userId}`, async () => {
      const usage = this.getUserUsageSummary(params.userId);
      const acct = Database.getAiCreditAccount(params.userId)!;

      // 1. Server-enforced daily & monthly request caps and USD spend limits
      if (usage.dailyRequests >= usage.dailyRequestLimit || usage.dailyCostUsd >= usage.dailyUsdCap) {
        return {
          allowed: false,
          statusCode: 429,
          error: `Daily AI usage limit reached (${usage.dailyRequests}/${usage.dailyRequestLimit} requests or $${usage.dailyUsdCap} spend cap). Try again tomorrow or upgrade your plan.`,
          code: 'AI_DAILY_LIMIT_EXCEEDED',
          creditCost,
          creditsRemaining: acct.balance,
          dailyRequestsUsed: usage.dailyRequests,
          dailyRequestsLimit: usage.dailyRequestLimit,
          monthlyRequestsUsed: usage.monthlyRequests,
          monthlyRequestsLimit: usage.monthlyRequestLimit,
        };
      }

      if (usage.monthlyRequests >= usage.monthlyRequestLimit || usage.monthlyCostUsd >= usage.monthlyUsdCap) {
        return {
          allowed: false,
          statusCode: 429,
          error: `Monthly AI usage limit reached (${usage.monthlyRequests}/${usage.monthlyRequestLimit} requests or $${usage.monthlyUsdCap} spend cap).`,
          code: 'AI_MONTHLY_LIMIT_EXCEEDED',
          creditCost,
          creditsRemaining: acct.balance,
          dailyRequestsUsed: usage.dailyRequests,
          dailyRequestsLimit: usage.dailyRequestLimit,
          monthlyRequestsUsed: usage.monthlyRequests,
          monthlyRequestsLimit: usage.monthlyRequestLimit,
        };
      }

      // 2. Idempotency check to prevent duplicate credit deductions for the same operation key
      if (params.idempotencyKey) {
        const existingTx = Database.listAiCreditTransactions(params.userId).find(
          (tx) => tx.idempotencyKey === params.idempotencyKey && tx.amount < 0
        );
        if (existingTx) {
          return {
            allowed: true,
            creditCost: 0,
            creditsRemaining: acct.balance,
            alreadyDeducted: true,
            dailyRequestsUsed: usage.dailyRequests,
            dailyRequestsLimit: usage.dailyRequestLimit,
            monthlyRequestsUsed: usage.monthlyRequests,
            monthlyRequestsLimit: usage.monthlyRequestLimit,
          };
        }
      }

      if (creditCost > 0 && acct.balance < creditCost) {
        return {
          allowed: false,
          statusCode: 402,
          error: `Insufficient AI credits (${acct.balance} remaining, requires ${creditCost}). Cached & Question Bank responses cost 0 credits.`,
          code: 'INSUFFICIENT_AI_CREDITS',
          creditCost,
          creditsRemaining: acct.balance,
          dailyRequestsUsed: usage.dailyRequests,
          dailyRequestsLimit: usage.dailyRequestLimit,
          monthlyRequestsUsed: usage.monthlyRequests,
          monthlyRequestsLimit: usage.monthlyRequestLimit,
        };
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
          allowed: true,
          creditCost,
          creditsRemaining: updatedAcct.balance,
          dailyRequestsUsed: usage.dailyRequests,
          dailyRequestsLimit: usage.dailyRequestLimit,
          monthlyRequestsUsed: usage.monthlyRequests,
          monthlyRequestsLimit: usage.monthlyRequestLimit,
        };
      }

      return {
        allowed: true,
        creditCost: 0,
        creditsRemaining: acct.balance,
        dailyRequestsUsed: usage.dailyRequests,
        dailyRequestsLimit: usage.dailyRequestLimit,
        monthlyRequestsUsed: usage.monthlyRequests,
        monthlyRequestsLimit: usage.monthlyRequestLimit,
      };
    });
  }

  static async refundCredits(
    userId: string,
    amount: number,
    reason: string,
    feature?: AiFeatureName,
    idempotencyKey?: string
  ): Promise<AiCreditAccount> {
    const cleanAmount = Math.max(0, Math.round(amount));
    const acct = await this.getOrInitializeCreditAccount(userId);
    if (cleanAmount <= 0) return acct;

    return withUserLock(`ai-credits:${userId}`, async () => {
      const latest = Database.getAiCreditAccount(userId) || acct;
      if (idempotencyKey) {
        const dup = Database.listAiCreditTransactions(userId).find(
          (tx) => tx.idempotencyKey === `refund:${idempotencyKey}`
        );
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

  static async adminAdjustCredits(
    userId: string,
    amount: number,
    reason: string,
    adminId: string
  ): Promise<AiCreditAccount> {
    const delta = Math.round(Number(amount) || 0);
    if (!Number.isFinite(delta) || delta === 0) {
      throw new Error('Adjustment amount must be a non-zero integer.');
    }
    const cleanReason = String(reason || 'Administrator credit adjustment').trim().slice(0, 180);
    await this.getOrInitializeCreditAccount(userId);

    return withUserLock(`ai-credits:${userId}`, async () => {
      const latest = Database.getAiCreditAccount(userId)!;
      const nextBalance = Math.max(0, latest.balance + delta);
      const actualDelta = nextBalance - latest.balance;
      const updated: AiCreditAccount = {
        ...latest,
        balance: nextBalance,
        lifetimeGranted: delta > 0 ? (latest.lifetimeGranted || 0) + actualDelta : latest.lifetimeGranted,
        updatedAt: new Date().toISOString(),
      };
      Database.saveAiCreditAccount(updated);
      Database.appendAiCreditTransaction({
        id: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        amount: actualDelta,
        balanceAfter: updated.balance,
        reason: `[Admin] ${cleanReason}`,
        createdBy: adminId,
        timestamp: new Date().toISOString(),
      });
      Database.logEvent(
        'SYSTEM',
        'ADMIN_AI_CREDIT_ADJUSTMENT',
        `Adjusted AI credits for user ${userId} by ${actualDelta} (new balance: ${updated.balance}): ${cleanReason}`,
        'INFO',
        adminId,
        { targetUserId: userId, delta: actualDelta, balance: updated.balance }
      );
      return updated;
    });
  }

  static recordUsage(params: {
    userId: string;
    feature: AiFeatureName;
    model: string;
    tier?: AiModelTier;
    inputTokens: number;
    outputTokens: number;
    cached: boolean;
    cacheMatchType?: 'exact' | 'semantic' | 'faq' | 'question_bank' | 'none';
    questionBankHit?: boolean;
    creditsCharged?: number;
    latencyMs?: number;
  }): AiUsageRecord {
    const inputTokens = Math.max(0, Math.round(params.inputTokens || 0));
    const outputTokens = Math.max(0, Math.round(params.outputTokens || 0));
    const estimatedCostUsd = params.cached || params.questionBankHit
      ? 0
      : calculateTokenCostUsd(params.model, inputTokens, outputTokens);

    const rec: AiUsageRecord = {
      id: `aiu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: params.userId,
      feature: params.feature,
      model: params.model,
      tier: params.tier || resolveModelTierForName(params.model),
      inputTokens,
      outputTokens,
      estimatedCostUsd,
      cached: Boolean(params.cached),
      cacheMatchType: params.cacheMatchType || (params.cached ? 'exact' : 'none'),
      questionBankHit: Boolean(params.questionBankHit),
      creditsCharged: Math.max(0, Math.round(params.creditsCharged || 0)),
      latencyMs: Math.max(0, Math.round(params.latencyMs || 0)),
      timestamp: new Date().toISOString(),
    };

    return Database.appendAiUsageRecord(rec);
  }

  static getCreditLedger(userId: string, limit = 30): AiCreditTransaction[] {
    return Database.listAiCreditTransactions(userId).slice(0, limit);
  }

  static getAdminDashboardMetrics(): AdminAiDashboardMetrics {
    const cfg = getAiCostConfig();
    const records = Database.listAiUsageRecords();
    const today = getTodayDateKey();
    const monthPrefix = getMonthPrefix();

    let totalExpenditureUsd = 0;
    let dailyExpenditureUsd = 0;
    let monthlyExpenditureUsd = 0;
    let aiRequests = 0;
    let cacheHits = 0;
    let questionBankHits = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let estimatedCostSavedUsd = 0;

    const activeUsers = new Set<string>();
    const featureMap = new Map<
      string,
      { requests: number; cacheHits: number; inputTokens: number; outputTokens: number; costUsd: number; creditsCharged: number }
    >();
    const modelMap = new Map<
      string,
      { requests: number; inputTokens: number; outputTokens: number; costUsd: number }
    >();
    const dailyMap = new Map<string, { costUsd: number; requests: number; cacheHits: number }>();

    for (const r of records) {
      activeUsers.add(r.userId);
      const cost = r.estimatedCostUsd || 0;
      totalExpenditureUsd += cost;
      totalInputTokens += r.inputTokens || 0;
      totalOutputTokens += r.outputTokens || 0;

      if (r.timestamp.startsWith(monthPrefix)) {
        monthlyExpenditureUsd += cost;
      }
      if (r.timestamp.startsWith(today)) {
        dailyExpenditureUsd += cost;
      }

      if (r.questionBankHit) {
        questionBankHits += 1;
        cacheHits += 1;
        estimatedCostSavedUsd += calculateTokenCostUsd(cfg.models.standard, 350, 750);
      } else if (r.cached) {
        cacheHits += 1;
        estimatedCostSavedUsd += calculateTokenCostUsd(r.model || cfg.models.standard, r.inputTokens || 250, r.outputTokens || 450);
      } else {
        aiRequests += 1;
      }

      const fEntry = featureMap.get(r.feature) || {
        requests: 0,
        cacheHits: 0,
        inputTokens: 0,
        outputTokens: 0,
        costUsd: 0,
        creditsCharged: 0,
      };
      fEntry.requests += 1;
      if (r.cached || r.questionBankHit) fEntry.cacheHits += 1;
      fEntry.inputTokens += r.inputTokens || 0;
      fEntry.outputTokens += r.outputTokens || 0;
      fEntry.costUsd += cost;
      fEntry.creditsCharged += r.creditsCharged || 0;
      featureMap.set(r.feature, fEntry);

      if (!r.cached && !r.questionBankHit) {
        const mEntry = modelMap.get(r.model) || { requests: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 };
        mEntry.requests += 1;
        mEntry.inputTokens += r.inputTokens || 0;
        mEntry.outputTokens += r.outputTokens || 0;
        mEntry.costUsd += cost;
        modelMap.set(r.model, mEntry);
      }

      const dayKey = r.timestamp.slice(0, 10);
      const dEntry = dailyMap.get(dayKey) || { costUsd: 0, requests: 0, cacheHits: 0 };
      dEntry.costUsd += cost;
      dEntry.requests += 1;
      if (r.cached || r.questionBankHit) dEntry.cacheHits += 1;
      dailyMap.set(dayKey, dEntry);
    }

    const totalRequests = records.length;
    const cacheHitRatePercent = totalRequests > 0 ? Number(((cacheHits / totalRequests) * 100).toFixed(1)) : 0;
    const activeUsersCount = activeUsers.size;
    const avgCostPerActiveUserUsd =
      activeUsersCount > 0 ? Number((totalExpenditureUsd / activeUsersCount).toFixed(6)) : 0;

    const costPerFeature = Array.from(featureMap.entries())
      .map(([feature, data]) => ({
        feature,
        requests: data.requests,
        cacheHits: data.cacheHits,
        inputTokens: data.inputTokens,
        outputTokens: data.outputTokens,
        costUsd: Number(data.costUsd.toFixed(6)),
        creditsCharged: data.creditsCharged,
      }))
      .sort((a, b) => b.costUsd - a.costUsd || b.requests - a.requests);

    const modelDistribution = Array.from(modelMap.entries())
      .map(([model, data]) => ({
        model,
        requests: data.requests,
        inputTokens: data.inputTokens,
        outputTokens: data.outputTokens,
        costUsd: Number(data.costUsd.toFixed(6)),
        sharePercent: aiRequests > 0 ? Number(((data.requests / aiRequests) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.requests - a.requests);

    const mostExpensiveOperations = [...records]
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

    // Build sorted 14-day trend
    const dailySpendTrend: AdminAiDashboardMetrics['dailySpendTrend'] = [];
    for (let i = 13; i >= 0; i--) {
      const dateStr = new Date(Date.now() - i * 86400000).toISOString().split('T')[0];
      const bucket = dailyMap.get(dateStr) || { costUsd: 0, requests: 0, cacheHits: 0 };
      dailySpendTrend.push({
        date: dateStr,
        costUsd: Number(bucket.costUsd.toFixed(6)),
        requests: bucket.requests,
        cacheHits: bucket.cacheHits,
      });
    }

    const alerts: AiSpendAlert[] = [];
    if (dailyExpenditureUsd >= cfg.alerts.dailySpendCriticalUsd) {
      alerts.push({
        id: 'alert-daily-critical',
        severity: 'critical',
        title: 'Daily AI Spend Critical Threshold Exceeded',
        message: `Today's AI spend ($${dailyExpenditureUsd.toFixed(4)}) exceeded the critical alert cap ($${cfg.alerts.dailySpendCriticalUsd.toFixed(2)}).`,
        currentValueUsd: Number(dailyExpenditureUsd.toFixed(4)),
        thresholdUsd: cfg.alerts.dailySpendCriticalUsd,
        period: 'daily',
      });
    } else if (dailyExpenditureUsd >= cfg.alerts.dailySpendWarnUsd) {
      alerts.push({
        id: 'alert-daily-warn',
        severity: 'warning',
        title: 'Daily AI Spend Warning Threshold Reached',
        message: `Today's AI spend ($${dailyExpenditureUsd.toFixed(4)}) crossed the warning threshold ($${cfg.alerts.dailySpendWarnUsd.toFixed(2)}).`,
        currentValueUsd: Number(dailyExpenditureUsd.toFixed(4)),
        thresholdUsd: cfg.alerts.dailySpendWarnUsd,
        period: 'daily',
      });
    }

    if (monthlyExpenditureUsd >= cfg.alerts.monthlySpendCriticalUsd) {
      alerts.push({
        id: 'alert-monthly-critical',
        severity: 'critical',
        title: 'Monthly AI Spend Critical Threshold Exceeded',
        message: `Monthly AI spend ($${monthlyExpenditureUsd.toFixed(4)}) exceeded the critical cap ($${cfg.alerts.monthlySpendCriticalUsd.toFixed(2)}).`,
        currentValueUsd: Number(monthlyExpenditureUsd.toFixed(4)),
        thresholdUsd: cfg.alerts.monthlySpendCriticalUsd,
        period: 'monthly',
      });
    } else if (monthlyExpenditureUsd >= cfg.alerts.monthlySpendWarnUsd) {
      alerts.push({
        id: 'alert-monthly-warn',
        severity: 'warning',
        title: 'Monthly AI Spend Warning Threshold Reached',
        message: `Monthly AI spend ($${monthlyExpenditureUsd.toFixed(4)}) crossed the warning threshold ($${cfg.alerts.monthlySpendWarnUsd.toFixed(2)}).`,
        currentValueUsd: Number(monthlyExpenditureUsd.toFixed(4)),
        thresholdUsd: cfg.alerts.monthlySpendWarnUsd,
        period: 'monthly',
      });
    }

    const cacheStats = AiResponseCache.getStats();
    const qbStats = ReusableQuestionBank.getStats();

    return {
      totals: {
        totalExpenditureUsd: Number(totalExpenditureUsd.toFixed(6)),
        dailyExpenditureUsd: Number(dailyExpenditureUsd.toFixed(6)),
        monthlyExpenditureUsd: Number(monthlyExpenditureUsd.toFixed(6)),
        totalRequests,
        aiRequests,
        cacheHits,
        questionBankHits,
        cacheHitRatePercent,
        totalInputTokens,
        totalOutputTokens,
        avgCostPerActiveUserUsd,
        activeUsersCount,
        estimatedCostSavedUsd: Number(estimatedCostSavedUsd.toFixed(6)),
      },
      costPerFeature,
      modelDistribution,
      mostExpensiveOperations,
      dailySpendTrend,
      cacheStats: {
        ...cacheStats,
        questionBankReuseCount: qbStats.totalReuses,
      },
      questionBankStats: {
        totalQuestions: qbStats.totalQuestions,
        bySubject: qbStats.bySubject,
        byType: qbStats.byType,
        totalReuses: qbStats.totalReuses,
      },
      alerts,
      config: cfg,
    };
  }
}
