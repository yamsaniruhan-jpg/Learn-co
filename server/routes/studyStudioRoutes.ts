import dns from 'node:dns/promises';
import net from 'node:net';
import express, { Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { requireAuth, type AuthenticatedRequest } from '../middleware/authMiddleware';
import aiRateLimiter from '../middleware/aiRateLimit';

const router = express.Router();

const TEXT_MODEL = 'gemini-helium';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
const PODCAST_TTS_MODEL = 'gemini-3.8-flash-tts';
const NARRATION_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

const MAX_SOURCE_CHARS = 30_000;
const MAX_ESSAY_CHARS = 25_000;
const MAX_AUDIO_BASE64_BYTES = 10 * 1024 * 1024;
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/aac',
  'audio/flac',
]);

let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;
let cachedKey: string | undefined;

function getGeminiClients(): { ai: GoogleGenAI; audioAi: GoogleGenAI } | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    cachedAi = null;
    cachedAudioAi = null;
    cachedKey = undefined;
    return null;
  }
  if (!cachedAi || !cachedAudioAi || cachedKey !== apiKey) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    // Audio transcription and TTS require v1beta (@google/genai 3.x defaults to v1).
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return { ai: cachedAi, audioAi: cachedAudioAi };
}

function languageInstruction(raw: unknown, headerFallback?: unknown): string {
  let lang = typeof raw === 'string' ? raw.trim() : '';
  if (!lang && typeof headerFallback === 'string') {
    const rawHeader = headerFallback.trim();
    if (rawHeader.startsWith('enc:')) {
      try {
        lang = decodeURIComponent(rawHeader.slice(4)).trim();
      } catch {
        lang = '';
      }
    } else {
      lang = rawHeader;
    }
  }
  lang = lang.slice(0, 60);
  if (!lang || /^en(-|$)|^english$/i.test(lang)) return '';
  return `IMPORTANT: Write all learner-facing output (titles, summaries, bullets, questions, options, explanations, feedback, narration, and dialogue) naturally and fluently in ${lang}.`;
}

function handleUpstreamError(res: Response, err: any, fallbackMessage: string) {
  const msg = String(err?.message || err || '');
  const upper = msg.toUpperCase();
  if (upper.includes('API_KEY_INVALID') || (err?.status === 400 && upper.includes('API KEY'))) {
    return res.status(400).json({
      success: false,
      code: 'API_KEY_INVALID',
      error: 'The configured API key is invalid. Please check Settings > Secrets.',
    });
  }
  if (err?.status === 403 || upper.includes('PERMISSION_DENIED')) {
    return res.status(403).json({
      success: false,
      code: 'PERMISSION_DENIED',
      error: 'The AI service rejected access for this key. Please check Settings > Secrets.',
    });
  }
  if (err?.status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      error: 'AI quota is temporarily exhausted. Please wait a moment and try again.',
    });
  }
  if (err?.status === 404 || upper.includes('NOT_FOUND')) {
    return res.status(502).json({
      success: false,
      code: 'MODEL_NOT_FOUND',
      error: 'The requested AI model endpoint was unavailable. Please try again shortly.',
    });
  }
  console.error('[StudyStudio Error]', msg.slice(0, 240));
  return res.status(502).json({
    success: false,
    code: 'AI_UPSTREAM_ERROR',
    error: fallbackMessage,
  });
}

function safeJsonParse<T>(raw: string | undefined, fallback: T | null = null): T | null {
  if (!raw) return fallback;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

function requireTextInput(value: unknown, maxLen: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function normalizeAudioMime(raw: unknown): string {
  const cleaned = String(raw || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (ALLOWED_AUDIO_MIMES.has(cleaned)) return cleaned;
  return 'audio/webm';
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === '::1' || low.startsWith('fe80:') || low.startsWith('fc') || low.startsWith('fd')) return true;
    if (low.startsWith('::ffff:')) return isPrivateOrBlockedIp(low.slice(7));
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https URLs are allowed.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Private or internal URLs are not allowed.');
  }
  const addresses = await dns.lookup(hostname, { all: true });
  if (!addresses.length || addresses.some((a) => isPrivateOrBlockedIp(a.address))) {
    throw new Error('Target host resolves to a restricted network address.');
  }
  return parsed;
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|br|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractYouTubeId(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0];
    return /^[\w-]{6,20}$/.test(id) ? id : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    const v = url.searchParams.get('v');
    if (v && /^[\w-]{6,20}$/.test(v)) return v;
    const match = url.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{6,20})/);
    if (match) return match[1];
  }
  return null;
}

// ---------------------------------------------------------------------------
// 0. Universal Language Translation (UI strings or arbitrary text)
// ---------------------------------------------------------------------------
router.post('/translate', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI translation is not configured yet. Please check Settings > Secrets.',
    });
  }

  const targetLanguage = requireTextInput(req.body?.targetLanguage, 60);
  const strings = req.body?.strings;
  if (!targetLanguage || !strings || typeof strings !== 'object' || Array.isArray(strings)) {
    return res.status(400).json({
      success: false,
      error: 'Provide a targetLanguage and strings dictionary object.',
    });
  }

  const entries = Object.entries(strings)
    .filter(([k, v]) => typeof k === 'string' && typeof v === 'string')
    .slice(0, 120);
  if (entries.length === 0) {
    return res.status(400).json({ success: false, error: 'No translatable strings provided.' });
  }

  const payload = Object.fromEntries(entries);
  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `Translate every JSON string value into natural, concise ${targetLanguage} suitable for a clean student learning app interface. Preserve all JSON keys identically. Return only valid JSON.`,
      input: JSON.stringify(payload),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
      },
      store: false,
    });
    const parsed = safeJsonParse<Record<string, string>>(interaction.output_text);
    if (!parsed || typeof parsed !== 'object') {
      return res.status(502).json({ success: false, error: 'Could not parse translated UI dictionary.' });
    }
    const clean: Record<string, string> = {};
    for (const [k] of entries) {
      if (typeof parsed[k] === 'string' && parsed[k].trim()) {
        clean[k] = parsed[k].trim();
      }
    }
    return res.json({ success: true, targetLanguage, translations: clean });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to translate interface text.');
  }
});

