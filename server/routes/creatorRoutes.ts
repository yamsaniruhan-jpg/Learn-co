import crypto from 'node:crypto';
import { Router, Response } from 'express';
import { ThinkingLevel } from '@google/genai';
import { Database } from '../db';
import { flushCurrentState } from '../services/flushCurrentState';
import { persistGamificationToSql } from '../../src/db/persistence';
import { requireAuth, AuthenticatedRequest } from '../middleware/authMiddleware';
import {
  CreatorResource,
  CreatorResourceType,
  CreatorResourceContent,
  CreatorSource,
  GenerateResourceRequest,
} from '../../src/types/creator';
import { convertCreatorQuiz } from '../services/creatorQuizConversion';
import { DAILY_ARTIFACTS_LIMIT, DAILY_SOURCES_UPLOAD_LIMIT } from '../../src/types/auth';
import {
  extractPdfText,
  extractUrlText,
  ExtractionError,
  MAX_EXTRACTED_CHARS,
  MAX_PDF_BYTES,
  MAX_TEXT_SOURCE_BYTES,
  normaliseWhitespace,
} from '../services/documentExtraction';
import { AiGateway, AiUnavailableError } from '../services/aiGateway';
import { AiCreditError, AiLimitError } from '../services/aiCostControlService';
import {
  AiStudyPolicyError,
  assertStudyPayloadAllowed,
  assertStudyQueryAllowed,
} from '../services/studyGuardrail';
import { resourceToPlainText } from '../../src/utils/textSanitizer';

const router = Router();

const SUPPORTED_RESOURCE_TYPES: CreatorResourceType[] = [
  'summary',
  'notes',
  'slides',
  'quiz',
  'flashcards',
  'worksheet',
  'mindmap',
  'key_concepts',
];
const SUPPORTED_SUBJECTS = ['math', 'cs', 'physics', 'chemistry', 'biology', 'english', 'data_science'];
const SUPPORTED_DIFFICULTIES = ['easy', 'easy_medium', 'medium', 'medium_hard', 'hard'];
const SUPPORTED_BLOOM_LEVELS = new Set(['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate']);

// In-flight and short-window idempotency / duplicate-submission guards
const inFlightSourceKeys = new Map<string, Promise<CreatorSource>>();
const inFlightGenerations = new Map<string, Promise<{
  resource: CreatorResource;
  creditsMeta: { creditsCharged?: number; creditsRemaining?: number; cacheHit?: boolean };
}>>();
const completedIdempotencyResults = new Map<string, {
  resourceId: string;
  userId: string;
  expiresAt: number;
  creditsMeta: { creditsCharged?: number; creditsRemaining?: number; cacheHit?: boolean };
}>();
const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;

function pruneIdempotencyCache(): void {
  const now = Date.now();
  for (const [key, entry] of completedIdempotencyResults.entries()) {
    if (entry.expiresAt <= now) {
      completedIdempotencyResults.delete(key);
    }
  }
}

function hashKey(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 32);
}

function canonicalizeUrlForDedup(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    parsed.hostname = parsed.hostname.toLowerCase();
    if ((parsed.protocol === 'https:' && parsed.port === '443') ||
        (parsed.protocol === 'http:' && parsed.port === '80')) {
      parsed.port = '';
    }
    return parsed.toString();
  } catch {
    return rawUrl.trim();
  }
}

/** Extract balanced or fenced JSON from an LLM response safely. */
export function extractJsonFromAiText(raw: unknown): any {
  let text = String(raw ?? '').trim();
  if (!text) {
    throw new AiUnavailableError('AI returned empty synthesis payload.', 'AI_PARSE_ERROR', 503);
  }

  // Strip optional markdown code fences anywhere around the JSON block
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fencedMatch && fencedMatch[1]?.trim()) {
    text = fencedMatch[1].trim();
  }

  const tryParseCandidate = (candidate: string): any | undefined => {
    const cleaned = candidate.trim();
    if (!cleaned) return undefined;
    try {
      return JSON.parse(cleaned);
    } catch {
      // Repair trailing commas before } or ] (a frequent LLM quirk) without altering string literals
      const withoutTrailingCommas = cleaned.replace(/,\s*([}\]])/g, '$1');
      if (withoutTrailingCommas !== cleaned) {
        try {
          return JSON.parse(withoutTrailingCommas);
        } catch {
          return undefined;
        }
      }
      return undefined;
    }
  };

  const direct = tryParseCandidate(text);
  if (direct !== undefined) return direct;

  // Scan for the first balanced {...} or [...] outside string literals
  const startIndex = text.search(/[{[]/);
  if (startIndex >= 0) {
    const openChar = text[startIndex];
    const closeChar = openChar === '{' ? '}' : ']';
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = startIndex; i < text.length; i += 1) {
      const ch = text[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === openChar) {
        depth += 1;
      } else if (ch === closeChar) {
        depth -= 1;
        if (depth === 0) {
          const balanced = text.slice(startIndex, i + 1);
          const parsedBalanced = tryParseCandidate(balanced);
          if (parsedBalanced !== undefined) return parsedBalanced;
          break;
        }
      }
    }
  }

  throw new AiUnavailableError('AI synthesis returned malformed JSON. Please retry.', 'AI_PARSE_ERROR', 503);
}

function buildSafeExportFilename(title: string, ext: string): string {
  const slug = String(title || 'study_resource')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return `${slug || 'study_resource'}.${ext}`;
}

export function buildResourceMarkdownExport(resource: CreatorResource): string {
  let markdown = `# ${resource.title}\n\n`;
  markdown += `* **Type**: ${resource.resourceType.replace(/_/g, ' ').toUpperCase()}\n`;
  markdown += `* **Subject**: ${resource.subjectId}\n`;
  markdown += `* **Difficulty**: ${resource.difficulty}\n`;
  markdown += `* **Version**: v${resource.version}\n`;
  markdown += `* **Visibility**: ${resource.isPublic ? 'Public' : 'Private'}\n`;
  markdown += `* **Created At**: ${new Date(resource.createdAt).toISOString()}\n\n---\n\n`;

  const c = resource.content || {};

  if (resource.resourceType === 'flashcards' && Array.isArray(c.flashcards)) {
    markdown += `## Flashcard Deck (${c.flashcards.length} Cards)\n\n`;
    c.flashcards.forEach((fc, idx) => {
      markdown += `### Card ${idx + 1}: ${fc.front}\n\n`;
      markdown += `**Answer**: ${fc.back}\n\n`;
      if (fc.formula) markdown += `> **Formula**: $$${fc.formula.replace(/^\$\$|\$\$/g, '')}$$\n\n`;
      if (fc.hint) markdown += `*Hint*: ${fc.hint}\n\n`;
    });
  } else if (resource.resourceType === 'quiz' && Array.isArray(c.quiz)) {
    markdown += `## Diagnostic Quiz (${c.quiz.length} Questions)\n\n`;
    c.quiz.forEach((q, idx) => {
      markdown += `### Question ${idx + 1}: ${q.question}\n\n`;
      q.options.forEach((opt, oIdx) => {
        const isCorrect = oIdx === q.correctIndex;
        markdown += `* [${isCorrect ? 'x' : ' '}] **Option ${String.fromCharCode(65 + oIdx)}**: ${opt}${isCorrect ? ' *(Correct)*' : ''}\n`;
      });
      markdown += `\n**Explanation**: ${q.explanation}\n\n`;
      if (q.hints?.length) {
        markdown += `*Hint*: ${q.hints[0]}\n\n`;
      }
    });
  } else if (resource.resourceType === 'summary' && c.summary) {
    markdown += `## Executive Summary\n\n${c.summary.executiveSummary}\n\n`;
    if (c.summary.theoremsAndPrinciples?.length) {
      markdown += `### Key Theorems & Principles\n\n`;
      c.summary.theoremsAndPrinciples.forEach((t) => {
        markdown += `#### ${t.name}\n\n${t.statement}\n\n`;
        if (t.formula) markdown += `$$${t.formula.replace(/^\$\$|\$\$/g, '')}$$\n\n`;
        if (t.significance) markdown += `*Significance*: ${t.significance}\n\n`;
      });
    }
    if (c.summary.misconceptions?.length) {
      markdown += `### Common Misconceptions & Corrections\n\n`;
      c.summary.misconceptions.forEach((m) => {
        markdown += `* **Misconception**: ${m.misconception}\n  * **Correction**: ${m.correction}\n`;
      });
      markdown += `\n`;
    }
    if (c.summary.actionableTakeaways?.length) {
      markdown += `### Actionable Takeaways\n\n`;
      c.summary.actionableTakeaways.forEach((step) => {
        markdown += `* ${step}\n`;
      });
      markdown += `\n`;
    }
  } else if (resource.resourceType === 'notes' && c.notes) {
    if (c.notes.overview) {
      markdown += `## Overview\n\n${c.notes.overview}\n\n`;
    }
    if (c.notes.sections?.length) {
      c.notes.sections.forEach((sec, idx) => {
        markdown += `## ${idx + 1}. ${sec.heading}\n\n${sec.markdownContent}\n\n`;
        if (sec.formulas?.length) {
          sec.formulas.forEach((f) => {
            markdown += `$$${f.replace(/^\$\$|\$\$/g, '')}$$\n\n`;
          });
        }
      });
    }
    if (c.notes.keyDerivations?.length) {
      markdown += `## Key Derivations\n\n`;
      c.notes.keyDerivations.forEach((d) => {
        markdown += `### ${d.name}\n\n`;
        d.steps.forEach((step, sIdx) => {
          markdown += `${sIdx + 1}. ${step}\n`;
        });
        markdown += `\n`;
      });
    }
  } else if (resource.resourceType === 'slides' && Array.isArray(c.slides)) {
    markdown += `## Presentation Slides (${c.slides.length} Slides)\n\n`;
    c.slides.forEach((s, idx) => {
      markdown += `### Slide ${s.slideNumber || idx + 1}: ${s.title}\n\n`;
      if (s.subtitle) markdown += `*${s.subtitle}*\n\n`;
      if (s.bullets?.length) {
        s.bullets.forEach((b) => {
          markdown += `* ${b}\n`;
        });
        markdown += `\n`;
      }
      if (s.calloutFormula) markdown += `> **Key Formula**: $$${s.calloutFormula.replace(/^\$\$|\$\$/g, '')}$$\n\n`;
      if (s.speakerNotes) markdown += `**Speaker Notes**: ${s.speakerNotes}\n\n`;
      markdown += `---\n\n`;
    });
  } else if (resource.resourceType === 'worksheet' && c.worksheet) {
    markdown += `## ${c.worksheet.title}\n\n*Instructions: ${c.worksheet.instructions}*\n\n`;
    c.worksheet.problems.forEach((p, idx) => {
      markdown += `### Problem ${p.problemNumber || idx + 1} (${p.rubricScore} pts)\n\n${p.problemStatement}\n\n`;
      if (p.hints?.length) {
        markdown += `*Hints*: ${p.hints.join(' | ')}\n\n`;
      }
      if (p.solutionSteps?.length) {
        markdown += `**Solution Steps**:\n`;
        p.solutionSteps.forEach((s, sIdx) => {
          markdown += `${sIdx + 1}. ${s}\n`;
        });
        markdown += `\n`;
      }
      markdown += `**Final Answer**: ${p.finalAnswer}\n\n`;
    });
  } else if (resource.resourceType === 'mindmap' && c.mindmap) {
    markdown += `## Mind Map: ${c.mindmap.rootTopic}\n\n`;
    c.mindmap.nodes.forEach((node) => {
      markdown += `* **${node.label}**${node.category ? ` *(${node.category})*` : ''}${node.description ? ` — ${node.description}` : ''}`;
      if (node.formula) markdown += ` [Formula: $${node.formula.replace(/^\$|\$$/g, '')}$]`;
      markdown += `\n`;
    });
    markdown += `\n`;
  } else if (resource.resourceType === 'key_concepts' && Array.isArray(c.keyConcepts)) {
    markdown += `## Key Invariants & Glossary (${c.keyConcepts.length} Concepts)\n\n`;
    c.keyConcepts.forEach((kc, idx) => {
      markdown += `### ${idx + 1}. ${kc.concept}\n\n`;
      markdown += `* **Definition**: ${kc.definition}\n`;
      if (kc.invariant) markdown += `* **Invariant**: ${kc.invariant}\n`;
      if (kc.formula) markdown += `* **Formula**: $$${kc.formula.replace(/^\$\$|\$\$/g, '')}$$\n`;
      if (kc.example) markdown += `* **Example**: ${kc.example}\n`;
      markdown += `\n`;
    });
  } else if (typeof c.rawText === 'string' && c.rawText.trim()) {
    markdown += `${c.rawText.trim()}\n\n`;
  }

  return markdown;
}

