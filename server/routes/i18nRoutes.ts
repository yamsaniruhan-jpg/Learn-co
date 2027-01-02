import express, { type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';

const router = express.Router();

const TEXT_MODEL = 'gemini-helium';
const MAX_BATCH_STRINGS = 60;
const MAX_STRING_CHARS = 320;
const MAX_CACHE_ENTRIES = 6_000;

// In-memory LRU-ish cache shared across visitors so repeated UI labels translate instantaneously.
const phraseCache = new Map<string, string>();

let cachedAi: GoogleGenAI | null = null;
let cachedKey: string | undefined;

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    cachedAi = null;
    cachedKey = undefined;
    return null;
  }
  if (!cachedAi || cachedKey !== apiKey) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return cachedAi;
}

function setCached(cacheKey: string, value: string) {
  if (phraseCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = phraseCache.keys().next().value;
    if (firstKey !== undefined) phraseCache.delete(firstKey);
  }
  phraseCache.set(cacheKey, value);
}

function safeJsonParse(raw: string | undefined): Record<string, string> | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : null;
  } catch {
    return null;
  }
}

const translateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    error: 'Too many translation requests. Please wait a moment.',
  },
  keyGenerator: (req: any) => req.user?.id || req.ip || 'anonymous',
  validate: { xForwardedForHeader: false, forwardedHeader: false, keyGeneratorIpFallback: false },
});

/**
 * Public, IP-rate-limited UI translator so both signed-in learners and
 * landing-page/guest visitors can use the entire website in any language.
 */
router.post('/translate', translateLimiter, async (req, res: Response) => {
  const targetLanguage =
    typeof req.body?.targetLanguage === 'string' ? req.body.targetLanguage.trim().slice(0, 60) : '';
  const rawStrings = req.body?.strings;

  if (!targetLanguage || !rawStrings || typeof rawStrings !== 'object' || Array.isArray(rawStrings)) {
    return res.status(400).json({
      success: false,
      error: 'Provide a targetLanguage and strings dictionary object.',
    });
  }

  const entries = Object.entries(rawStrings)
    .filter(([k, v]) => typeof k === 'string' && typeof v === 'string' && v.trim().length > 0)
    .slice(0, MAX_BATCH_STRINGS)
    .map(([k, v]) => [k, (v as string).trim().slice(0, MAX_STRING_CHARS)] as const);

  if (entries.length === 0) {
    return res.json({ success: true, targetLanguage, translations: {} });
  }

  // Serve cached hits immediately without calling Gemini
  const resolved: Record<string, string> = {};
  const missing: Record<string, string> = {};
  const normLang = targetLanguage.toLowerCase();

  for (const [k, text] of entries) {
    const cacheKey = `${normLang}::${text}`;
    const hit = phraseCache.get(cacheKey);
    if (hit) {
      resolved[k] = hit;
    } else {
      missing[k] = text;
    }
  }

  const missingEntries = Object.entries(missing);
  if (missingEntries.length === 0) {
    return res.json({ success: true, targetLanguage, translations: resolved, cached: true });
  }

  const ai = getClient();
  if (!ai) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'Automatic translation is not configured yet. Please check Settings > Secrets.',
    });
  }

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        `Translate every JSON string value into natural, concise ${targetLanguage} suitable for an educational web app interface.`,
        'Preserve brand names (LearnCo, AMI, XP, PDF, URL, YouTube, WAV, MD, AI) naturally where appropriate.',
        'Keep punctuation, numbers, and keyboard shortcuts (like ⌘ K) intact.',
        'Preserve every JSON key identically. Return only valid JSON.',
      ].join(' '),
      input: JSON.stringify(missing),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
      },
      store: false,
    });

    const parsed = safeJsonParse(interaction.output_text);
    if (!parsed) {
      return res.status(502).json({
        success: false,
        error: 'Could not parse translated text.',
      });
    }

    for (const [k, original] of missingEntries) {
      const translated = typeof parsed[k] === 'string' ? parsed[k].trim() : '';
      if (translated) {
        resolved[k] = translated;
        setCached(`${normLang}::${original}`, translated);
      }
    }

    return res.json({
      success: true,
      targetLanguage,
      translations: resolved,
    });
  } catch (err: any) {
    const msg = String(err?.message || err || '');
    const upper = msg.toUpperCase();
    if (err?.status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: 'Translation quota is temporarily exhausted. Please try again shortly.',
      });
    }
    if (upper.includes('API_KEY_INVALID') || err?.status === 403 || upper.includes('PERMISSION_DENIED')) {
      return res.status(503).json({
        success: false,
        code: 'GEMINI_NOT_CONFIGURED',
        error: 'Translation service could not authenticate. Please check Settings > Secrets.',
      });
    }
    return res.status(502).json({
      success: false,
      error: 'Failed to translate page text.',
    });
  }
});

export default router;