// ---------------------------------------------------------------------------
// 1. Audio Recap: Podcast Script Generation
// ---------------------------------------------------------------------------
router.post('/podcast/script', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI service is not configured yet. Please check Settings > Secrets.',
    });
  }

  const content = requireTextInput(req.body?.content, MAX_SOURCE_CHARS);
  const titleHint = requireTextInput(req.body?.title, 160);
  const format = req.body?.format === 'solo_lecture' ? 'solo_lecture' : 'dual_podcast';
  const length =
    req.body?.length === 'brief' ? 'brief' : req.body?.length === 'deep' ? 'deep' : 'standard';
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  if (content.length < 30) {
    return res.status(400).json({
      success: false,
      error: 'Please provide at least 30 characters of notes, a topic description, or reading text.',
    });
  }

  const lineTarget = length === 'brief' ? '6 to 8' : length === 'deep' ? '14 to 18' : '10 to 12';
  const speakerInstruction =
    format === 'solo_lecture'
      ? 'Use ONLY speaker "Alex" delivering a crisp, warm, engaging solo audio summary lecture.'
      : 'Alternate naturally between two hosts: "Alex" (enthusiastic lead host who introduces concepts and structures the discussion) and "Sam" (curious, sharp co-host who asks clarifying questions, adds analogies, and recaps exam traps). Include light natural backchanneling sparingly where natural.';

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are a world-class educational podcast writer.',
        `Write ${lineTarget} tight, natural spoken lines based strictly on the learner material.`,
        speakerInstruction,
        'Avoid markdown formatting or raw LaTeX braces. Keep each line crisp (1 to 3 sentences).',
        langRule,
      ]
        .filter(Boolean)
        .join(' '),
      input: `${titleHint ? `Suggested title: ${titleHint}\n\n` : ''}Study material:\n${content}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            durationEstimateMinutes: { type: 'number' },
            keyTakeaways: { type: 'array', items: { type: 'string' } },
            dialogue: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  speaker: { type: 'string', enum: ['Alex', 'Sam'] },
                  text: { type: 'string' },
                  style: { type: 'string' },
                },
                required: ['speaker', 'text'],
              },
            },
          },
          required: ['title', 'summary', 'durationEstimateMinutes', 'keyTakeaways', 'dialogue'],
        },
      },
      store: false,
    });

    const script = safeJsonParse<any>(interaction.output_text);
    if (!script || !Array.isArray(script.dialogue) || script.dialogue.length === 0) {
      return res.status(502).json({
        success: false,
        error: 'Could not generate a structured audio script. Please try again.',
      });
    }

    return res.json({
      success: true,
      script: {
        title: String(script.title || titleHint || 'Audio Recap').slice(0, 140),
        summary: String(script.summary || '').slice(0, 600),
        durationEstimateMinutes: Math.max(1, Math.min(20, Number(script.durationEstimateMinutes) || 2)),
        keyTakeaways: Array.isArray(script.keyTakeaways)
          ? script.keyTakeaways.map((item: unknown) => String(item).trim()).filter(Boolean).slice(0, 8)
          : [],
        dialogue: script.dialogue
          .map((line: any) => ({
            speaker: line?.speaker === 'Sam' && format !== 'solo_lecture' ? 'Sam' : 'Alex',
            text: String(line?.text || '').trim().slice(0, 900),
            style: line?.style ? String(line.style).trim().slice(0, 120) : undefined,
          }))
          .filter((line: any) => line.text.length > 0)
          .slice(0, 20),
      },
      modelUsed: TEXT_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to generate audio recap script.');
  }
});

// ---------------------------------------------------------------------------
// 1b. Audio Recap: Multi-Speaker or Solo WAV Synthesis
// ---------------------------------------------------------------------------
router.post('/podcast/synthesize', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI audio synthesis is not configured yet. Please check Settings > Secrets.',
    });
  }

  const rawLines = Array.isArray(req.body?.dialogue) ? req.body.dialogue : [];
  const lines = rawLines
    .map((item: any) => ({
      speaker: item?.speaker === 'Sam' ? 'Sam' : 'Alex',
      text: String(item?.text || '').trim().slice(0, 700),
      style: typeof item?.style === 'string' && item.style.trim() ? item.style.trim().slice(0, 100) : undefined,
    }))
    .filter((item: any) => item.text.length > 0)
    .slice(0, 18);

  if (lines.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Please generate or add at least one dialogue line before synthesizing audio.',
    });
  }

  const isDual = lines.some((l: any) => l.speaker === 'Sam');
  const voiceAlex = typeof req.body?.voiceAlex === 'string' ? req.body.voiceAlex.trim() : 'Puck';
  const voiceSam = typeof req.body?.voiceSam === 'string' ? req.body.voiceSam.trim() : 'Kore';
  const speechLang = typeof req.body?.speechLang === 'string' ? req.body.speechLang.trim().slice(0, 12) : 'en-US';
  const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
  const safeAlex = allowedVoices.has(voiceAlex) ? voiceAlex : 'Puck';
  const safeSam = allowedVoices.has(voiceSam) ? voiceSam : 'Kore';

  try {
    let interaction: any;
    if (isDual) {
      interaction = await clients.audioAi.interactions.create({
        model: PODCAST_TTS_MODEL,
        input: lines.map((line: any) => ({
          type: 'text' as const,
          text: `${line.speaker}: ${line.text}`,
          annotations: [
            {
              type: 'speech_metadata' as const,
              speaker: line.speaker,
              style:
                line.style ||
                (line.speaker === 'Alex'
                  ? 'Warm, engaging lead podcast host'
                  : 'Curious, articulate co-host'),
            },
          ],
        })),
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: 'Alex', voice: safeAlex },
              { speaker: 'Sam', voice: safeSam },
            ],
          },
        } as any,
        store: false,
      });
    } else {
      const fullText = lines.map((line: any) => line.text).join(' ');
      interaction = await clients.audioAi.interactions.create({
        model: NARRATION_TTS_MODEL,
        input: [
          {
            type: 'text',
            text: fullText.slice(0, 6000),
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Clear, encouraging academic narrator',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: speechLang || 'en-US', voice: safeAlex }],
        } as any,
        store: false,
      });
    }

    const audio = interaction?.output_audio;
    if (!audio?.data) {
      return res.status(502).json({
        success: false,
        error: 'No audio output was returned by the speech synthesizer.',
      });
    }

    return res.json({
      success: true,
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      modelUsed: isDual ? PODCAST_TTS_MODEL : NARRATION_TTS_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to synthesize audio recap.');
  }
});

// ---------------------------------------------------------------------------
// 2. Live Lecture: Audio File / Recording Transcription
// ---------------------------------------------------------------------------
router.post('/lecture/transcribe', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI transcription is not configured yet. Please check Settings > Secrets.',
    });
  }

  const rawData = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
  if (!rawData) {
    return res.status(400).json({
      success: false,
      error: 'No audio recording was provided.',
    });
  }

  const stripped = rawData.replace(/^data:[^;]+;base64,/i, '');
  if (stripped.length > Math.ceil((MAX_AUDIO_BASE64_BYTES * 4) / 3) + 128) {
    return res.status(413).json({
      success: false,
      error: 'Audio file is too large. Please keep recordings under 10 MB.',
    });
  }
  const mimeType = normalizeAudioMime(req.body?.mimeType);
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  try {
    const interaction = await clients.audioAi.interactions.create({
      model: TRANSCRIBE_MODEL,
      input: [
        {
          type: 'audio',
          data: stripped,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: `Transcribe this lecture accurately with clean punctuation and paragraph breaks. ${langRule}`,
        },
      ],
      store: false,
    });

    const transcript = (interaction.output_text || '').trim();
    if (!transcript) {
      return res.status(422).json({
        success: false,
        error: 'No speech was detected in the recording. Please try a clearer clip.',
      });
    }

    return res.json({
      success: true,
      transcript,
      modelUsed: TRANSCRIBE_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to transcribe lecture audio.');
  }
});

// ---------------------------------------------------------------------------
// 2b. Live Lecture: Transcript -> Structured Notes + Flashcards
// ---------------------------------------------------------------------------
router.post('/lecture/notes', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI note generation is not configured yet. Please check Settings > Secrets.',
    });
  }

  const transcript = requireTextInput(req.body?.transcript, MAX_SOURCE_CHARS);
  const titleHint = requireTextInput(req.body?.title, 160);
  const depth =
    req.body?.depth === 'summarized'
      ? 'summarized'
      : req.body?.depth === 'comprehensive'
        ? 'comprehensive'
        : 'standard';
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  if (transcript.length < 25) {
    return res.status(400).json({
      success: false,
      error: 'Please record or paste a lecture transcript of at least 25 characters.',
    });
  }

  const depthGuidance =
    depth === 'summarized'
      ? 'Keep sections ultra-concise: 2–3 tight sections with 2–3 crisp bullets each, 4 key terms, and 4 flashcards.'
      : depth === 'comprehensive'
        ? 'Produce thorough exam-ready lecture notes: 5–7 detailed sections with 4–6 rich bullets each, 8–10 key terms, 4 exam alerts, and 8–10 flashcards.'
        : 'Produce balanced study notes: 3–5 clear sections with 3–4 bullets each, 6 key terms, 3 exam alerts, and 6 flashcards.';

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `You are an expert academic note-taker. Convert a raw lecture transcript into clean, well-organized study notes, key term definitions, likely exam alerts, and active-recall flashcards. ${depthGuidance} ${langRule}`,
      input: `${titleHint ? `Lecture Title Hint: ${titleHint}\n\n` : ''}Transcript:\n${transcript}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            sections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  heading: { type: 'string' },
                  bullets: { type: 'array', items: { type: 'string' } },
                },
                required: ['heading', 'bullets'],
              },
            },
            keyTerms: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  definition: { type: 'string' },
                },
                required: ['term', 'definition'],
              },
            },
            examAlerts: { type: 'array', items: { type: 'string' } },
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string' },
                  back: { type: 'string' },
                },
                required: ['front', 'back'],
              },
            },
          },
          required: ['title', 'summary', 'sections', 'keyTerms', 'examAlerts', 'flashcards'],
        },
      },
      store: false,
    });

    const notes = safeJsonParse<any>(interaction.output_text);
    if (!notes || !Array.isArray(notes.sections)) {
      return res.status(502).json({
        success: false,
        error: 'Could not structure the lecture notes. Please try again.',
      });
    }

    return res.json({
      success: true,
      notes,
      modelUsed: TEXT_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to generate structured lecture notes.');
  }
});