// -------------------------------------------------------------
// SOURCES API
// -------------------------------------------------------------

// GET /api/creator/quota
router.get('/quota', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const quotas = Database.getUserDailyQuotas(userId);
    res.json({
      success: true,
      quotas: {
        sources: quotas.sources,
        artifacts: quotas.artifacts,
        urls: quotas.urls,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch creator quota.' });
  }
});

// GET /api/creator/sources
router.get('/sources', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { search } = req.query;
    if (search !== undefined && (typeof search !== 'string' || search.length > 200)) {
      res.status(400).json({ error: 'search must be a string of at most 200 characters.', code: 'INVALID_SOURCE_SEARCH' });
      return;
    }
    const sources = Database.getSources(userId, search as string | undefined);
    res.json({ sources });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch creator sources.' });
  }
});

// POST /api/creator/sources
router.post('/sources', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.userId!;
  // Tracked outside the try so a failed extraction can refund the quota slot.
  let quotaKind: 'source' | 'url' | null = null;
  let quotaReserved = false;
  let reservationDate: string | undefined;
  let sourceCreated = false;

  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'A valid source request object is required.', code: 'INVALID_SOURCE_REQUEST' });
      return;
    }
    const { title, sourceType, fileName, fileSize, url } = req.body;
    // `fileBase64` is the preferred transport for uploads; `content` is kept for
    // backwards compatibility with existing clients and pasted text.
    if (req.body.fileBase64 !== undefined && typeof req.body.fileBase64 !== 'string') {
      res.status(400).json({ error: 'fileBase64 must be a string.' });
      return;
    }
    if (req.body.content !== undefined && typeof req.body.content !== 'string') {
      res.status(400).json({ error: 'content must be a string.' });
      return;
    }
    const hasFileBase64 = typeof req.body.fileBase64 === 'string' && req.body.fileBase64.length > 0;
    const content: string | undefined = hasFileBase64 ? req.body.fileBase64 : req.body.content;

    if (!sourceType || !['text', 'pdf', 'url'].includes(sourceType)) {
      res.status(400).json({ error: 'Invalid or missing sourceType (must be "text", "pdf", or "url").' });
      return;
    }

    if ((sourceType === 'text' || sourceType === 'pdf') && typeof content !== 'string') {
      res.status(400).json({ error: 'Text or PDF content must be a string.' });
      return;
    }
    if (sourceType === 'url' && typeof url !== 'string') {
      res.status(400).json({ error: 'URL must be a string.' });
      return;
    }
    if (title !== undefined && (typeof title !== 'string' || title.trim().length > 200)) {
      res.status(400).json({ error: 'Title must be a string of at most 200 characters.', code: 'INVALID_SOURCE_TITLE' });
      return;
    }
    if (fileName !== undefined && (typeof fileName !== 'string' || fileName.trim().length > 255)) {
      res.status(400).json({ error: 'fileName must be a string of at most 255 characters.', code: 'INVALID_FILE_NAME' });
      return;
    }
    if (fileSize !== undefined && (typeof fileSize !== 'number' || !Number.isSafeInteger(fileSize) || fileSize < 0)) {
      res.status(400).json({ error: 'fileSize must be a non-negative safe integer.' });
      return;
    }
    if (fileSize !== undefined && sourceType === 'pdf' && fileSize > MAX_PDF_BYTES) {
      res.status(413).json({
        error: `PDF is larger than the ${Math.round(MAX_PDF_BYTES / (1024 * 1024))} MB limit.`,
        code: 'FILE_TOO_LARGE',
      });
      return;
    }
    if (fileSize !== undefined && sourceType === 'text' && fileSize > MAX_TEXT_SOURCE_BYTES) {
      res.status(413).json({
        error: `Text document is larger than the ${Math.round(MAX_TEXT_SOURCE_BYTES / (1024 * 1024))} MB limit.`,
        code: 'FILE_TOO_LARGE',
      });
      return;
    }

    // Validate empty / oversized inputs BEFORE reserving quota
    if (sourceType === 'text') {
      if (!content || !content.trim()) {
        res.status(400).json({ error: 'Text content is required for text intake.', code: 'EMPTY_TEXT_SOURCE' });
        return;
      }
      if (Buffer.byteLength(content, 'utf8') > MAX_TEXT_SOURCE_BYTES) {
        res.status(413).json({
          error: `Text content exceeds the ${Math.round(MAX_TEXT_SOURCE_BYTES / (1024 * 1024))} MB limit.`,
          code: 'FILE_TOO_LARGE',
        });
        return;
      }
    } else if (sourceType === 'pdf') {
      if (!content || !content.trim()) {
        res.status(400).json({ error: 'PDF data or document text is required.', code: 'EMPTY_PDF_SOURCE' });
        return;
      }
    } else if (sourceType === 'url') {
      if (!url || !url.trim() || url.trim().length > 2048) {
        res.status(400).json({ error: 'A valid URL (up to 2048 characters) is required for web article ingestion.', code: 'INVALID_URL' });
        return;
      }
    }

    // Coalesce identical concurrent source uploads per user and reuse exact duplicate sources
    const sourcePayloadSignature =
      sourceType === 'url'
        ? `url:${canonicalizeUrlForDedup(url!)}`
        : `${sourceType}:${hashKey(content!)}`;
    const inFlightKey = `${userId}:${sourcePayloadSignature}`;
    const existingInFlight = inFlightSourceKeys.get(inFlightKey);
    if (existingInFlight) {
      const coalesced = await existingInFlight;
      res.status(200).json({ success: true, source: coalesced, deduplicated: true });
      return;
    }

    // Check if this user already ingested an identical URL or text source
    const userExistingSources = Database.getSources(userId);
    if (sourceType === 'url') {
      const canonicalTarget = canonicalizeUrlForDedup(url!);
      const matchingUrlSource = userExistingSources.find(
        (s) => s.sourceType === 'url' && s.url && canonicalizeUrlForDedup(s.url) === canonicalTarget && s.extractedText?.trim()
      );
      if (matchingUrlSource) {
        res.status(200).json({ success: true, source: matchingUrlSource, deduplicated: true });
        return;
      }
    } else if (sourceType === 'text') {
      const normalizedIncoming = normaliseWhitespace(content!).slice(0, MAX_EXTRACTED_CHARS);
      const matchingTextSource = userExistingSources.find(
        (s) =>
          s.sourceType === 'text' &&
          s.extractedText === normalizedIncoming &&
          (!title?.trim() || s.title === title.trim())
      );
      if (matchingTextSource) {
        res.status(200).json({ success: true, source: matchingTextSource, deduplicated: true });
        return;
      }
    }

    // Enforce daily quotas based on sourceType. A slot is only consumed once
    // extraction actually succeeds, so failed uploads don't cost the user.
    quotaKind = sourceType === 'url' ? 'url' : 'source';
    try {
      if (sourceType === 'url') {
        Database.checkAndIncrementUrlQuota(userId);
      } else {
        Database.checkAndIncrementSourceQuota(userId);
      }
    } catch (quotaErr: any) {
      res.status(429).json({
        error: quotaErr.message || 'Daily limit reached.',
        isLimitReached: true,
        limit: DAILY_SOURCES_UPLOAD_LIMIT,
        remaining: 0,
      });
      return;
    }

    quotaReserved = true;
    reservationDate = (Database.getGamification(userId) as any)?.lastQuotaResetDate;

    const ingestTask = (async (): Promise<CreatorSource> => {
      let extractedText = '';
      let determinedTitle = typeof title === 'string' ? title.trim() : '';
      let storedOriginalContent = '';

      if (sourceType === 'text') {
        extractedText = normaliseWhitespace(content!).slice(0, MAX_EXTRACTED_CHARS);
        if (!extractedText) {
          throw new ExtractionError('Text content contains no readable text.', 'EMPTY_TEXT_SOURCE', 400);
        }
        storedOriginalContent = extractedText;
        if (!determinedTitle) {
          const firstLine = extractedText.split('\n')[0].replace(/^[#*\-\s]+/, '').slice(0, 50).trim();
          determinedTitle = firstLine ? `${firstLine} Notes` : 'Lecture Notes';
        }
      } else if (sourceType === 'pdf') {
        const isBinaryUpload =
          hasFileBase64 ||
          content!.startsWith('data:') ||
          content!.trimStart().startsWith('%PDF-') ||
          /^[A-Za-z0-9+/_=\-\s]{200,}$/.test(content!);

        if (isBinaryUpload) {
          // Real extraction. Throws ExtractionError with a precise status when the
          // file is encrypted, scanned, oversized, or not a PDF at all.
          const extraction = await extractPdfText(content!);
          extractedText = extraction.text;
          // Do not retain multi-MB base64 blobs inside originalContent in the JSON/SQL store.
          storedOriginalContent = `[PDF binary extracted: ${fileName || 'document.pdf'} (${extraction.pageCount} page${extraction.pageCount === 1 ? '' : 's'})]`;
        } else {
          // Caller pasted the document text directly instead of uploading bytes.
          if (Buffer.byteLength(content!, 'utf8') > MAX_TEXT_SOURCE_BYTES) {
            throw new ExtractionError(
              `Document text exceeds the ${Math.round(MAX_TEXT_SOURCE_BYTES / (1024 * 1024))} MB limit.`,
              'FILE_TOO_LARGE',
              413
            );
          }
          extractedText = normaliseWhitespace(content!).slice(0, MAX_EXTRACTED_CHARS);
          if (!extractedText) {
            throw new ExtractionError('PDF document text is empty.', 'EMPTY_PDF_SOURCE', 400);
          }
          storedOriginalContent = extractedText;
        }

        // Deduplicate against an already-saved PDF source with identical extracted text & filename
        const duplicatePdf = Database.getSources(userId).find(
          (s) =>
            s.sourceType === 'pdf' &&
            s.extractedText === extractedText &&
            (s.fileName || '') === (fileName?.trim() || '')
        );
        if (duplicatePdf) {
          return duplicatePdf;
        }

        if (!determinedTitle) {
          determinedTitle = fileName ? fileName.trim().replace(/\.[^/.]+$/, '') || 'Uploaded PDF Resource' : 'Uploaded PDF Resource';
        }
      } else {
        // Real server-side fetch + HTML reduction (SSRF-guarded, size-capped).
        const extraction = await extractUrlText(url!.trim());
        extractedText = extraction.text;
        storedOriginalContent = extraction.finalUrl || url!.trim();
        if (!determinedTitle) {
          if (extraction.title) {
            determinedTitle = extraction.title.slice(0, 200);
          } else {
            const parsedUrl = new URL(extraction.finalUrl);
            const slug = parsedUrl.pathname.split('/').filter(Boolean).pop() || 'Article';
            determinedTitle = `${slug.replace(/[-_]/g, ' ')} (${parsedUrl.hostname})`.slice(0, 200);
          }
        }
      }

      const newSource = Database.createSource(userId, {
        title: determinedTitle.slice(0, 200),
        sourceType,
        originalContent: storedOriginalContent,
        extractedText,
        fileName: fileName?.trim(),
        fileSize,
        url: url?.trim(),
      });

      // A successful intake must reach the configured local store before responding.
      try {
        await flushCurrentState();
      } catch {
        Database.deleteSource(userId, newSource.id);
        throw new Error('Could not save the source to server storage. Please try again.');
      }
      return newSource;
    })();

    inFlightSourceKeys.set(inFlightKey, ingestTask);
    let createdOrExisting: CreatorSource;
    try {
      createdOrExisting = await ingestTask;
    } finally {
      inFlightSourceKeys.delete(inFlightKey);
    }

    const wasDeduplicated = userExistingSources.some((s) => s.id === createdOrExisting.id);
    if (!wasDeduplicated) {
      sourceCreated = true;
      res.status(201).json({ success: true, source: createdOrExisting });
    } else {
      res.status(200).json({ success: true, source: createdOrExisting, deduplicated: true });
    }
  } catch (err: any) {
    if (err instanceof ExtractionError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: err.message || 'Failed to ingest source.' });
  } finally {
    // A slow extraction may cross the user's daily reset. Never refund a
    // previous day's reservation against usage already recorded for today.
    if (quotaReserved && !sourceCreated && quotaKind && reservationDate &&
        (Database.getGamification(userId) as any)?.lastQuotaResetDate === reservationDate) {
      Database.releaseQuota(userId, quotaKind);
    }
  }
});

