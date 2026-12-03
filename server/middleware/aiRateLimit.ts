import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
import { adminDb } from '../services/firebaseAdmin';
import { Timestamp } from 'firebase-admin/firestore';

export const TIER_LIMITS = {
  free:  { hourly: 10,  daily: 50 },
  pro:   { hourly: 100, daily: 1000 },
  super: { hourly: 500, daily: 5000 },
};

type TierLimits = { hourly: number; daily: number };
type LocalUsageWindow = {
  hourlyCount: number;
  dailyCount: number;
  hourResetAt: number;
  dayResetAt: number;
  lastSeen: number;
};

// Per-process fallback so AI quotas fail closed when Firestore is absent or
// unavailable. This is intentionally authoritative for the local process;
// Firestore remains the cross-instance source when it is healthy.
const localUsage = new Map<string, LocalUsageWindow>();
const MAX_LOCAL_USAGE_ENTRIES = 5000;

function pruneLocalUsage(now: number) {
  if (localUsage.size < MAX_LOCAL_USAGE_ENTRIES) return;
  for (const [key, entry] of localUsage) {
    if (entry.dayResetAt <= now) localUsage.delete(key);
  }
  while (localUsage.size >= MAX_LOCAL_USAGE_ENTRIES) {
    const oldest = localUsage.keys().next().value;
    if (oldest === undefined) break;
    localUsage.delete(oldest);
  }
}

function consumeLocalQuota(key: string, limits: TierLimits, now: number) {
  pruneLocalUsage(now);
  const hourResetAt = now + (3600000 - (now % 3600000));
  const dayResetAt = now + (86400000 - (now % 86400000));
  let entry = localUsage.get(key);
  if (!entry) {
    entry = { hourlyCount: 0, dailyCount: 0, hourResetAt, dayResetAt, lastSeen: now };
    localUsage.set(key, entry);
  }
  if (entry.hourResetAt <= now) {
    entry.hourlyCount = 0;
    entry.hourResetAt = hourResetAt;
  }
  if (entry.dayResetAt <= now) {
    entry.dailyCount = 0;
    entry.dayResetAt = dayResetAt;
  }
  entry.lastSeen = now;

  if (entry.hourlyCount >= limits.hourly) {
    return {
      allowed: false as const,
      reason: 'hourly' as const,
      hourlyRemaining: 0,
      dailyRemaining: Math.max(0, limits.daily - entry.dailyCount),
    };
  }
  if (entry.dailyCount >= limits.daily) {
    return {
      allowed: false as const,
      reason: 'daily' as const,
      hourlyRemaining: Math.max(0, limits.hourly - entry.hourlyCount),
      dailyRemaining: 0,
    };
  }
  entry.hourlyCount += 1;
  entry.dailyCount += 1;
  return {
    allowed: true as const,
    hourlyRemaining: Math.max(0, limits.hourly - entry.hourlyCount),
    dailyRemaining: Math.max(0, limits.daily - entry.dailyCount),
  };
}

export function resetLocalAiQuotaForTests() {
  localUsage.clear();
}

export const bruteForceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many requests. Please slow down.', code: 'BRUTE_FORCE' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: any) => req.user?.id || req.user?.uid || req.ip || 'anonymous',
  validate: { xForwardedForHeader: false, forwardedHeader: false, keyGeneratorIpFallback: false },
});