// ---------------------------------------------------------------------------
// 3. Essay & Assignment Rubric Grader
// ---------------------------------------------------------------------------
router.post('/essay/grade', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI essay grading is not configured yet. Please check Settings > Secrets.',
    });
  }

  const essay = requireTextInput(req.body?.essay, MAX_ESSAY_CHARS);
  const prompt = requireTextInput(req.body?.prompt, 2000);
  const gradeLevel = requireTextInput(req.body?.gradeLevel, 80) || 'Undergraduate';
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);
  const rawCriteria = Array.isArray(req.body?.rubric) ? req.body.rubric : [];
  const rubric = rawCriteria
    .map((c: any) => ({
      name: String(c?.name || '').trim().slice(0, 80),
      weight: Math.max(5, Math.min(100, Number(c?.weight) || 20)),
      description: String(c?.description || '').trim().slice(0, 240),
    }))
    .filter((c: any) => c.name.length > 0)
    .slice(0, 8);

  if (essay.length < 60) {
    return res.status(400).json({
      success: false,
      error: 'Please paste at least 60 characters of your essay or assignment draft.',
    });
  }

  const effectiveRubric =
    rubric.length > 0
      ? rubric
      : [
          { name: 'Thesis & Focus', weight: 25, description: 'Clear central claim and consistent focus.' },
          { name: 'Evidence & Analysis', weight: 25, description: 'Relevant support and rigorous reasoning.' },
          { name: 'Structure & Flow', weight: 20, description: 'Logical paragraphing and transitions.' },
          { name: 'Style & Clarity', weight: 15, description: 'Academic tone, concision, and word choice.' },
          { name: 'Mechanics & Grammar', weight: 15, description: 'Correct grammar, punctuation, and citations.' },
        ];

  const wordCount = essay.split(/\s+/).filter(Boolean).length;

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        `You are an exacting, constructive ${gradeLevel} writing instructor grading an essay against a custom rubric.`,
        'For every annotation quote, copy an exact short phrase (6–20 words) from the student essay so it can be highlighted.',
        'Score fairly and give concrete, actionable rewrite suggestions. Keep level enum values strictly in English ("Exemplary", "Proficient", "Developing", "Needs Work").',
        langRule,
      ]
        .filter(Boolean)
        .join(' '),
      input: [
        prompt ? `Assignment Prompt:\n${prompt}\n` : '',
        `Rubric Criteria:\n${effectiveRubric
          .map((c) => `- ${c.name} (${c.weight} pts): ${c.description}`)
          .join('\n')}\n`,
        `Student Essay (${wordCount} words):\n${essay}`,
      ]
        .filter(Boolean)
        .join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallScore: { type: 'number' },
            letterGrade: { type: 'string' },
            summaryVerdict: { type: 'string' },
            criteriaScores: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  criterionName: { type: 'string' },
                  score: { type: 'number' },
                  maxScore: { type: 'number' },
                  level: { type: 'string', enum: ['Exemplary', 'Proficient', 'Developing', 'Needs Work'] },
                  feedback: { type: 'string' },
                },
                required: ['criterionName', 'score', 'maxScore', 'level', 'feedback'],
              },
            },
            annotations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  quote: { type: 'string' },
                  type: { type: 'string', enum: ['strength', 'suggestion', 'issue'] },
                  comment: { type: 'string' },
                  rewriteSuggestion: { type: 'string' },
                },
                required: ['quote', 'type', 'comment', 'rewriteSuggestion'],
              },
            },
            strengths: { type: 'array', items: { type: 'string' } },
            priorityFixes: { type: 'array', items: { type: 'string' } },
            revisedThesisSuggestion: { type: 'string' },
          },
          required: [
            'overallScore',
            'letterGrade',
            'summaryVerdict',
            'criteriaScores',
            'annotations',
            'strengths',
            'priorityFixes',
            'revisedThesisSuggestion',
          ],
        },
      },
      store: false,
    });

    const evaluation = safeJsonParse<any>(interaction.output_text);
    if (!evaluation || !Array.isArray(evaluation.criteriaScores)) {
      return res.status(502).json({
        success: false,
        error: 'Could not evaluate the essay against the rubric. Please try again.',
      });
    }

    return res.json({
      success: true,
      evaluation: {
        ...evaluation,
        overallScore: Math.max(0, Math.min(100, Math.round(Number(evaluation.overallScore) || 0))),
        wordCount,
      },
      modelUsed: TEXT_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to grade essay.');
  }
});