// GET /api/creator/sources/:id
router.get('/sources/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const source = Database.getSource(userId, req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Source document not found.' });
      return;
    }
    res.json({ source });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch source.' });
  }
});

// DELETE /api/creator/sources/:id
router.delete('/sources/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const deleted = Database.deleteSource(userId, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Source document not found or unauthorized.' });
      return;
    }
    await flushCurrentState();
    res.json({ success: true, message: 'Source document removed.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Could not confirm source deletion was saved. Check the source list before retrying.' });
  }
});

// -------------------------------------------------------------
// RESOURCES API
// -------------------------------------------------------------

// GET /api/creator/resources
router.get('/resources', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { type, subject, search, status } = req.query;
    if (type !== undefined && (typeof type !== 'string' || (type !== 'all' && !SUPPORTED_RESOURCE_TYPES.includes(type as CreatorResourceType)))) {
      res.status(400).json({ error: 'Invalid resource type filter.', code: 'INVALID_RESOURCE_FILTER' });
      return;
    }
    if (subject !== undefined && (typeof subject !== 'string' || (subject !== 'all' && !SUPPORTED_SUBJECTS.includes(subject)))) {
      res.status(400).json({ error: 'Invalid resource subject filter.', code: 'INVALID_RESOURCE_FILTER' });
      return;
    }
    if (status !== undefined && (typeof status !== 'string' || !['all', 'ready', 'draft', 'archived'].includes(status))) {
      res.status(400).json({ error: 'Invalid resource status filter.', code: 'INVALID_RESOURCE_FILTER' });
      return;
    }
    if (search !== undefined && (typeof search !== 'string' || search.length > 200)) {
      res.status(400).json({ error: 'search must be a string of at most 200 characters.', code: 'INVALID_RESOURCE_FILTER' });
      return;
    }
    const resources = Database.getResources(userId, {
      type: type as string,
      subject: subject as string,
      search: search as string,
      status: status as string,
    });
    res.json({ resources });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch resources.' });
  }
});

// GET /api/creator/resources/:id
router.get('/resources/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const resource = Database.getResource(userId, req.params.id);
    if (!resource) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }
    const versions = Database.getResourceVersions(userId, req.params.id);
    res.json({ resource, versions });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch resource detail.' });
  }
});

// GET /api/creator/resources/:id/versions
router.get('/resources/:id/versions', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const resource = Database.getResource(userId, req.params.id);
    if (!resource) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }
    const versions = Database.getResourceVersions(userId, req.params.id);
    res.json({ resourceId: resource.id, currentVersion: resource.version, versions });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch resource version history.' });
  }
});

// POST /api/creator/resources/:id/versions/:versionNumber/restore
// Restoring creates a new version; it never rewrites or removes existing history.
router.post('/resources/:id/versions/:versionNumber/restore', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const versionNumber = Number(req.params.versionNumber);
    if (!/^\d+$/.test(req.params.versionNumber) || !Number.isSafeInteger(versionNumber) || versionNumber < 1) {
      res.status(400).json({ error: 'A positive integer version number is required.', code: 'INVALID_RESOURCE_VERSION' });
      return;
    }

    const restored = Database.restoreResourceVersion(req.userId!, req.params.id, versionNumber);
    if (!restored) {
      res.status(404).json({ error: 'Resource or requested version not found.', code: 'RESOURCE_VERSION_NOT_FOUND' });
      return;
    }

    await flushCurrentState();
    res.json({
      success: true,
      resource: restored,
      versions: Database.getResourceVersions(req.userId!, req.params.id),
      restoredFromVersion: versionNumber,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Could not confirm the restored resource was saved. Reload the resource before retrying.' });
  }
});

