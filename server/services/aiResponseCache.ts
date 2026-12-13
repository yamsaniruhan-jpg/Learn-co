import crypto from 'node:crypto';
import { Database } from '../db';
import { getAiCostConfig } from './aiCostConfig';
import { RedisCacheAdapter } from './redisCacheAdapter';
import type { AiCachedResponseContextMeta, AiPersistentCacheEntry } from '../../src/types/aiCost';

export interface CacheLookupParams {
  prompt: string;
  scope?: AiCachedResponseContextMeta;
  feature?: string;
  contextMeta?: AiCachedResponseContextMeta;
  userScope?: string;
  semanticQueryText?: string;
  allowSemantic?: boolean;
}

export interface CacheLookupResult {
  hit: boolean;
  layer: 'exact' | 'semantic' | 'faq' | 'none';
  matchType: 'exact' | 'semantic' | 'faq' | 'none';
  entry?: AiPersistentCacheEntry;
  similarity: number;
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'should', 'could', 'may', 'might', 'can', 'of', 'in',
  'on', 'at', 'to', 'for', 'with', 'by', 'from', 'about', 'into', 'through', 'during', 'and',
  'or', 'but', 'if', 'then', 'than', 'that', 'this', 'these', 'those', 'it', 'its', 'me', 'my',
  'please', 'explain', 'tell', 'what', 'how', 'why', 'give', 'help',
]);

export function normalizePromptForSemantic(prompt: string): string {
  return String(prompt || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^\w\s$^+=\-*/()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSemanticKeywords(prompt: string): string[] {
  const norm = normalizePromptForSemantic(prompt);
  const words = norm.split(/\s+/).filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  return Array.from(new Set(words)).slice(0, 64);
}

export function computeContextHash(meta: AiCachedResponseContextMeta): string {
  const normalizedMeta = {
    feature: String(meta.feature || '').toLowerCase().trim(),
    subject: String(meta.subject || '').toLowerCase().trim(),
    chapter: String(meta.chapter || '').toLowerCase().trim(),
    topic: String(meta.topic || '').toLowerCase().trim(),
    difficulty: String(meta.difficulty || '').toLowerCase().trim(),
    mode: String(meta.mode || '').toLowerCase().trim(),
    questionType: String(meta.questionType || '').toLowerCase().trim(),
    outputFormat: String(meta.outputFormat || '').toLowerCase().trim(),
    count: meta.count ?? null,
    isPrivate: Boolean(meta.isPrivate),
  };
  return crypto.createHash('sha256').update(JSON.stringify(normalizedMeta)).digest('hex');
}

export function computeExactCacheKey(params: {
  prompt: string;
  contextHash: string;
  userScope: string;
}): string {
  // Preserve exact characters & meaningful punctuation (such as ? vs !) in exact key
  const rawInput = JSON.stringify({
    prompt: String(params.prompt || '').trim(),
    contextHash: params.contextHash,
    userScope: params.userScope,
  });
  return `aicache:${crypto.createHash('sha256').update(rawInput).digest('hex')}`;
}

export function computeHybridSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);

  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = union > 0 ? intersection / union : 0;
  const cosine = intersection / Math.sqrt(setA.size * setB.size);
  return 0.65 * cosine + 0.35 * jaccard;
}

function resolveScopeAndUser(params: {
  feature?: string;
  scope?: AiCachedResponseContextMeta;
  contextMeta?: AiCachedResponseContextMeta;
  userScope?: string;
}): { contextMeta: AiCachedResponseContextMeta; userScope: string } {
  const rawMeta = params.scope || params.contextMeta || { feature: params.feature || 'other' };
  const contextMeta: AiCachedResponseContextMeta = {
    ...rawMeta,
    feature: rawMeta.feature || params.feature || 'other',
  };
  const explicitUserScope = params.userScope;
  const userScope = explicitUserScope
    ? explicitUserScope
    : contextMeta.isPrivate
    ? String(contextMeta.userId || 'private_anonymous')
    : 'public';
  return { contextMeta, userScope };
}

export class AiResponseCache {
  private static readonly FAQ_HIT_THRESHOLD = 3;
  private static readonly HIT_FLUSH_DELAY_MS = 2000;
  private static stats = {
    exactHits: 0,
    semanticHits: 0,
    faqHits: 0,
  };
  private static pendingHitUpdates = new Map<string, AiPersistentCacheEntry>();
  private static hitFlushTimer: ReturnType<typeof setTimeout> | null = null;