// ---------------------------------------------------------------------------
// 4. Narrated Visual Explainer Storyboard
// ---------------------------------------------------------------------------
router.post('/explainer/storyboard', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI explainer generation is not configured yet. Please check Settings > Secrets.',
    });
  }

  const topic = requireTextInput(req.body?.topic, 400);
  const context = requireTextInput(req.body?.context, MAX_SOURCE_CHARS);
  const sceneCount = Math.max(4, Math.min(8, Number(req.body?.sceneCount) || 5));
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  if (topic.length < 3 && context.length < 20) {
    return res.status(400).json({
      success: false,
      error: 'Please enter a concept topic or paste notes to turn into an explainer.',
    });
  }

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        `Design a crisp, visually varied ${sceneCount}-scene educational explainer storyboard.`,
        'Choose diagramType thoughtfully from: flow, comparison, cycle, timeline, formula, pillars.',
        'Provide 3 to 4 concise visual nodes per scene (short labels <= 4 words, details <= 14 words).',
        'Write warm, clear spoken narration (2–3 sentences per scene) suitable for TTS voiceover and a short subtitle caption.',
        langRule,
      ]
        .filter(Boolean)
        .join(' '),
      input: [
        topic ? `Concept / Topic: ${topic}` : '',
        context ? `Reference Material:\n${context}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            overview: { type: 'string' },
            estimatedTotalSeconds: { type: 'number' },
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sceneNumber: { type: 'number' },
                  title: { type: 'string' },
                  narration: { type: 'string' },
                  caption: { type: 'string' },
                  diagramType: {
                    type: 'string',
                    enum: ['flow', 'comparison', 'cycle', 'timeline', 'formula', 'pillars'],
                  },
                  nodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        detail: { type: 'string' },
                      },
                      required: ['label', 'detail'],
                    },
                  },
                  formula: { type: 'string' },
                  keyTakeaway: { type: 'string' },
                  durationSeconds: { type: 'number' },
                },
                required: [
                  'sceneNumber',
                  'title',
                  'narration',
                  'caption',
                  'diagramType',
                  'nodes',
                  'keyTakeaway',
                  'durationSeconds',
                ],
              },
            },
          },
          required: ['title', 'overview', 'estimatedTotalSeconds', 'scenes'],
        },
      },
      store: false,
    });

    const storyboard = safeJsonParse<any>(interaction.output_text);
    if (!storyboard || !Array.isArray(storyboard.scenes) || storyboard.scenes.length === 0) {
      return res.status(502).json({
        success: false,
        error: 'Could not generate an explainer storyboard. Please try again.',
      });
    }

    return res.json({
      success: true,
      storyboard,
      modelUsed: TEXT_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to generate explainer storyboard.');
  }
});

// ---------------------------------------------------------------------------
// 4b. Explainer Scene Voiceover Narration (Single Speaker TTS)
// ---------------------------------------------------------------------------
router.post('/explainer/narrate', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI narration is not configured yet. Please check Settings > Secrets.',
    });
  }

  const text = requireTextInput(req.body?.text, 2500);
  if (text.length < 5) {
    return res.status(400).json({ success: false, error: 'Narration text is empty.' });
  }

  const allowedVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
  const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice.trim() : 'Zephyr';
  const speechLang = typeof req.body?.speechLang === 'string' ? req.body.speechLang.trim().slice(0, 12) : 'en-US';
  const voice = allowedVoices.has(requestedVoice) ? requestedVoice : 'Zephyr';

  try {
    const interaction = await clients.audioAi.interactions.create({
      model: NARRATION_TTS_MODEL,
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Clear, engaging visual explainer narrator',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ language: speechLang || 'en-US', voice }],
      } as any,
      store: false,
    });

    const audio = interaction?.output_audio;
    if (!audio?.data) {
      return res.status(502).json({
        success: false,
        error: 'No narration audio was returned.',
      });
    }

    return res.json({
      success: true,
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      modelUsed: NARRATION_TTS_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to synthesize narration audio.');
  }
});

// ---------------------------------------------------------------------------
// 5. Study Arcade: Extract Playable Term/Definition Deck from Raw Notes
// ---------------------------------------------------------------------------
router.post('/arcade/extract', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI deck extraction is not configured yet. Please check Settings > Secrets.',
    });
  }

  const text = requireTextInput(req.body?.text, MAX_SOURCE_CHARS);
  const titleHint = requireTextInput(req.body?.title, 120);
  const count = Math.max(4, Math.min(16, Number(req.body?.count) || 8));
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  if (text.length < 30) {
    return res.status(400).json({
      success: false,
      error: 'Paste at least 30 characters of notes to extract game cards.',
    });
  }

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `Extract exactly ${count} crisp, distinct study game cards (term and short definition <= 14 words) from the material. Make every term and definition unambiguous so matching games play cleanly. ${langRule}`,
      input: `${titleHint ? `Topic: ${titleHint}\n\n` : ''}${text}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            subject: { type: 'string' },
            cards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  definition: { type: 'string' },
                },
                required: ['term', 'definition'],
              },
            },
          },
          required: ['title', 'subject', 'cards'],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<any>(interaction.output_text);
    if (!parsed || !Array.isArray(parsed.cards) || parsed.cards.length < 2) {
      return res.status(502).json({
        success: false,
        error: 'Could not extract playable cards from those notes. Please try again.',
      });
    }

    return res.json({
      success: true,
      deck: {
        id: `deck_${Date.now()}`,
        title: String(parsed.title || titleHint || 'Custom Study Deck').slice(0, 100),
        subject: String(parsed.subject || 'General').slice(0, 60),
        cards: parsed.cards.slice(0, 16).map((c: any, idx: number) => ({
          id: `c_${Date.now()}_${idx}`,
          term: String(c?.term || '').trim().slice(0, 80),
          definition: String(c?.definition || '').trim().slice(0, 180),
        })),
        createdAt: new Date().toISOString(),
      },
      modelUsed: TEXT_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to extract study game cards.');
  }
});