// PUT /api/creator/resources/:id
router.put('/resources/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'A valid resource update object is required.', code: 'INVALID_RESOURCE_UPDATE' });
      return;
    }
    const { title, content, tags, difficulty, subjectId, status, isPublic, changelog } = req.body;

    if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.trim().length > 200)) {
      res.status(400).json({ error: 'Resource title must be a non-empty string of at most 200 characters.', code: 'INVALID_RESOURCE_TITLE' });
      return;
    }
    if (content !== undefined) {
      if (!content || typeof content !== 'object' || Array.isArray(content)) {
        res.status(400).json({ error: 'Resource content must be a JSON object.', code: 'INVALID_RESOURCE_CONTENT' });
        return;
      }
      if (Buffer.byteLength(JSON.stringify(content), 'utf8') > 1024 * 1024) {
        res.status(413).json({ error: 'Resource content must not exceed 1 MB.', code: 'RESOURCE_CONTENT_TOO_LARGE' });
        return;
      }
    }
    if (status !== undefined && !['ready', 'draft', 'archived'].includes(status)) {
      res.status(400).json({ error: 'Invalid resource status.', code: 'INVALID_RESOURCE_STATUS' });
      return;
    }
    if (isPublic !== undefined && typeof isPublic !== 'boolean') {
      res.status(400).json({ error: 'isPublic must be a boolean.', code: 'INVALID_RESOURCE_VISIBILITY' });
      return;
    }
    if (tags !== undefined && (
      !Array.isArray(tags) || tags.length > 20 ||
      tags.some((tag: unknown) => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 50)
    )) {
      res.status(400).json({ error: 'tags must contain at most 20 non-empty strings of at most 50 characters.', code: 'INVALID_RESOURCE_TAGS' });
      return;
    }
    if (difficulty !== undefined && !SUPPORTED_DIFFICULTIES.includes(difficulty)) {
      res.status(400).json({ error: 'Invalid resource difficulty.', code: 'INVALID_RESOURCE_DIFFICULTY' });
      return;
    }
    if (subjectId !== undefined && !SUPPORTED_SUBJECTS.includes(subjectId)) {
      res.status(400).json({ error: 'Invalid resource subject.', code: 'INVALID_RESOURCE_SUBJECT' });
      return;
    }
    if (changelog !== undefined && (typeof changelog !== 'string' || changelog.trim().length > 300)) {
      res.status(400).json({ error: 'changelog must be a string of at most 300 characters.', code: 'INVALID_RESOURCE_CHANGELOG' });
      return;
    }
    if (![title, content, tags, difficulty, subjectId, status, isPublic, changelog].some((value) => value !== undefined)) {
      res.status(400).json({ error: 'At least one resource field must be provided.', code: 'EMPTY_RESOURCE_UPDATE' });
      return;
    }

    const existing = Database.getResource(userId, req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Resource not found or unauthorized.' });
      return;
    }

    // Validate structured artifact content when the caller edits the typed payload,
    // while still permitting rawText/minimal snapshot objects used in lightweight notes/drafts.
    let validatedContent = content;
    if (content !== undefined) {
      assertStudyPayloadAllowed(content);
      const typeKeyMap: Record<CreatorResourceType, keyof CreatorResourceContent> = {
        flashcards: 'flashcards',
        quiz: 'quiz',
        summary: 'summary',
        notes: 'notes',
        slides: 'slides',
        worksheet: 'worksheet',
        mindmap: 'mindmap',
        key_concepts: 'keyConcepts',
      };
      const expectedKey = typeKeyMap[existing.resourceType];
      const valAtKey = (content as Record<string, unknown>)[expectedKey];
      const isEmptyExpectedArray = Array.isArray(valAtKey) && valAtKey.length === 0;
      if (valAtKey !== undefined && !isEmptyExpectedArray) {
        try {
          validatedContent = sanitizeAndValidateOutput(existing.resourceType, content);
          if (typeof (content as any).rawText === 'string') {
            validatedContent.rawText = (content as any).rawText;
          }
        } catch (err: any) {
          res.status(400).json({
            error: err?.message || `Edited content does not match the ${existing.resourceType} schema.`,
            code: 'INVALID_RESOURCE_CONTENT',
          });
          return;
        }
      }
    }

    const deduplicatedTags = Array.isArray(tags)
      ? Array.from(new Set(tags.map((tag: string) => tag.trim())))
      : undefined;

    const updated = Database.updateResource(userId, req.params.id, {
      title: typeof title === 'string' ? title.trim() : undefined,
      content: validatedContent,
      tags: deduplicatedTags,
      difficulty,
      subjectId,
      status,
      isPublic,
      changelog: typeof changelog === 'string' ? changelog.trim() : undefined,
    });

    if (!updated) {
      res.status(404).json({ error: 'Resource not found or unauthorized.' });
      return;
    }

    await flushCurrentState();
    const versions = Database.getResourceVersions(userId, req.params.id);
    res.json({ success: true, resource: updated, versions });
  } catch (err: any) {
    if (err instanceof AiStudyPolicyError) {
      res.status(403).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: 'Could not confirm resource changes were saved. Reload the resource before retrying.' });
  }
});

// DELETE /api/creator/resources/:id
router.delete('/resources/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const deleted = Database.deleteResource(userId, req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Resource not found or unauthorized.' });
      return;
    }
    await flushCurrentState();
    res.json({ success: true, message: 'Resource removed.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Could not confirm resource deletion was saved. Check the resource list before retrying.' });
  }
});

// -------------------------------------------------------------
// AI GENERATION PIPELINE
// -------------------------------------------------------------

// Resilient JSON parser for AiGateway output
async function generateJsonWithAiGateway(params: {
  userId: string;
  synthesisPrompt: string;
  subjectId: string;
  difficulty: string;
  resourceType: string;
  title?: string;
  sourceFingerprint: string;
}): Promise<{ parsed: any; cacheHit: boolean; creditsCharged: number; creditsRemaining: number }> {
  const result = await AiGateway.generateText({
    userId: params.userId,
    feature: 'creator_generate',
    prompt: params.synthesisPrompt,
    systemInstruction:
      'STEM pedagogical synthesizer. Output STRICT valid JSON only (no markdown fences). Use LaTeX $ inline and $$ display math.',
    responseMimeType: 'application/json',
    thinkingLevel: ThinkingLevel?.LOW ?? 'LOW',
    maxOutputTokens: 4096,
    allowSemanticCache: false,
    cachePrompt: `${params.resourceType}:${params.subjectId}:${params.difficulty}:${params.sourceFingerprint}`,
    cacheScope: {
      subject: params.subjectId,
      topic: `${params.title || 'untitled'}:${params.sourceFingerprint}`,
      difficulty: params.difficulty,
      mode: params.resourceType,
      outputFormat: 'json',
      isPrivate: true,
    },
  });

  const parsed = extractJsonFromAiText(result.text);
  assertStudyPayloadAllowed(parsed);
  return {
    parsed,
    cacheHit: result.cacheHit,
    creditsCharged: result.creditsCharged,
    creditsRemaining: result.creditsRemaining,
  };
}

