import crypto from 'node:crypto';
import { Database } from '../db';
import { getAiCostConfig } from './aiCostConfig';
import { RedisCacheAdapter } from './redisCacheAdapter';
import type { AiCachedResponseContextMeta, AiCachedResponseEntry } from '../../src/types/aiCost';

export interface CacheLookupParams {
  feature: string;
  prompt: string;
  contextMeta: AiCachedResponseContextMeta;
  userScope: string; // 'public' for shared STEM concepts, or userId for private/user-specific queries
  allowSemantic?: boolean;
}

export interface CacheLookupHit {
  entry: AiCachedResponseEntry;
  matchType: 'exact' | 'semantic' | 'faq';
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

  // Binary cosine similarity for balanced short-vs-medium prompts
  const cosine = intersection / Math.sqrt(setA.size * setB.size);
  return 0.65 * cosine + 0.35 * jaccard;
}

export class AiResponseCache {
  private static readonly FAQ_HIT_THRESHOLD = 3;
  private static stats = {
    exactHits: 0,
    semanticHits: 0,
    faqHits: 0,
  };

  static async lookup(params: CacheLookupParams): Promise<CacheLookupHit | null> {
    const cfg = getAiCostConfig();
    if (!cfg.cache.enabled) return null;

    const now = Date.now();
    const contextHash = computeContextHash(params.contextMeta);
    const exactKey = computeExactCacheKey({
      prompt: params.prompt,
      contextHash,
      userScope: params.userScope,
    });

    // 1. Check Redis first if configured
    if (RedisCacheAdapter.isConfigured()) {
      const redisRaw = await RedisCacheAdapter.get(exactKey);
      if (redisRaw) {
        try {
          const parsed = JSON.parse(redisRaw) as AiCachedResponseEntry;
          if (parsed && parsed.expiresAt > now && parsed.userScope === params.userScope && parsed.contextHash === contextHash) {
            const matchType = parsed.isFaq ? 'faq' : 'exact';
            parsed.hitCount = (parsed.hitCount || 0) + 1;
            parsed.lastAccessedAt = now;
            if (parsed.hitCount >= this.FAQ_HIT_THRESHOLD) parsed.isFaq = true;
            Database.saveAiResponseCacheEntry(parsed, cfg.cache.maxEntries);
            this.recordHitCounter(matchType);
            return { entry: parsed, matchType, similarity: 1 };
          }
        } catch {
          // fall through to DB cache
        }
      }
    }

    // 2. Check persistent DB cache (exact match)
    const allEntries = Database.getAiResponseCacheEntries();
    const exactEntry = allEntries.find((e) => e.key === exactKey);
    if (exactEntry) {
      if (exactEntry.expiresAt <= now) {
        Database.deleteAiResponseCacheEntry(exactEntry.key);
      } else {
        const matchType = exactEntry.isFaq ? 'faq' : 'exact';
        exactEntry.hitCount = (exactEntry.hitCount || 0) + 1;
        exactEntry.lastAccessedAt = now;
        if (exactEntry.hitCount >= this.FAQ_HIT_THRESHOLD) exactEntry.isFaq = true;
        Database.saveAiResponseCacheEntry(exactEntry, cfg.cache.maxEntries);
        this.recordHitCounter(matchType);
        return { entry: exactEntry, matchType, similarity: 1 };
      }
    }

    // 3. Semantic + FAQ similarity match (strictly isolated by userScope + contextHash!)
    const allowSemantic = params.allowSemantic !== false && cfg.cache.semanticEnabled;
    if (!allowSemantic) return null;

    const queryNorm = normalizePromptForSemantic(params.prompt);
    const queryKeywords = extractSemanticKeywords(params.prompt);
    if (queryKeywords.length < 2) return null;

    let bestCandidate: AiCachedResponseEntry | null = null;
    let bestScore = 0;

    for (const candidate of allEntries) {
      if (candidate.expiresAt <= now) {
        Database.deleteAiResponseCacheEntry(candidate.key);
        continue;
      }
      // Enforce strict educational context & user scope isolation!
      if (candidate.contextHash !== contextHash) continue;
      if (candidate.userScope !== params.userScope) continue;

      if (candidate.normalizedPrompt === queryNorm) {
        bestCandidate = candidate;
        bestScore = 1;
        break;
      }

      const sim = computeHybridSimilarity(queryKeywords, candidate.keywords || []);
      if (sim >= cfg.cache.semanticSimilarityThreshold && sim > bestScore) {
        bestScore = sim;
        bestCandidate = candidate;
      }
    }

    if (bestCandidate) {
      const matchType = bestCandidate.isFaq ? 'faq' : 'semantic';
      bestCandidate.hitCount = (bestCandidate.hitCount || 0) + 1;
      bestCandidate.lastAccessedAt = now;
      if (bestCandidate.hitCount >= this.FAQ_HIT_THRESHOLD) bestCandidate.isFaq = true;
      Database.saveAiResponseCacheEntry(bestCandidate, cfg.cache.maxEntries);
      this.recordHitCounter(matchType);
      return {
        entry: bestCandidate,
        matchType,
        similarity: Number(bestScore.toFixed(3)),
      };
    }

    return null;
  }

  static async store(params: {
    feature: string;
    prompt: string;
    contextMeta: AiCachedResponseContextMeta;
    userScope: string;
    responseText: string;
    responseMeta?: Record<string, any>;
    modelUsed: string;
    inputTokens: number;
    outputTokens: number;
  }): Promise<AiCachedResponseEntry | null> {
    const cfg = getAiCostConfig();
    if (!cfg.cache.enabled) return null;
    if (!params.responseText || params.responseText.trim().length < 15) return null;

    const now = Date.now();
    const contextHash = computeContextHash(params.contextMeta);
    const key = computeExactCacheKey({
      prompt: params.prompt,
      contextHash,
      userScope: params.userScope,
    });

    const entry: AiCachedResponseEntry = {
      key,
      feature: params.feature,
      normalizedPrompt: normalizePromptForSemantic(params.prompt),
      keywords: extractSemanticKeywords(params.prompt),
      contextHash,
      contextMeta: { ...params.contextMeta },
      userScope: params.userScope,
      responseText: params.responseText,
      responseMeta: params.responseMeta,
      modelUsed: params.modelUsed,
      inputTokens: params.inputTokens,
      outputTokens: params.outputTokens,
      hitCount: 0,
      isFaq: false,
      createdAt: now,
      expiresAt: now + cfg.cache.ttlSeconds * 1000,
      lastAccessedAt: now,
    };

    Database.saveAiResponseCacheEntry(entry, cfg.cache.maxEntries);

    if (RedisCacheAdapter.isConfigured()) {
      await RedisCacheAdapter.set(key, JSON.stringify(entry), cfg.cache.ttlSeconds).catch(() => {});
    }

    return entry;
  }

  static async clearAll(): Promise<number> {
    const dbCleared = Database.clearAiResponseCache();
    const redisCleared = await RedisCacheAdapter.clearPrefix('aicache:').catch(() => 0);
    return Math.max(dbCleared, redisCleared);
  }

  static getStats() {
    const entries = Database.getAiResponseCacheEntries();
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