// ---------------------------------------------------------------------------
// 6. YouTube & Web URL Safe Importer for Study Sets
// ---------------------------------------------------------------------------
router.post('/import-url', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const rawUrl = requireTextInput(req.body?.url, 1500);
  if (!rawUrl) {
    return res.status(400).json({ success: false, error: 'Please paste a YouTube or web article URL.' });
  }

  let safeUrl: URL;
  try {
    safeUrl = await assertSafePublicUrl(rawUrl);
  } catch (err: any) {
    return res.status(400).json({
      success: false,
      error: err?.message || 'That URL cannot be imported.',
    });
  }

  const ytId = extractYouTubeId(safeUrl);
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);
  let extractedTitle = safeUrl.hostname;
  let extractedBody = '';

  try {
    if (ytId) {
      // YouTube oEmbed gives reliable title & author metadata without executing scripts
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (oembedRes.ok) {
        const meta = (await oembedRes.json()) as { title?: string; author_name?: string };
        extractedTitle = meta.title || `YouTube Lecture (${ytId})`;
        extractedBody = `YouTube Video: ${extractedTitle}\nChannel: ${meta.author_name || 'Unknown'}\nURL: https://www.youtube.com/watch?v=${ytId}`;
      }
      // Best-effort fetch of public video description from watch page HTML
      try {
        const watchRes = await fetch(`https://www.youtube.com/watch?v=${ytId}`, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(7000),
        });
        if (watchRes.ok) {
          const html = await watchRes.text();
          const descMatch = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
          if (descMatch?.[1]) {
            const unescaped = JSON.parse(`"${descMatch[1]}"`);
            if (typeof unescaped === 'string' && unescaped.trim()) {
              extractedBody += `\n\nDescription:\n${unescaped.slice(0, 6000)}`;
            }
          }
        }
      } catch {
        // Metadata alone is still useful
      }
    } else {
      const pageRes = await fetch(safeUrl.toString(), {
        headers: { 'User-Agent': 'LearnCoStudyImporter/1.0' },
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
      });
      if (pageRes.status >= 300 && pageRes.status < 400) {
        return res.status(400).json({
          success: false,
          error: 'Redirecting URLs are not followed automatically. Please paste the final article URL.',
        });
      }
      if (!pageRes.ok) {
        return res.status(502).json({
          success: false,
          error: `Could not fetch URL (${pageRes.status}). Paste the article text directly instead.`,
        });
      }
      const ctype = pageRes.headers.get('content-type') || '';
      if (!/text\/html|text\/plain|application\/xhtml/i.test(ctype)) {
        return res.status(400).json({
          success: false,
          error: 'URL must point to a readable web page or plain text document.',
        });
      }
      const rawHtml = (await pageRes.text()).slice(0, 400_000);
      const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      extractedTitle = titleMatch ? stripHtmlToText(titleMatch[1]).slice(0, 140) : safeUrl.hostname;
      extractedBody = stripHtmlToText(rawHtml).slice(0, 14_000);
    }
  } catch (err: any) {
    return res.status(502).json({
      success: false,
      error: 'Could not reach that URL. Check the link or paste the text directly.',
    });
  }

  // Optional AI cleanup & summary when Gemini is configured
  const clients = getGeminiClients();
  if (clients && extractedBody.length >= 25) {
    try {
      const interaction = await clients.ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: `Convert this imported ${ytId ? 'YouTube video metadata and description' : 'web article'} into clean, structured study notes with a short overview and key bullet points ready for quizzes and flashcards. ${langRule}`,
        input: `Title: ${extractedTitle}\n\nSource text:\n${extractedBody.slice(0, 12_000)}`,
        store: false,
      });
      if (interaction.output_text?.trim()) {
        extractedBody = interaction.output_text.trim();
      }
    } catch {
      // Keep raw extracted text if AI summarization hits a transient error
    }
  }

  return res.json({
    success: true,
    item: {
      id: `src_${Date.now()}`,
      kind: ytId ? 'youtube' : 'url',
      title: extractedTitle,
      content: extractedBody.slice(0, MAX_SOURCE_CHARS),
      sourceUrl: safeUrl.toString(),
      addedAt: new Date().toISOString(),
    },
  });
});