// POST /api/creator/generate
router.post('/generate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.userId!;
  let quotaReserved = false;
  let resourceCreated = false;
  let reservationDate: string | undefined;
  let autoCreatedSourceId: string | undefined;

  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'A valid generation request object is required.', code: 'INVALID_GENERATION_REQUEST' });
      return;
    }

    const {
      sourceId,
      sourceIds,
      sourceText,
      sourceUrl,
      sourceType = 'text',
      resourceType = 'flashcards',
      title,
      subjectId = 'math',
      difficulty = 'medium',
      isPublic = false,
      idempotencyKey,
      options = {},
    }: GenerateResourceRequest & { sourceIds?: string[] } = req.body;

    if (sourceId !== undefined && (typeof sourceId !== 'string' || !sourceId.trim())) {
      res.status(400).json({ error: 'sourceId must be a non-empty string.', code: 'INVALID_SOURCE_IDS' });
      return;
    }
    if (sourceIds !== undefined && (
      !Array.isArray(sourceIds) ||
      sourceIds.length < 1 ||
      sourceIds.length > 5 ||
      sourceIds.some((id) => typeof id !== 'string' || !id.trim())
    )) {
      res.status(400).json({ error: 'sourceIds must be an array of 1–5 non-empty source IDs.', code: 'INVALID_SOURCE_IDS' });
      return;
    }
    if (sourceIds !== undefined && sourceId !== undefined) {
      res.status(400).json({ error: 'Provide sourceId or sourceIds, not both.', code: 'AMBIGUOUS_SOURCE_IDS' });
      return;
    }
    if (sourceText !== undefined && typeof sourceText !== 'string') {
      res.status(400).json({ error: 'sourceText must be a string.', code: 'INVALID_SOURCE_TEXT' });
      return;
    }
    if (typeof sourceText === 'string' && Buffer.byteLength(sourceText, 'utf8') > MAX_TEXT_SOURCE_BYTES) {
      res.status(413).json({
        error: `sourceText exceeds the ${Math.round(MAX_TEXT_SOURCE_BYTES / (1024 * 1024))} MB limit.`,
        code: 'FILE_TOO_LARGE',
      });
      return;
    }
    if (sourceUrl !== undefined && (typeof sourceUrl !== 'string' || sourceUrl.trim().length > 2048)) {
      res.status(400).json({ error: 'sourceUrl must be a string of at most 2048 characters.', code: 'INVALID_SOURCE_URL' });
      return;
    }
    if ((sourceId !== undefined || sourceIds !== undefined) && (sourceText !== undefined || sourceUrl !== undefined)) {
      res.status(400).json({ error: 'Use saved source IDs or inline source content, not both.', code: 'AMBIGUOUS_SOURCE_CONTENT' });
      return;
    }
    if (sourceType !== undefined && !['text', 'pdf', 'url'].includes(sourceType)) {
      res.status(400).json({ error: 'sourceType must be "text", "pdf", or "url".', code: 'INVALID_SOURCE_TYPE' });
      return;
    }
    if (title !== undefined && (typeof title !== 'string' || title.trim().length > 200)) {
      res.status(400).json({ error: 'title must be a string of at most 200 characters.', code: 'INVALID_GENERATION_REQUEST' });
      return;
    }
    if (!SUPPORTED_RESOURCE_TYPES.includes(resourceType)) {
      res.status(400).json({ error: 'Unsupported Creator Studio resource type.', code: 'INVALID_RESOURCE_TYPE' });
      return;
    }
    if (!SUPPORTED_SUBJECTS.includes(subjectId)) {
      res.status(400).json({ error: 'Unsupported subject.', code: 'INVALID_SUBJECT' });
      return;
    }
    if (!SUPPORTED_DIFFICULTIES.includes(difficulty)) {
      res.status(400).json({ error: 'Unsupported difficulty.', code: 'INVALID_DIFFICULTY' });
      return;
    }
    if (isPublic !== undefined && typeof isPublic !== 'boolean') {
      res.status(400).json({ error: 'isPublic must be a boolean.', code: 'INVALID_RESOURCE_VISIBILITY' });
      return;
    }
    if (idempotencyKey !== undefined && (typeof idempotencyKey !== 'string' || !/^[A-Za-z0-9_:-]{4,128}$/.test(idempotencyKey.trim()))) {
      res.status(400).json({ error: 'idempotencyKey must be 4–128 alphanumeric, underscore, colon, or hyphen characters.', code: 'INVALID_IDEMPOTENCY_KEY' });
      return;
    }
    if (!options || typeof options !== 'object' || Array.isArray(options)) {
      res.status(400).json({ error: 'options must be an object.', code: 'INVALID_GENERATION_REQUEST' });
      return;
    }
    if (options.depthLevel !== undefined && !['standard', 'rigorous', 'simplified'].includes(options.depthLevel)) {
      res.status(400).json({ error: 'options.depthLevel must be "simplified", "standard", or "rigorous".', code: 'INVALID_GENERATION_OPTIONS' });
      return;
    }
    if (options.cardCount !== undefined && (typeof options.cardCount !== 'number' || !Number.isInteger(options.cardCount) || options.cardCount < 1 || options.cardCount > 30)) {
      res.status(400).json({ error: 'options.cardCount must be an integer between 1 and 30.', code: 'INVALID_GENERATION_OPTIONS' });
      return;
    }
    if (options.includeFormulas !== undefined && typeof options.includeFormulas !== 'boolean') {
      res.status(400).json({ error: 'options.includeFormulas must be a boolean.', code: 'INVALID_GENERATION_OPTIONS' });
      return;
    }
    if (options.includeBloomTaxonomy !== undefined && typeof options.includeBloomTaxonomy !== 'boolean') {
      res.status(400).json({ error: 'options.includeBloomTaxonomy must be a boolean.', code: 'INVALID_GENERATION_OPTIONS' });
      return;
    }

    const sourcesToUse = (sourceIds || (sourceId ? [sourceId] : [])).map((id) => id.trim());
    if (new Set(sourcesToUse).size !== sourcesToUse.length) {
      res.status(400).json({ error: 'Selected source IDs must be unique.', code: 'DUPLICATE_SOURCE_IDS' });
      return;
    }

    // Check explicit idempotency key before reserving quota
    pruneIdempotencyCache();
    const scopedIdempotencyKey = idempotencyKey ? `${userId}:${idempotencyKey.trim()}` : undefined;
    if (scopedIdempotencyKey) {
      const cached = completedIdempotencyResults.get(scopedIdempotencyKey);
      if (cached && cached.userId === userId) {
        const existingResource = Database.getResource(userId, cached.resourceId);
        if (existingResource) {
          res.status(200).json({
            success: true,
            resource: existingResource,
            deduplicated: true,
            ...cached.creditsMeta,
          });
          return;
        }
      }
      const inFlightByKey = inFlightGenerations.get(scopedIdempotencyKey);
      if (inFlightByKey) {
        const shared = await inFlightByKey;
        res.status(200).json({
          success: true,
          resource: shared.resource,
          deduplicated: true,
          ...shared.creditsMeta,
        });
        return;
      }
    }

    // Validate selected saved sources BEFORE reserving quota so missing/unreadable
    // source selections fail cleanly without touching quota counters.
    const resolvedSources: CreatorSource[] = [];
    if (sourcesToUse.length > 0) {
      const missingSourceIds: string[] = [];
      for (const id of sourcesToUse) {
        const source = Database.getSource(userId, id);
        if (!source) {
          missingSourceIds.push(id);
          continue;
        }
        const extracted = source.extractedText || source.originalContent;
        if (!extracted || !extracted.trim()) {
          missingSourceIds.push(id);
          continue;
        }
        resolvedSources.push(source);
      }
      if (missingSourceIds.length > 0) {
        res.status(404).json({
          error: 'One or more selected sources could not be found or contain no readable text.',
          code: 'CREATOR_SOURCE_NOT_FOUND',
          sourceIds: missingSourceIds,
        });
        return;
      }
    } else if (!sourceText?.trim() && !sourceUrl?.trim()) {
      res.status(400).json({
        error: 'Source text, URL, or valid source document is required for synthesis.',
        code: 'MISSING_SOURCE_CONTENT',
      });
      return;
    }

    assertStudyQueryAllowed([title, sourceText, sourceUrl], { allowLongAcademicDoc: true });

    // Coalesce concurrent identical generation requests per user (prevents double-click duplicate artifacts)
    const requestDedupSignature = scopedIdempotencyKey || `${userId}:gen:${hashKey(JSON.stringify({
      sourcesToUse,
      sourceText: sourceText?.trim() || '',
      sourceUrl: sourceUrl?.trim() || '',
      resourceType,
      subjectId,
      difficulty,
      title: title?.trim() || '',
      options,
    }))}`;

    const existingGenerationPromise = inFlightGenerations.get(requestDedupSignature);
    if (existingGenerationPromise) {
      const shared = await existingGenerationPromise;
      res.status(200).json({
        success: true,
        resource: shared.resource,
        deduplicated: true,
        ...shared.creditsMeta,
      });
      return;
    }

    // Enforce daily artifact quota (DAILY_ARTIFACTS_LIMIT per day)
    try {
      Database.checkAndIncrementArtifactQuota(userId, sourcesToUse.length);
      quotaReserved = true;
      reservationDate = (Database.getGamification(userId) as any)?.lastQuotaResetDate;
    } catch (quotaErr: any) {
      res.status(429).json({
        error: quotaErr.message || `Daily artifact generation limit reached (${DAILY_ARTIFACTS_LIMIT}/${DAILY_ARTIFACTS_LIMIT}).`,
        isLimitReached: true,
        limit: DAILY_ARTIFACTS_LIMIT,
        remaining: 0,
      });
      return;
    }

    const generationWork = (async () => {
      let rawContent = '';
      let associatedSourceId: string | undefined = sourcesToUse[0];

      if (resolvedSources.length > 0) {
        // Proportionally budget multi-source content so every selected source contributes
        // even when one early source is very long.
        const perSourceCharBudget = Math.max(
          8_000,
          Math.floor(MAX_EXTRACTED_CHARS / resolvedSources.length)
        );
        const labeledBlocks = resolvedSources.map((src, idx) => {
          const body = (src.extractedText || src.originalContent || '').trim().slice(0, perSourceCharBudget);
          return resolvedSources.length > 1
            ? `[Source ${idx + 1} of ${resolvedSources.length}: ${src.title}]\n${body}`
            : body;
        });
        rawContent = labeledBlocks.join('\n\n---\n\n');
      } else if (sourceText?.trim() || sourceUrl?.trim()) {
        let autoText = sourceText ? normaliseWhitespace(sourceText).slice(0, MAX_EXTRACTED_CHARS) : '';
        let resolvedUrlTitle: string | null = null;
        let finalSourceUrl = sourceUrl?.trim();

        if (!autoText && finalSourceUrl) {
          const extractedUrl = await extractUrlText(finalSourceUrl);
          autoText = extractedUrl.text;
          resolvedUrlTitle = extractedUrl.title;
          finalSourceUrl = extractedUrl.finalUrl || finalSourceUrl;
        }

        if (!autoText.trim()) {
          throw new ExtractionError('Source text or valid source document is required for synthesis.', 'EMPTY_TEXT_SOURCE', 400);
        }

        // Reuse an existing source if the user already ingested this exact URL or text,
        // avoiding duplicate source clutter on repeated syntheses.
        const existingSources = Database.getSources(userId);
        const existingMatch = finalSourceUrl
          ? existingSources.find(
              (s) => s.sourceType === 'url' && s.url && canonicalizeUrlForDedup(s.url) === canonicalizeUrlForDedup(finalSourceUrl!)
            )
          : existingSources.find(
              (s) => s.sourceType === 'text' && s.extractedText === autoText
            );

        if (existingMatch) {
          associatedSourceId = existingMatch.id;
          rawContent = existingMatch.extractedText;
        } else {
          const autoSource = Database.createSource(userId, {
            title: (title?.trim() || resolvedUrlTitle || 'Source Document').slice(0, 200),
            sourceType: finalSourceUrl ? 'url' : sourceType,
            originalContent: finalSourceUrl || autoText,
            extractedText: autoText,
            url: finalSourceUrl,
          });
          autoCreatedSourceId = autoSource.id;
          associatedSourceId = autoSource.id;
          rawContent = autoSource.extractedText;
        }
      }

      if (!rawContent || !rawContent.trim()) {
        throw new ExtractionError('Source text or valid source document is required for synthesis.', 'EMPTY_TEXT_SOURCE', 400);
      }

      assertStudyQueryAllowed([title, rawContent], { allowLongAcademicDoc: true });

      let generatedContent: CreatorResourceContent = {};
      let resourceTitle = title?.trim() || `Synthesized ${resourceType.replace(/_/g, ' ').toUpperCase()}`;
      let creditsMeta: { creditsCharged?: number; creditsRemaining?: number; cacheHit?: boolean } = {};

      const sourceFingerprint = crypto
        .createHash('sha256')
        .update(
          JSON.stringify({
            subjectId,
            difficulty,
            resourceType,
            title: title?.trim() || '',
            rawContent,
            options,
          })
        )
        .digest('hex')
        .slice(0, 24);

      const synthesisPrompt = buildSynthesisPrompt(rawContent, resourceType, title?.trim(), subjectId, difficulty, options);
      const aiRes = await generateJsonWithAiGateway({
        userId,
        synthesisPrompt,
        subjectId,
        difficulty,
        resourceType,
        title: title?.trim(),
        sourceFingerprint,
      });
      generatedContent = sanitizeAndValidateOutput(resourceType, aiRes.parsed);
      assertNonEmptyGeneratedContent(resourceType, generatedContent);
      if (typeof aiRes.parsed?.title === 'string' && aiRes.parsed.title.trim()) {
        resourceTitle = aiRes.parsed.title.trim().slice(0, 200);
      }
      creditsMeta = {
        cacheHit: aiRes.cacheHit,
        creditsCharged: aiRes.creditsCharged,
        creditsRemaining: aiRes.creditsRemaining,
      };

      // Save newly synthesized resource to Database (default private to the creator)
      const resource = Database.createResource(userId, {
        sourceId: associatedSourceId,
        sourceIds: sourcesToUse.length > 0 ? sourcesToUse : associatedSourceId ? [associatedSourceId] : undefined,
        title: resourceTitle,
        resourceType,
        subjectId,
        difficulty,
        tags: [subjectId, resourceType, 'ai-generated'],
        content: generatedContent,
        isPublic: Boolean(isPublic),
      });

      try {
        await flushCurrentState();
      } catch {
        Database.deleteResource(userId, resource.id);
        if (autoCreatedSourceId) {
          Database.deleteSource(userId, autoCreatedSourceId);
          autoCreatedSourceId = undefined;
        }
        throw new Error('Could not save the resource to server storage. Please try again.');
      }

      return { resource, creditsMeta };
    })();

    inFlightGenerations.set(requestDedupSignature, generationWork);
    // Also register under the scoped idempotency key so concurrent retries
    // carrying the same key (even with slightly different options) dedupe
    // against this flight instead of only matching the payload signature.
    if (scopedIdempotencyKey && scopedIdempotencyKey !== requestDedupSignature) {
      inFlightGenerations.set(scopedIdempotencyKey, generationWork);
    }
    let result: { resource: CreatorResource; creditsMeta: { creditsCharged?: number; creditsRemaining?: number; cacheHit?: boolean } };
    try {
      result = await generationWork;
    } finally {
      inFlightGenerations.delete(requestDedupSignature);
      if (scopedIdempotencyKey && scopedIdempotencyKey !== requestDedupSignature) {
        inFlightGenerations.delete(scopedIdempotencyKey);
      }
    }

    resourceCreated = true;
    if (scopedIdempotencyKey) {
      completedIdempotencyResults.set(scopedIdempotencyKey, {
        resourceId: result.resource.id,
        userId,
        expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
        creditsMeta: result.creditsMeta,
      });
    }

    res.status(201).json({
      success: true,
      resource: result.resource,
      ...result.creditsMeta,
    });
  } catch (err: any) {
    // Clean up any auto-created source if AI synthesis failed so retries don't accumulate orphan sources
    if (!resourceCreated && autoCreatedSourceId) {
      Database.deleteSource(userId, autoCreatedSourceId);
      autoCreatedSourceId = undefined;
    }
    if (err instanceof AiStudyPolicyError || err instanceof AiLimitError || err instanceof AiCreditError || err instanceof AiUnavailableError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    if (err instanceof ExtractionError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: err.message || 'AI Pedagogical Generation failed.' });
  } finally {
    if (quotaReserved && !resourceCreated) {
      const gam = Database.getGamification(userId);
      // Do not subtract a previous day's reservation from today's new quota.
      if (gam && (gam as any).lastQuotaResetDate === reservationDate) {
        gam.dailyArtifactsCreatedToday = Math.max(0, (gam.dailyArtifactsCreatedToday || 0) - 1);
        // Persist the refund, including when a source save captured the earlier reservation.
        Database.saveToDisk();
        void persistGamificationToSql(gam);
      }
    }
  }
});