  private static scheduleHitSave(entry: AiPersistentCacheEntry) {
    this.pendingHitUpdates.set(entry.key, entry);
    if (this.hitFlushTimer) return;
    this.hitFlushTimer = setTimeout(() => {
      this.flushPendingHitUpdates();
    }, this.HIT_FLUSH_DELAY_MS);
    if (typeof (this.hitFlushTimer as any).unref === 'function') {
      (this.hitFlushTimer as any).unref();
    }
  }

  private static flushPendingHitUpdates() {
    if (this.hitFlushTimer) {
      clearTimeout(this.hitFlushTimer);
      this.hitFlushTimer = null;
    }
    if (this.pendingHitUpdates.size === 0) return;
    const maxEntries = getAiCostConfig().cache.maxEntries;
    const entries = Array.from(this.pendingHitUpdates.values());
    this.pendingHitUpdates.clear();
    for (const entry of entries) {
      Database.saveAiResponseCacheEntry(entry, maxEntries);
    }
  }

  static async lookup(params: CacheLookupParams): Promise<CacheLookupResult> {
    const cfg = getAiCostConfig();
    if (!cfg.cache.enabled) {
      return { hit: false, layer: 'none', matchType: 'none', similarity: 0 };
    }

    const now = Date.now();
    const { contextMeta, userScope } = resolveScopeAndUser(params);
    const contextHash = computeContextHash(contextMeta);
    const exactKey = computeExactCacheKey({
      prompt: params.prompt,
      contextHash,
      userScope,
    });

    // 1. Check Redis first if configured
    if (RedisCacheAdapter.isConfigured()) {
      const redisRaw = await RedisCacheAdapter.get(exactKey);
      if (redisRaw) {
        try {
          const parsed = JSON.parse(redisRaw) as AiPersistentCacheEntry;
          if (
            parsed &&
            parsed.expiresAt > now &&
            parsed.userScope === userScope &&
            parsed.contextHash === contextHash
          ) {
            const matchType = parsed.isFaq ? 'faq' : 'exact';
            parsed.hits = (parsed.hits ?? parsed.hitCount ?? 0) + 1;
            parsed.hitCount = parsed.hits;
            parsed.lastHitAt = now;
            parsed.lastAccessedAt = now;
            if (parsed.hits >= this.FAQ_HIT_THRESHOLD) parsed.isFaq = true;
            this.scheduleHitSave(parsed);
            this.recordHitCounter(matchType);
            return { hit: true, layer: matchType, matchType, entry: parsed, similarity: 1 };
          }
        } catch {
          // fall through to DB cache
        }
      }
    }

    // 2. Check persistent DB cache (O(1) exact lookup first)
    const exactEntry = Database.getAiResponseCacheEntry(exactKey);
    if (exactEntry) {
      if (exactEntry.expiresAt <= now) {
        this.pendingHitUpdates.delete(exactEntry.key);
        Database.deleteAiResponseCacheEntry(exactEntry.key);
      } else {
        const matchType = exactEntry.isFaq ? 'faq' : 'exact';
        exactEntry.hits = (exactEntry.hits ?? exactEntry.hitCount ?? 0) + 1;
        exactEntry.hitCount = exactEntry.hits;
        exactEntry.lastHitAt = now;
        exactEntry.lastAccessedAt = now;
        if (exactEntry.hits >= this.FAQ_HIT_THRESHOLD) exactEntry.isFaq = true;
        this.scheduleHitSave(exactEntry);
        this.recordHitCounter(matchType);
        return { hit: true, layer: matchType, matchType, entry: exactEntry, similarity: 1 };
      }
    }

    // 3. Semantic + FAQ similarity match (strictly isolated by userScope + contextHash!)
    const allowSemantic = params.allowSemantic !== false && cfg.cache.semanticEnabled;
    if (!allowSemantic) {
      return { hit: false, layer: 'none', matchType: 'none', similarity: 0 };
    }

    const semanticBasis = params.semanticQueryText || params.prompt;
    const queryNorm = normalizePromptForSemantic(semanticBasis);
    const queryKeywords = extractSemanticKeywords(semanticBasis);
    if (queryKeywords.length < 2) {
      return { hit: false, layer: 'none', matchType: 'none', similarity: 0 };
    }

    const allEntries = Database.listAiResponseCacheEntries();
    const threshold = cfg.cache.semanticThreshold ?? cfg.cache.semanticSimilarityThreshold ?? 0.78;
    let bestCandidate: AiPersistentCacheEntry | null = null;
    let bestScore = 0;

    for (const candidate of allEntries) {
      if (candidate.expiresAt <= now) {
        this.pendingHitUpdates.delete(candidate.key);
        Database.deleteAiResponseCacheEntry(candidate.key);
        continue;
      }
      if (candidate.contextHash !== contextHash) continue;
      if (candidate.userScope !== userScope) continue;

      if (candidate.normalizedPrompt === queryNorm && !/[?!]$/.test(params.prompt.trim())) {
        bestCandidate = candidate;
        bestScore = 1;
        break;
      }

      const sim = computeHybridSimilarity(queryKeywords, candidate.keywords || []);
      if (sim >= threshold && sim > bestScore) {
        bestScore = sim;
        bestCandidate = candidate;
      }
    }

    if (bestCandidate) {
      const matchType = bestCandidate.isFaq ? 'faq' : 'semantic';
      bestCandidate.hits = (bestCandidate.hits ?? bestCandidate.hitCount ?? 0) + 1;
      bestCandidate.hitCount = bestCandidate.hits;
      bestCandidate.lastHitAt = now;
      bestCandidate.lastAccessedAt = now;
      if (bestCandidate.hits >= this.FAQ_HIT_THRESHOLD) bestCandidate.isFaq = true;
      this.scheduleHitSave(bestCandidate);
      this.recordHitCounter(matchType);
      return {
        hit: true,
        layer: matchType,
        matchType,
        entry: bestCandidate,
        similarity: Number(bestScore.toFixed(3)),
      };
    }

    return { hit: false, layer: 'none', matchType: 'none', similarity: 0 };
  }