// ---------------------------------------------------------------------------
// 7. Adaptive Confidence-Rated Quiz (QuizFetch-style)
// ---------------------------------------------------------------------------
router.post('/quiz/generate', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI quiz generation is not configured yet. Please check Settings > Secrets.',
    });
  }

  const content = requireTextInput(req.body?.content, MAX_SOURCE_CHARS);
  const count = Math.max(4, Math.min(15, Number(req.body?.count) || 8));
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  if (content.length < 30) {
    return res.status(400).json({
      success: false,
      error: 'Provide at least 30 characters of study material to generate an adaptive quiz.',
    });
  }

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `Generate ${count} high-yield multiple-choice questions strictly from the material. Each question must have exactly 4 distinct options, a valid correctIndex (0..3), a concise topic label, and a clear explanation. ${langRule}`,
      input: content,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  topic: { type: 'string' },
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                },
                required: ['topic', 'question', 'options', 'correctIndex', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<any>(interaction.output_text);
    const questions = Array.isArray(parsed?.questions)
      ? parsed.questions
          .filter((q: any) => Array.isArray(q?.options) && q.options.length >= 2)
          .slice(0, count)
          .map((q: any, idx: number) => ({
            id: `aq_${Date.now()}_${idx}`,
            topic: String(q.topic || 'Core Concept').slice(0, 60),
            question: String(q.question || '').trim(),
            options: q.options.slice(0, 4).map((o: unknown) => String(o).trim()),
            correctIndex: Math.max(0, Math.min(q.options.slice(0, 4).length - 1, Number(q.correctIndex) || 0)),
            explanation: String(q.explanation || '').trim(),
          }))
      : [];

    if (questions.length === 0) {
      return res.status(502).json({ success: false, error: 'Could not generate quiz questions. Please try again.' });
    }

    return res.json({ success: true, questions, modelUsed: TEXT_MODEL });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to generate adaptive quiz.');
  }
});