// Helper: Build Gemini prompt based on target artifact type
function buildSynthesisPrompt(
  content: string,
  type: CreatorResourceType,
  title?: string,
  subject?: string,
  difficulty?: string,
  options?: GenerateResourceRequest['options']
): string {
  const tuningDirectives: string[] = [];
  if (options?.depthLevel === 'simplified') {
    tuningDirectives.push('Use intuitive, accessible explanations with clear analogies before introducing formalism.');
  } else if (options?.depthLevel === 'rigorous') {
    tuningDirectives.push('Use formal first-principles derivations, explicit domain assumptions, and precise terminology.');
  }
  if (options?.includeFormulas === false) {
    tuningDirectives.push('Minimize symbolic formulas and emphasize conceptual prose.');
  } else if (options?.includeFormulas === true) {
    tuningDirectives.push('Include accurate governing equations in LaTeX where relevant.');
  }
  if (options?.includeBloomTaxonomy === true && type === 'quiz') {
    tuningDirectives.push('Tag each question with an accurate Bloom cognitive level (Remember, Understand, Apply, Analyze, or Evaluate).');
  }
  const tuningBlock = tuningDirectives.length > 0
    ? `[Pedagogical Directives]: ${tuningDirectives.join(' ')}\n`
    : '';

  const baseHeader =
    `Analyze the following STEM source material and generate a complete educational ${type} artifact grounded strictly in the provided source(s). When multiple sources are provided, synthesize across all of them.\n\n` +
    `[Topic/Title]: ${title || 'Core Subject Material'}\n` +
    `[Subject]: ${subject}\n` +
    `[Difficulty]: ${difficulty}\n` +
    tuningBlock +
    `\n[Source Content]:\n${content}\n\n`;

  const cardTarget = options?.cardCount ? `${options.cardCount}` : '5-8';

  switch (type) {
    case 'summary':
      return baseHeader + `Return JSON with schema:
{
  "title": "Title of Summary",
  "summary": {
    "executiveSummary": "Concise high-level overview explaining foundational principles",
    "theoremsAndPrinciples": [
      { "name": "Theorem or Law Name", "statement": "Rigorous statement", "formula": "$LaTeX formula$", "significance": "Why it matters" }
    ],
    "misconceptions": [
      { "misconception": "Common error or trap", "correction": "Accurate first-principles correction" }
    ],
    "actionableTakeaways": ["Key step 1", "Key step 2", "Key step 3"]
  }
}`;

    case 'notes':
      return baseHeader + `Return JSON with schema:
{
  "title": "Comprehensive Study Guide Title",
  "notes": {
    "title": "Title",
    "overview": "Rigorous introductory overview",
    "sections": [
      {
        "heading": "Section Heading",
        "markdownContent": "Deep analytical content with definitions and derivations",
        "formulas": ["$formula 1$", "$formula 2$"]
      }
    ],
    "keyDerivations": [
      { "name": "Derivation Name", "steps": ["Step 1", "Step 2", "Step 3"] }
    ]
  }
}`;

    case 'slides':
      return baseHeader + `Generate 4-6 presentation slides. Return JSON with schema:
{
  "title": "Slide Deck Title",
  "slides": [
    {
      "slideNumber": 1,
      "title": "Slide Title",
      "subtitle": "Subtitle",
      "bullets": ["Point 1", "Point 2", "Point 3"],
      "speakerNotes": "Presenter lecture script and pedagogical intuition",
      "calloutFormula": "$Key Formula$"
    }
  ]
}`;

    case 'quiz':
      return baseHeader + `Generate 4-6 diagnostic multiple-choice questions with 4 distinct options each and Bloom taxonomy tags. Return JSON with schema:
{
  "title": "Diagnostic Quiz Title",
  "quiz": [
    {
      "id": "qz-1",
      "question": "Clear conceptual or numerical problem",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Thorough first-principles rationale explaining why the correct option holds and why distractors fail",
      "bloomLevel": "Apply",
      "difficulty": "medium",
      "hints": ["Guiding Socratic clue"]
    }
  ]
}`;

    case 'flashcards':
      return baseHeader + `Generate ${cardTarget} high-yield spaced repetition flashcards with Q&A and formula anchors. Return JSON with schema:
{
  "title": "Flashcard Deck Title",
  "flashcards": [
    {
      "id": "fc-1",
      "front": "Focused prompt or invariant question",
      "back": "Exact analytical answer with ground-truth intuition",
      "formula": "$LaTeX formula if applicable$",
      "hint": "Diagnostic memory trigger",
      "tags": ["tag1", "tag2"]
    }
  ]
}`;

    case 'worksheet':
      return baseHeader + `Generate a structured practice worksheet with graded problems and rubrics. Return JSON with schema:
{
  "title": "Worksheet Title",
  "worksheet": {
    "title": "Worksheet Title",
    "instructions": "Clear directions for the learner",
    "difficulty": "medium",
    "problems": [
      {
        "id": "prob-1",
        "problemNumber": 1,
        "problemStatement": "Rigorous problem statement",
        "hints": ["Hint 1", "Hint 2"],
        "solutionSteps": ["Step 1", "Step 2", "Step 3"],
        "finalAnswer": "Boxed final result",
        "rubricScore": 10
      }
    ]
  }
}`;

    case 'mindmap':
      return baseHeader + `Generate a hierarchical knowledge tree. Return JSON with schema:
{
  "title": "Mind Map Title",
  "mindmap": {
    "rootTopic": "Central Concept",
    "nodes": [
      { "id": "n-root", "parentId": null, "label": "Central Topic", "description": "Core thesis", "category": "Core" },
      { "id": "n-1", "parentId": "n-root", "label": "Subtopic A", "description": "Key branch", "formula": "$formula$", "category": "Theory" },
      { "id": "n-2", "parentId": "n-1", "label": "Detail 1", "description": "Specific invariant", "category": "Application" }
    ]
  }
}`;

    case 'key_concepts':
    default:
      return baseHeader + `Extract key invariants, glossary definitions, and formulas. Return JSON with schema:
{
  "title": "Key Invariants & Glossary",
  "keyConcepts": [
    {
      "concept": "Name of Concept",
      "definition": "Clear concise definition",
      "invariant": "The fundamental mathematical or physical conservation rule",
      "formula": "$formula$",
      "example": "Practical illustrative example"
    }
  ]
}`;
  }
}