  static async store(params: {
    feature?: string;
    prompt: string;
    scope?: AiCachedResponseContextMeta;
    contextMeta?: AiCachedResponseContextMeta;
    userScope?: string;
    semanticQueryText?: string;
    responseText: string;
    responseMeta?: Record<string, any>;
    modelUsed: string;
    inputTokens: number;
    outputTokens: number;
    isFaq?: boolean;
  }): Promise<AiPersistentCacheEntry | null> {
    const cfg = getAiCostConfig();
    if (!cfg.cache.enabled) return null;
    if (!params.responseText || params.responseText.trim().length < 10) return null;

    const now = Date.now();
    const { contextMeta, userScope } = resolveScopeAndUser(params);
    const contextHash = computeContextHash(contextMeta);
    const key = computeExactCacheKey({
      prompt: params.prompt,
      contextHash,
      userScope,
    });

    const semanticBasis = params.semanticQueryText || params.prompt;
    const entry: AiPersistentCacheEntry = {
      key,
      feature: contextMeta.feature,
      normalizedPrompt: normalizePromptForSemantic(semanticBasis),
      keywords: extractSemanticKeywords(semanticBasis),
      scope: contextMeta,
      scopeKey: contextHash,
      contextHash,
      contextMeta: { ...contextMeta },
      userScope,
      responseText: params.responseText,
      responseMeta: params.responseMeta,
      modelUsed: params.modelUsed,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      hits: 0,
      hitCount: 0,
      isFaq: Boolean(params.isFaq),
      createdAt: now,
      expiresAt: now + cfg.cache.ttlSeconds * 1000,
      lastHitAt: now,
      lastAccessedAt: now,
    };

    this.pendingHitUpdates.delete(key);
    Database.saveAiResponseCacheEntry(entry, cfg.cache.maxEntries);

    if (RedisCacheAdapter.isConfigured()) {
      await RedisCacheAdapter.set(key, JSON.stringify(entry), cfg.cache.ttlSeconds).catch(() => {});
    }

    return entry;
  }

  static async clearAll(): Promise<number> {
    if (this.hitFlushTimer) {
      clearTimeout(this.hitFlushTimer);
      this.hitFlushTimer = null;
    }
    this.pendingHitUpdates.clear();
    const dbCleared = Database.clearAiResponseCache();
    const redisCleared = await RedisCacheAdapter.clearPrefix('aicache:').catch(() => 0);
    return Math.max(dbCleared, redisCleared);
  }

  static getStats() {
    const entries = Database.listAiResponseCacheEntries();
    return {
      entriesCount: entries.length,
      exactHits: this.stats.exactHits,
      semanticHits: this.stats.semanticHits,
      faqHits: this.stats.faqHits,
      redisConnected: RedisCacheAdapter.isConnected(),
    };
  }

  private static recordHitCounter(matchType: 'exact' | 'semantic' | 'faq') {
    if (matchType === 'exact') this.stats.exactHits += 1;
    else if (matchType === 'semantic') this.stats.semanticHits += 1;
    else this.stats.faqHits += 1;
  }
}