// ---------------------------------------------------------------------------
// 8. Timed Practice Exam Simulator
// ---------------------------------------------------------------------------
router.post('/exam/generate', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI practice exam generation is not configured yet. Please check Settings > Secrets.',
    });
  }

  const content = requireTextInput(req.body?.content, MAX_SOURCE_CHARS);
  const titleHint = requireTextInput(req.body?.title, 120) || 'Practice Exam';
  const count = Math.max(5, Math.min(20, Number(req.body?.count) || 10));
  const durationMinutes = Math.max(5, Math.min(90, Number(req.body?.durationMinutes) || Math.ceil(count * 1.5)));
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  if (content.length < 30) {
    return res.status(400).json({
      success: false,
      error: 'Provide at least 30 characters of study material to generate a practice test.',
    });
  }

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `Build a realistic timed practice exam with ${count} balanced multiple-choice questions (mix of easy, medium, hard) testing deep comprehension of the material. Keep difficulty enum values strictly in English ("easy", "medium", "hard"). Each question needs 4 options, correctIndex (0..3), topic, and explanation. ${langRule}`,
      input: `Exam Title: ${titleHint}\n\nStudy Material:\n${content}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  topic: { type: 'string' },
                  difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                },
                required: ['topic', 'difficulty', 'question', 'options', 'correctIndex', 'explanation'],
              },
            },
          },
          required: ['title', 'questions'],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<any>(interaction.output_text);
    const questions = Array.isArray(parsed?.questions)
      ? parsed.questions
          .filter((q: any) => Array.isArray(q?.options) && q.options.length >= 2)
          .slice(0, count)
          .map((q: any, idx: number) => ({
            id: `pe_${Date.now()}_${idx}`,
            topic: String(q.topic || 'General').slice(0, 60),
            difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
            question: String(q.question || '').trim(),
            options: q.options.slice(0, 4).map((o: unknown) => String(o).trim()),
            correctIndex: Math.max(0, Math.min(q.options.slice(0, 4).length - 1, Number(q.correctIndex) || 0)),
            explanation: String(q.explanation || '').trim(),
          }))
      : [];

    if (questions.length === 0) {
      return res.status(502).json({ success: false, error: 'Could not generate practice test questions.' });
    }

    return res.json({
      success: true,
      exam: {
        title: String(parsed?.title || titleHint).slice(0, 120),
        durationMinutes,
        questions,
      },
      modelUsed: TEXT_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to generate practice test.');
  }
});

// ---------------------------------------------------------------------------
// 9. Grounded AI Tutor Chat with Inline Passage Citations (YouLearn-style)
// ---------------------------------------------------------------------------
router.post('/tutor/ask', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI tutor is not configured yet. Please check Settings > Secrets.',
    });
  }

  const question = requireTextInput(req.body?.question, 2000);
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);
  const mode =
    req.body?.mode === 'eli5'
      ? 'Explain using plain language and concrete everyday analogies.'
      : req.body?.mode === 'socratic'
        ? 'Teach Socratically: answer concisely, then end with one sharp guiding question.'
        : req.body?.mode === 'exam'
          ? 'Focus on high-yield exam concepts, definitions, and common test traps.'
          : 'Give a crisp, accurate, student-friendly explanation.';

  const rawPassages = Array.isArray(req.body?.passages) ? req.body.passages : [];
  const passages = rawPassages
    .slice(0, 40)
    .map((p: any, idx: number) => ({
      id: Number(p?.id) || idx + 1,
      sourceTitle: String(p?.sourceTitle || 'Source').trim().slice(0, 100),
      text: String(p?.text || '').trim().slice(0, 1200),
    }))
    .filter((p: { text: string }) => p.text.length > 0);

  if (!question || passages.length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Ask a question and provide at least one source passage.',
    });
  }

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
  const historyText = rawHistory
    .filter((m: any) => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
    .map((m: any) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content.trim().slice(0, 700)}`)
    .join('\n');

  const numberedContext = passages
    .map((p: { id: number; sourceTitle: string; text: string }) => `[${p.id}] (${p.sourceTitle}): ${p.text}`)
    .join('\n\n');

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are a grounded AI study tutor. Answer strictly using the numbered source passages provided.',
        'Include inline citation markers like [1] or [2] inside your answer wherever a claim comes from a passage.',
        'If the sources do not cover the question, state that clearly and still suggest what to look up.',
        'Return 3 short, useful follow-up question prompts.',
        mode,
        langRule,
      ]
        .filter(Boolean)
        .join(' '),
      input: [
        `Numbered Source Passages:\n${numberedContext}`,
        historyText ? `Recent Conversation:\n${historyText}` : '',
        `Student Question: ${question}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            citedRefs: { type: 'array', items: { type: 'integer' } },
            followUps: { type: 'array', items: { type: 'string' } },
          },
          required: ['answer', 'citedRefs', 'followUps'],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<any>(interaction.output_text);
    const answer = String(parsed?.answer || '').trim();
    if (!answer) {
      return res.status(502).json({
        success: false,
        error: 'Could not generate a grounded answer. Please try again.',
      });
    }

    const passageMap = new Map<number, { id: number; sourceTitle: string; text: string }>(
      passages.map((p: { id: number; sourceTitle: string; text: string }) => [p.id, p])
    );
    const refs = new Set<number>();
    if (Array.isArray(parsed?.citedRefs)) {
      for (const r of parsed.citedRefs) {
        const n = Number(r);
        if (passageMap.has(n)) refs.add(n);
      }
    }
    const inlineMatches = answer.match(/\[(\d+)\]/g) || [];
    for (const token of inlineMatches) {
      const n = Number(token.slice(1, -1));
      if (passageMap.has(n)) refs.add(n);
    }

    const citations = Array.from(refs)
      .slice(0, 8)
      .map((num) => {
        const p = passageMap.get(num)!;
        return {
          refNumber: num,
          sourceTitle: p.sourceTitle,
          quote: p.text.slice(0, 180),
        };
      });

    const followUps = Array.isArray(parsed?.followUps)
      ? parsed.followUps.map((f: unknown) => String(f).trim()).filter(Boolean).slice(0, 3)
      : [];

    return res.json({
      success: true,
      answer,
      citations,
      followUps,
      modelUsed: TEXT_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to answer from your study sources.');
  }
});

// ---------------------------------------------------------------------------
// 10. Source Auto-Chapters & Timestamps
// ---------------------------------------------------------------------------
router.post('/source/chapters', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI chapter generation is not configured yet. Please check Settings > Secrets.',
    });
  }

  const rawPassages = Array.isArray(req.body?.passages) ? req.body.passages : [];
  const passages = rawPassages
    .slice(0, 40)
    .map((p: any, idx: number) => ({
      id: Number(p?.id) || idx + 1,
      sourceTitle: String(p?.sourceTitle || 'Source').trim().slice(0, 100),
      text: String(p?.text || '').trim().slice(0, 1000),
    }))
    .filter((p: { text: string }) => p.text.length > 0);

  if (passages.length === 0) {
    return res.status(400).json({ success: false, error: 'Add source content before generating chapters.' });
  }

  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);
  const numbered = passages
    .map((p: { id: number; sourceTitle: string; text: string }) => `[${p.id}] ${p.text}`)
    .join('\n\n');

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'Organize this learning material into 3 to 7 sequential, digestible chapters.',
        'For each chapter, provide an estimated timestamp or section label (e.g., "00:00" or "Section 1"), concise title, 1–2 sentence summary, a short exact quote, and the matching passageRef integer from the numbered input.',
        langRule,
      ]
        .filter(Boolean)
        .join(' '),
      input: numbered,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            chapters: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  index: { type: 'integer' },
                  timestamp: { type: 'string' },
                  title: { type: 'string' },
                  summary: { type: 'string' },
                  keyQuote: { type: 'string' },
                  passageRef: { type: 'integer' },
                },
                required: ['index', 'timestamp', 'title', 'summary', 'keyQuote', 'passageRef'],
              },
            },
          },
          required: ['chapters'],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<any>(interaction.output_text);
    const validIds = new Set<number>(passages.map((p: { id: number }) => p.id));
    const chapters = Array.isArray(parsed?.chapters)
      ? parsed.chapters.slice(0, 10).map((c: any, idx: number) => {
          const ref = Number(c?.passageRef);
          return {
            index: idx + 1,
            timestamp: String(c?.timestamp || `Part ${idx + 1}`).slice(0, 24),
            title: String(c?.title || `Chapter ${idx + 1}`).slice(0, 100),
            summary: String(c?.summary || '').trim().slice(0, 360),
            keyQuote: String(c?.keyQuote || '').trim().slice(0, 200),
            passageRef: validIds.has(ref) ? ref : passages[Math.min(idx, passages.length - 1)].id,
          };
        })
      : [];

    if (chapters.length === 0) {
      return res.status(502).json({ success: false, error: 'Could not extract chapters from this source.' });
    }

    return res.json({ success: true, chapters, modelUsed: TEXT_MODEL });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to generate chapters.');
  }
});

// ---------------------------------------------------------------------------
// 11. Space / Source Smart Summary & Structured Notes
// ---------------------------------------------------------------------------
router.post('/source/summary', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI summary generation is not configured yet. Please check Settings > Secrets.',
    });
  }

  const content = requireTextInput(req.body?.content, MAX_SOURCE_CHARS);
  const titleHint = requireTextInput(req.body?.title, 140);
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  if (content.length < 30) {
    return res.status(400).json({
      success: false,
      error: 'Provide at least 30 characters of material to summarize.',
    });
  }

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'Write a crystal-clear study guide summary: a sharp 2-sentence TL;DR, 4 to 6 key takeaways, 3 to 5 thematic sections with concise bullet points, and 2 to 4 likely exam traps or misconceptions.',
        langRule,
      ]
        .filter(Boolean)
        .join(' '),
      input: `${titleHint ? `Title: ${titleHint}\n\n` : ''}${content}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            tldr: { type: 'string' },
            keyTakeaways: { type: 'array', items: { type: 'string' } },
            sections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  heading: { type: 'string' },
                  points: { type: 'array', items: { type: 'string' } },
                },
                required: ['heading', 'points'],
              },
            },
            examTraps: { type: 'array', items: { type: 'string' } },
          },
          required: ['title', 'tldr', 'keyTakeaways', 'sections', 'examTraps'],
        },
      },
      store: false,
    });

    const summary = safeJsonParse<any>(interaction.output_text);
    if (!summary || !summary.tldr || !Array.isArray(summary.sections)) {
      return res.status(502).json({ success: false, error: 'Could not generate summary notes.' });
    }

    return res.json({ success: true, summary, modelUsed: TEXT_MODEL });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to generate summary notes.');
  }
});