// Helper: Sanitize & validate AI output across all 8 Creator Studio artifact schemas
export function sanitizeAndValidateOutput(type: CreatorResourceType, parsed: any): CreatorResourceContent {
  if (!parsed || typeof parsed !== 'object') {
    throw new AiUnavailableError('AI returned an invalid structured response. Please retry.', 'AI_PARSE_ERROR', 503);
  }
  // Support top-level array responses if the model omitted the outer wrapper key
  if (Array.isArray(parsed)) {
    if (type === 'flashcards') parsed = { flashcards: parsed };
    else if (type === 'quiz') parsed = { quiz: parsed };
    else if (type === 'slides') parsed = { slides: parsed };
    else if (type === 'key_concepts') parsed = { keyConcepts: parsed };
    else {
      throw new AiUnavailableError('AI returned an invalid structured response. Please retry.', 'AI_PARSE_ERROR', 503);
    }
  }

  const content: CreatorResourceContent = {};
  const requireText = (value: unknown, field: string): string => {
    if (typeof value !== 'string' || !value.trim()) {
      throw new AiUnavailableError(`AI returned an incomplete ${type} artifact (${field}). Please retry.`, 'AI_PARSE_ERROR', 503);
    }
    return value.trim();
  };
  const optionalText = (value: unknown): string | undefined =>
    typeof value === 'string' && value.trim() ? value.trim() : undefined;
  const cleanStringList = (value: unknown): string[] =>
    Array.isArray(value)
      ? value
          .filter((item): item is string => typeof item === 'string' && !!item.trim())
          .map((item) => item.trim())
      : [];

  if (type === 'flashcards') {
    const rawCards = Array.isArray(parsed.flashcards) ? parsed.flashcards : Array.isArray(parsed.cards) ? parsed.cards : null;
    if (!rawCards || rawCards.length === 0) {
      throw new AiUnavailableError('AI returned no flashcards. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    const seenIds = new Set<string>();
    content.flashcards = rawCards.map((fc: any, i: number) => {
      if (!fc || typeof fc !== 'object' || Array.isArray(fc)) {
        throw new AiUnavailableError('AI returned a malformed flashcard. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      const rawId = optionalText(fc.id) || `fc-${i + 1}`;
      const id = seenIds.has(rawId) ? `fc-${i + 1}` : rawId;
      seenIds.add(id);
      const tags = cleanStringList(fc.tags);
      return {
        id,
        front: requireText(fc.front ?? fc.question ?? fc.prompt, 'flashcard front'),
        back: requireText(fc.back ?? fc.answer ?? fc.definition, 'flashcard back'),
        formula: optionalText(fc.formula),
        hint: optionalText(fc.hint),
        tags: tags.length > 0 ? tags : ['concept'],
        mastered: Boolean(fc.mastered),
      };
    });
  } else if (type === 'quiz') {
    const rawQuiz = Array.isArray(parsed.quiz) ? parsed.quiz : Array.isArray(parsed.questions) ? parsed.questions : null;
    if (!rawQuiz || rawQuiz.length === 0) {
      throw new AiUnavailableError('AI returned no quiz questions. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    const seenIds = new Set<string>();
    const seenQuestions = new Set<string>();
    content.quiz = rawQuiz.map((q: any, i: number) => {
      if (!q || typeof q !== 'object' || Array.isArray(q)) {
        throw new AiUnavailableError('AI returned a malformed quiz question. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      const question = requireText(q.question ?? q.questionText, 'quiz question');
      const normalizedQuestion = question.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      if (normalizedQuestion && seenQuestions.has(normalizedQuestion)) {
        throw new AiUnavailableError('AI returned duplicate quiz questions. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      if (normalizedQuestion) seenQuestions.add(normalizedQuestion);

      const explanation = requireText(q.explanation ?? q.rationale, 'quiz explanation');
      if (!Array.isArray(q.options) || q.options.length !== 4 ||
          q.options.some((option: unknown) => typeof option !== 'string' || !option.trim())) {
        throw new AiUnavailableError('AI returned a quiz question without four valid answer options. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      const options = q.options.map((option: string) => option.trim());
      const normalizedOptions = options.map((opt: string) =>
        opt.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || opt.toLowerCase()
      );
      if (new Set(normalizedOptions).size !== options.length) {
        throw new AiUnavailableError('AI returned duplicate answer choices within a quiz question. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= options.length) {
        throw new AiUnavailableError('AI returned a quiz question with an invalid answer key. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      const rawId = optionalText(q.id) || `qz-${i + 1}`;
      const id = seenIds.has(rawId) ? `qz-${i + 1}` : rawId;
      seenIds.add(id);
      const rawBloom = optionalText(q.bloomLevel);
      const bloomLevel = (rawBloom && SUPPORTED_BLOOM_LEVELS.has(rawBloom) ? rawBloom : 'Understand') as
        'Remember' | 'Understand' | 'Apply' | 'Analyze' | 'Evaluate';
      const rawDiff = optionalText(q.difficulty);
      const difficulty = (rawDiff && SUPPORTED_DIFFICULTIES.includes(rawDiff) ? rawDiff : 'medium') as any;

      return {
        id,
        question,
        options,
        correctIndex: q.correctIndex,
        explanation,
        bloomLevel,
        difficulty,
        hints: cleanStringList(q.hints),
      };
    });
  } else if (type === 'summary') {
    const rawSummary = parsed.summary !== undefined ? parsed.summary : parsed;
    if (!rawSummary || typeof rawSummary !== 'object' || Array.isArray(rawSummary)) {
      throw new AiUnavailableError('AI returned a malformed summary structure. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    const executiveSummary = requireText(
      rawSummary.executiveSummary ?? rawSummary.overview ?? rawSummary.summary,
      'executive summary'
    );
    const theoremsAndPrinciples = Array.isArray(rawSummary.theoremsAndPrinciples)
      ? rawSummary.theoremsAndPrinciples
          .filter((t: any) => t && typeof t === 'object' && !Array.isArray(t))
          .map((t: any) => ({
            name: optionalText(t.name ?? t.title) || 'Core Principle',
            statement: optionalText(t.statement ?? t.description ?? t.definition) || '',
            formula: optionalText(t.formula),
            significance: optionalText(t.significance),
          }))
          .filter((t: any) => Boolean(t.statement))
      : [];
    const misconceptions = Array.isArray(rawSummary.misconceptions)
      ? rawSummary.misconceptions
          .filter((m: any) => m && typeof m === 'object' && !Array.isArray(m))
          .map((m: any) => ({
            misconception: optionalText(m.misconception ?? m.myth ?? m.error) || '',
            correction: optionalText(m.correction ?? m.truth ?? m.fix) || '',
          }))
          .filter((m: any) => Boolean(m.misconception && m.correction))
      : [];
    const actionableTakeaways = cleanStringList(rawSummary.actionableTakeaways ?? rawSummary.takeaways);

    content.summary = {
      executiveSummary,
      theoremsAndPrinciples,
      misconceptions,
      actionableTakeaways,
    };
  } else if (type === 'notes') {
    const rawNotes = parsed.notes !== undefined ? parsed.notes : parsed;
    if (!rawNotes || typeof rawNotes !== 'object' || Array.isArray(rawNotes)) {
      throw new AiUnavailableError('AI returned a malformed lecture notes structure. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    const overview = optionalText(rawNotes.overview ?? rawNotes.introduction) || '';
    const sections = Array.isArray(rawNotes.sections)
      ? rawNotes.sections
          .filter((sec: any) => sec && typeof sec === 'object' && !Array.isArray(sec))
          .map((sec: any, idx: number) => ({
            heading: optionalText(sec.heading ?? sec.title) || `Section ${idx + 1}`,
            markdownContent: optionalText(sec.markdownContent ?? sec.content ?? sec.body) || '',
            formulas: cleanStringList(sec.formulas),
          }))
          .filter((sec: any) => Boolean(sec.markdownContent))
      : [];
    const keyDerivations = Array.isArray(rawNotes.keyDerivations)
      ? rawNotes.keyDerivations
          .filter((d: any) => d && typeof d === 'object' && !Array.isArray(d))
          .map((d: any, idx: number) => ({
            name: optionalText(d.name ?? d.title) || `Derivation ${idx + 1}`,
            steps: cleanStringList(d.steps),
          }))
          .filter((d: any) => d.steps.length > 0)
      : [];

    if (!overview && sections.length === 0) {
      throw new AiUnavailableError('AI returned incomplete lecture notes without sections or overview. Please retry.', 'AI_PARSE_ERROR', 503);
    }

    content.notes = {
      title: optionalText(rawNotes.title ?? parsed.title) || 'Structured Study Notes',
      overview,
      sections,
      keyDerivations,
    };
  } else if (type === 'slides') {
    if (!Array.isArray(parsed.slides) || parsed.slides.length === 0) {
      throw new AiUnavailableError('AI returned no presentation slides. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    content.slides = parsed.slides.map((s: any, i: number) => {
      if (!s || typeof s !== 'object' || Array.isArray(s)) {
        throw new AiUnavailableError('AI returned a malformed slide item. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      const slideTitle = requireText(s.title ?? s.heading, 'slide title');
      const bullets = cleanStringList(s.bullets ?? s.points);
      const speakerNotes = optionalText(s.speakerNotes ?? s.notes);
      const calloutFormula = optionalText(s.calloutFormula ?? s.formula);
      if (bullets.length === 0 && !speakerNotes && !calloutFormula) {
        throw new AiUnavailableError(`AI returned slide ${i + 1} without any content. Please retry.`, 'AI_PARSE_ERROR', 503);
      }
      return {
        slideNumber: Number.isInteger(s.slideNumber) && s.slideNumber > 0 ? s.slideNumber : i + 1,
        title: slideTitle,
        subtitle: optionalText(s.subtitle),
        bullets,
        speakerNotes,
        calloutFormula,
      };
    });
  } else if (type === 'worksheet') {
    const rawWs = parsed.worksheet !== undefined ? parsed.worksheet : parsed;
    if (!rawWs || typeof rawWs !== 'object' || Array.isArray(rawWs)) {
      throw new AiUnavailableError('AI returned a malformed worksheet structure. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    if (!Array.isArray(rawWs.problems) || rawWs.problems.length === 0) {
      throw new AiUnavailableError('AI returned no worksheet problems. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    const problems = rawWs.problems.map((p: any, i: number) => {
      if (!p || typeof p !== 'object' || Array.isArray(p)) {
        throw new AiUnavailableError('AI returned a malformed worksheet problem. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      const problemStatement = requireText(p.problemStatement ?? p.prompt ?? p.question, 'worksheet problem statement');
      const solutionSteps = cleanStringList(p.solutionSteps);
      const fallbackSolution = optionalText(p.solution);
      const finalAnswer = optionalText(p.finalAnswer) ?? fallbackSolution;
      if (!finalAnswer && solutionSteps.length === 0) {
        throw new AiUnavailableError('AI returned a worksheet problem without a solution or final answer. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      return {
        id: optionalText(p.id) || `prob-${i + 1}`,
        problemNumber: Number.isInteger(p.problemNumber) && p.problemNumber > 0 ? p.problemNumber : i + 1,
        problemStatement,
        hints: cleanStringList(p.hints ?? (typeof p.hint === 'string' ? [p.hint] : [])),
        solutionSteps: solutionSteps.length > 0 ? solutionSteps : fallbackSolution ? [fallbackSolution] : [],
        finalAnswer: finalAnswer || solutionSteps[solutionSteps.length - 1],
        rubricScore: typeof p.rubricScore === 'number' && Number.isFinite(p.rubricScore) && p.rubricScore > 0
          ? Math.min(100, Math.round(p.rubricScore))
          : 10,
      };
    });
    const rawDiff = optionalText(rawWs.difficulty);
    content.worksheet = {
      title: optionalText(rawWs.title ?? parsed.title) || 'Practice Worksheet',
      instructions: optionalText(rawWs.instructions) || 'Solve the following calibrated problems.',
      difficulty: (rawDiff && SUPPORTED_DIFFICULTIES.includes(rawDiff) ? rawDiff : 'medium') as any,
      problems,
    };
  } else if (type === 'mindmap') {
    const rawMap = parsed.mindmap !== undefined ? parsed.mindmap : parsed;
    if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
      throw new AiUnavailableError('AI returned a malformed mind map structure. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    if (!Array.isArray(rawMap.nodes) || rawMap.nodes.length === 0) {
      throw new AiUnavailableError('AI returned no mind map nodes. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    const seenIds = new Set<string>();
    const rawNodes = rawMap.nodes.map((n: any, i: number) => {
      if (!n || typeof n !== 'object' || Array.isArray(n)) {
        throw new AiUnavailableError('AI returned a malformed mind map node. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      const label = requireText(n.label ?? n.title ?? n.name, 'mind map node label');
      const rawId = optionalText(n.id) || `n-${i}`;
      const id = seenIds.has(rawId) ? `n-${i}` : rawId;
      seenIds.add(id);
      const rawParent = optionalText(n.parentId);
      return {
        id,
        parentId: rawParent && rawParent !== id && rawParent !== 'root' ? rawParent : null,
        label,
        description: optionalText(n.description ?? n.summary),
        formula: optionalText(n.formula),
        category: optionalText(n.category),
      };
    });

    // Break parent cycles or dangling parent references so recursive tree rendering never overflows
    const nodeMap = new Map<string, (typeof rawNodes)[number]>();
    for (const node of rawNodes) nodeMap.set(node.id, node);
    for (const node of rawNodes) {
      if (node.parentId && !nodeMap.has(node.parentId)) {
        node.parentId = null;
      }
    }
    if (!rawNodes.some((n) => n.parentId === null)) {
      rawNodes[0].parentId = null;
    }
    const rootId = rawNodes.find((n) => n.parentId === null)!.id;
    for (const node of rawNodes) {
      if (!node.parentId) continue;
      const visited = new Set<string>([node.id]);
      let cursor: string | null | undefined = node.parentId;
      while (cursor) {
        if (visited.has(cursor)) {
          node.parentId = node.id === rootId ? null : rootId;
          break;
        }
        visited.add(cursor);
        cursor = nodeMap.get(cursor)?.parentId ?? null;
      }
    }

    content.mindmap = {
      rootTopic: optionalText(rawMap.rootTopic ?? parsed.title) || rawNodes[0].label,
      nodes: rawNodes,
    };
  } else if (type === 'key_concepts') {
    const rawConcepts = Array.isArray(parsed.keyConcepts)
      ? parsed.keyConcepts
      : Array.isArray(parsed.concepts)
      ? parsed.concepts
      : null;
    if (!rawConcepts || rawConcepts.length === 0) {
      throw new AiUnavailableError('AI returned no key concepts. Please retry.', 'AI_PARSE_ERROR', 503);
    }
    content.keyConcepts = rawConcepts.map((kc: any) => {
      if (!kc || typeof kc !== 'object' || Array.isArray(kc)) {
        throw new AiUnavailableError('AI returned a malformed key concept item. Please retry.', 'AI_PARSE_ERROR', 503);
      }
      const concept = requireText(kc.concept ?? kc.term ?? kc.name, 'key concept name');
      const definition = requireText(kc.definition ?? kc.statement, 'key concept definition');
      return {
        concept,
        definition,
        invariant: optionalText(kc.invariant ?? kc.formulaOrLaw) || definition,
        formula: optionalText(kc.formula),
        example: optionalText(kc.example) || '',
      };
    });
  }

  return content;
}

function assertNonEmptyGeneratedContent(type: CreatorResourceType, content: CreatorResourceContent): void {
  const emptyError = new AiUnavailableError(
    `AI returned an empty ${type.replace(/_/g, ' ')} structure. Please retry.`,
    'AI_PARSE_ERROR',
    503
  );
  if (type === 'slides' && (!content.slides || content.slides.length === 0)) throw emptyError;
  if (type === 'flashcards' && (!content.flashcards || content.flashcards.length === 0)) throw emptyError;
  if (type === 'quiz' && (!content.quiz || content.quiz.length === 0)) throw emptyError;
  if (type === 'key_concepts' && (!content.keyConcepts || content.keyConcepts.length === 0)) throw emptyError;
  if (type === 'mindmap' && (!content.mindmap || !content.mindmap.nodes?.length)) throw emptyError;
  if (type === 'worksheet' && (!content.worksheet || !content.worksheet.problems?.length)) throw emptyError;
  if (type === 'summary' && (!content.summary || !content.summary.executiveSummary)) throw emptyError;
  if (type === 'notes' && (!content.notes || (!content.notes.overview && !content.notes.sections?.length))) throw emptyError;
}

// -------------------------------------------------------------
// EXPORT & INTEGRATION ACTIONS
// -------------------------------------------------------------

// POST /api/creator/resources/:id/add-to-practice
// Directly transfers generated questions or flashcards into practice memory
router.post('/resources/:id/add-to-practice', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const resource = Database.getResource(userId, req.params.id);

    if (!resource) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }

    let questions;
    try {
      questions = convertCreatorQuiz(resource);
    } catch (error: any) {
      res.status(422).json({ error: error.message });
      return;
    }

    const addedCount = questions.length;

    res.json({
      success: true,
      message: `${addedCount} unverified quiz item${addedCount === 1 ? '' : 's'} ready for a private device-local practice session. No server XP is awarded.`,
      addedCount,
      targetSubject: resource.subjectId,
      questions,
      resourceTitle: resource.title,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to transfer resource to practice.' });
  }
});

// POST /api/creator/resources/:id/export
router.post('/resources/:id/export', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { format = 'markdown' } = req.body || {};
    if (format !== 'json' && format !== 'markdown' && format !== 'text') {
      res.status(400).json({ error: 'Export format must be "json", "markdown", or "text".' });
      return;
    }
    const resource = Database.getResource(userId, req.params.id);

    if (!resource) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }

    if (format === 'json') {
      res.json({
        exportType: 'json',
        filename: buildSafeExportFilename(resource.title, 'json'),
        data: resource,
      });
      return;
    }

    if (format === 'text') {
      res.json({
        exportType: 'text',
        filename: buildSafeExportFilename(resource.title, 'txt'),
        content: resourceToPlainText(resource),
      });
      return;
    }

    const markdown = buildResourceMarkdownExport(resource);
    res.json({
      exportType: 'markdown',
      filename: buildSafeExportFilename(resource.title, 'md'),
      content: markdown,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Export failed.' });
  }
});

export default router;