export async function aiTierLimiter(req: Request | any, res: Response, next: NextFunction) {
  if (req.method === 'GET' && req.path === '/usage') {
    return next();
  }
  try {
    const uid = req.user?.id || req.user?.uid;
    if (!uid) {
      return res.status(401).json({ error: 'Authentication required for AI features.' });
    }

    const tier = req.user?.subscription || 'free';
    const limits = TIER_LIMITS[tier as keyof typeof TIER_LIMITS] || TIER_LIMITS.free;

    // Always enforce the local window first. This is the fail-closed path
    // when Admin Firestore is not configured or errors.
    const local = consumeLocalQuota(String(uid), limits, Date.now());
    if (!local.allowed) {
      const hourly = local.reason === 'hourly';
      return res.status(429).json({
        error: hourly
          ? `Hourly AI limit reached (${limits.hourly}/${tier}).`
          : `Daily AI limit reached (${limits.daily}/${tier}).`,
        code: hourly ? 'RATE_LIMIT_HOURLY' : 'RATE_LIMIT_DAILY',
        upgrade: tier === 'free' ? '/pricing' : null,
        retryAfter: hourly ? 3600 : 86400,
      });
    }

    if (!adminDb) {
      res.set('X-AI-Remaining-Hourly', String(local.hourlyRemaining));
      res.set('X-AI-Remaining-Daily', String(local.dailyRemaining));
      return next();
    }

    let usage: any = { hourlyCount: 0, dailyCount: 0 };
    const now = Timestamp.now();
    const usageRef = adminDb.collection('users').doc(uid).collection('usage').doc('ai');

    try {
      const usageDoc = await usageRef.get();
      if (usageDoc.exists) {
        usage = usageDoc.data();
      }
    } catch (firestoreErr: any) {
      console.warn('Firestore rate limit read skipped (permission/network):', firestoreErr?.message);
      res.set('X-AI-Remaining-Hourly', String(local.hourlyRemaining));
      res.set('X-AI-Remaining-Daily', String(local.dailyRemaining));
      return next();
    }

    let hourlyCount = Number(usage?.hourlyCount) || 0;
    let dailyCount = Number(usage?.dailyCount) || 0;

    if (usage?.lastHourReset && typeof usage.lastHourReset.toDate === 'function'
      && usage.lastHourReset.toDate() < new Date(Date.now() - 3600000)) {
      hourlyCount = 0;
    }
    if (usage?.lastDayReset && typeof usage.lastDayReset.toDate === 'function'
      && usage.lastDayReset.toDate() < new Date(Date.now() - 86400000)) {
      dailyCount = 0;
    }

    if (hourlyCount >= limits.hourly) {
      return res.status(429).json({
        error: `Hourly AI limit reached (${limits.hourly}/${tier}).`,
        code: 'RATE_LIMIT_HOURLY',
        upgrade: tier === 'free' ? '/pricing' : null,
        retryAfter: 3600,
      });
    }
    if (dailyCount >= limits.daily) {
      return res.status(429).json({
        error: `Daily AI limit reached (${limits.daily}/${tier}).`,
        code: 'RATE_LIMIT_DAILY',
        upgrade: tier === 'free' ? '/pricing' : null,
        retryAfter: 86400,
      });
    }

    try {
      await usageRef.set({
        hourlyCount: hourlyCount + 1,
        dailyCount: dailyCount + 1,
        lastHourReset: hourlyCount === 0 ? now : (usage?.lastHourReset || now),
        lastDayReset: dailyCount === 0 ? now : (usage?.lastDayReset || now),
        lastRequest: now,
      }, { merge: true });
    } catch (writeErr: any) {
      console.warn('Firestore rate limit write skipped (permission/network):', writeErr?.message);
    }

    res.set('X-AI-Remaining-Hourly', String(Math.min(local.hourlyRemaining, limits.hourly - hourlyCount - 1)));
    res.set('X-AI-Remaining-Daily', String(Math.min(local.dailyRemaining, limits.daily - dailyCount - 1)));

    next();
  } catch (err) {
    console.error('Rate limiter error:', err);
    // The local window was already consumed above; fail closed rather than
    // silently allowing unlimited usage.
    res.status(429).json({
      error: 'AI usage could not be verified. Please retry shortly.',
      code: 'RATE_LIMIT_UNAVAILABLE',
      retryAfter: 60,
    });
  }
}

export function aiRateLimiter(req: Request | any, res: Response, next: NextFunction) {
  return aiTierLimiter(req, res, next);
}

export default aiRateLimiter;