// ---------------------------------------------------------------------------
// 12. Interactive Concept Mind Map Generator
// ---------------------------------------------------------------------------
router.post('/source/mindmap', requireAuth, aiRateLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const clients = getGeminiClients();
  if (!clients) {
    return res.status(503).json({
      success: false,
      code: 'GEMINI_NOT_CONFIGURED',
      error: 'AI mind map generation is not configured yet. Please check Settings > Secrets.',
    });
  }

  const content = requireTextInput(req.body?.content, MAX_SOURCE_CHARS);
  const titleHint = requireTextInput(req.body?.title, 120) || 'Concept Map';
  const langRule = languageInstruction(req.body?.language, req.headers['x-learnco-language']);

  if (content.length < 30) {
    return res.status(400).json({
      success: false,
      error: 'Provide at least 30 characters of material to build a mind map.',
    });
  }

  try {
    const interaction = await clients.ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'Build a clean hierarchical concept mind map from this study material.',
        'Include exactly 1 root node (id: "root", level: 0, no parentId), 3 to 5 primary branch nodes (level: 1, parentId: "root"), and 2 to 3 concise leaf nodes under each branch (level: 2, parentId set to that branch id).',
        'Keep every node label <= 4 words and detail <= 18 words so the graph stays spacious and readable.',
        langRule,
      ]
        .filter(Boolean)
        .join(' '),
      input: `Topic: ${titleHint}\n\nMaterial:\n${content}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            nodes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  detail: { type: 'string' },
                  level: { type: 'integer' },
                  parentId: { type: 'string' },
                },
                required: ['id', 'label', 'detail', 'level'],
              },
            },
          },
          required: ['title', 'nodes'],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse<any>(interaction.output_text);
    const rawNodes = Array.isArray(parsed?.nodes) ? parsed.nodes : [];
    const nodes = rawNodes.slice(0, 22).map((n: any, idx: number) => {
      const level = n?.level === 0 ? 0 : n?.level === 1 ? 1 : 2;
      return {
        id: String(n?.id || `n_${idx}`).slice(0, 40),
        label: String(n?.label || `Node ${idx + 1}`).trim().slice(0, 50),
        detail: String(n?.detail || '').trim().slice(0, 200),
        level,
        parentId: level === 0 ? undefined : String(n?.parentId || 'root').slice(0, 40),
      };
    });

    if (nodes.length < 3) {
      return res.status(502).json({ success: false, error: 'Could not construct a concept mind map.' });
    }

    return res.json({
      success: true,
      mindMap: {
        title: String(parsed?.title || titleHint).slice(0, 100),
        nodes,
      },
      modelUsed: TEXT_MODEL,
    });
  } catch (err) {
    return handleUpstreamError(res, err, 'Failed to generate concept mind map.');
  }
});

export default router;
