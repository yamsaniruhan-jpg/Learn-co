export interface CompactHistoryMessage {
  role: string;
  content: string;
}

export type ChatTurn = CompactHistoryMessage;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(String(text).length / 4));
}

export function compactDifficultyDirective(difficulty?: string): string {
  const tier = String(difficulty || 'intermediate').toLowerCase().trim();
  if (tier === 'beginner' || tier === 'easy') {
    return 'Level: Beginner (intuitive analogies, plain definitions, simple step-by-step math).';
  }
  if (tier === 'advanced' || tier === 'hard') {
    return 'Level: Advanced (rigorous derivations, edge cases, formal notation, proof depth).';
  }
  return 'Level: Intermediate (clear mechanism, balanced notation, worked check).';
}

export function truncateToTokenBudget(
  text: string,
  maxTokens: number,
  mode: 'head' | 'head_tail' = 'head_tail'
): {
  text: string;
  truncated: boolean;
  estimatedTokens: number;
} {
  const raw = String(text || '').trim();
  if (!raw || maxTokens <= 0) {
    return { text: raw, truncated: false, estimatedTokens: estimateTokens(raw) };
  }
  const maxChars = maxTokens * 4;
  if (raw.length <= maxChars) {
    return { text: raw, truncated: false, estimatedTokens: estimateTokens(raw) };
  }

  if (mode === 'head') {
    const compact = `${raw.slice(0, Math.max(24, maxChars - 18)).trim()}\n...[truncated]`;
    return {
      text: compact,
      truncated: true,
      estimatedTokens: estimateTokens(compact),
    };
  }

  // Keep head (65%) + tail (35%) so crucial intro and most recent user query remain intact
  const headChars = Math.floor(maxChars * 0.65);
  const tailChars = Math.max(0, maxChars - headChars - 24);
  const compact = `${raw.slice(0, headChars).trim()}\n...[truncated for token budget]...\n${raw.slice(raw.length - tailChars).trim()}`;
  return {
    text: compact,
    truncated: true,
    estimatedTokens: estimateTokens(compact),
  };
}

/**
 * Deterministically compacts long multi-turn conversation histories with zero extra LLM calls.
 * Older turns beyond `maxRecentTurns` are distilled into a concise `<conversation_summary>` block.
 */
function clipAtWordBoundary(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  let cut = clean.slice(0, Math.max(24, maxChars - 3));
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > cut.length * 0.55) {
    cut = cut.slice(0, lastSpace);
  }
  const inlineDollarCount = (cut.replace(/\$\$/g, '').match(/\$/g) || []).length;
  if (inlineDollarCount % 2 === 1) {
    const lastDollar = cut.lastIndexOf('$');
    if (lastDollar > 0) cut = cut.slice(0, lastDollar);
  }
  return `${cut.trim()}...`;
}

export function compactConversationHistory(
  messages: CompactHistoryMessage[],
  optionsOrMaxRecent:
    | {
        maxRecentTurns?: number;
        maxTotalTokens?: number;
      }
    | number = {},
  _summaryTriggerTurns?: number,
  explicitMaxTotalTokens?: number
): {
  summaryText: string;
  summaryBlock: string;
  recentMessages: CompactHistoryMessage[];
  recentTurns: CompactHistoryMessage[];
  compactedCount: number;
  tokensSaved: number;
  estimatedTokens: number;
} {
  const list = Array.isArray(messages)
    ? messages.filter((m) => m && typeof m.content === 'string' && m.content.trim())
    : [];

  const maxRecent =
    typeof optionsOrMaxRecent === 'number'
      ? Math.max(1, optionsOrMaxRecent)
      : Math.max(1, optionsOrMaxRecent.maxRecentTurns ?? 6);
  const maxTokens =
    typeof explicitMaxTotalTokens === 'number'
      ? Math.max(150, explicitMaxTotalTokens)
      : typeof optionsOrMaxRecent === 'object'
      ? Math.max(150, optionsOrMaxRecent.maxTotalTokens ?? 900)
      : 900;

  const originalJoined = list.map((m) => `${m.role}: ${m.content}`).join('\n');
  const originalTokens = estimateTokens(originalJoined);

  if (list.length <= maxRecent && originalTokens <= maxTokens) {
    const cleanRecent = list.map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 1200),
    }));
    const est = estimateTokens(cleanRecent.map((m) => `${m.role}: ${m.content}`).join('\n'));
    return {
      summaryText: '',
      summaryBlock: '',
      recentMessages: cleanRecent,
      recentTurns: cleanRecent,
      compactedCount: 0,
      tokensSaved: Math.max(0, originalTokens - est),
      estimatedTokens: est,
    };
  }

  const splitIdx = Math.max(0, list.length - maxRecent);
  const older = list.slice(0, splitIdx);
  const recentRaw = list.slice(splitIdx);

  let summaryText = '';
  if (older.length > 0) {
    const bullets = older
      .slice(-10)
      .map((m) => {
        const clean = m.content.replace(/\s+/g, ' ').trim();
        const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
        return `- ${m.role === 'user' ? 'Student' : 'Tutor'}: ${clipAtWordBoundary(firstSentence, 110)}`;
      });
    summaryText = `<conversation_summary turns="${older.length}">\n${bullets.join('\n')}\n</conversation_summary>`;
  }

  const summaryTokens = estimateTokens(summaryText);
  const remainingTokens = Math.max(120, maxTokens - summaryTokens);
  const maxCharsPerRecent = Math.max(
    160,
    Math.floor((remainingTokens * 4) / Math.max(1, recentRaw.length))
  );

  const recentMessages = recentRaw.map((m) => {
    const trimmed = m.content.trim();
    return {
      role: m.role,
      content: clipAtWordBoundary(trimmed, maxCharsPerRecent),
    };
  });

  const totalTokens =
    summaryTokens +
    recentMessages.reduce((acc, m) => acc + estimateTokens(`${m.role}: ${m.content}`), 0);

  return {
    summaryText,
    summaryBlock: summaryText,
    recentMessages,
    recentTurns: recentMessages,
    compactedCount: older.length,
    tokensSaved: Math.max(0, originalTokens - totalTokens),
    estimatedTokens: totalTokens,
  };
}

export function optimizeConversationHistory(
  messages: CompactHistoryMessage[],
  maxRecentTurns = 4,
  maxTotalTokens = 650
) {
  return compactConversationHistory(messages, {
    maxRecentTurns,
    maxTotalTokens,
  });
}

/**
 * Selects only the most query-relevant text chunks (BM25-lite lexical scoring)
 * instead of dumping an entire document into the prompt.
 */
export function selectRelevantContextChunks(
  query: string,
  textOrChunks: string[],
  maxChunks?: number,
  maxTotalTokens?: number
): string[];
export function selectRelevantContextChunks(
  query: string,
  textOrChunks: string,
  options?: { maxChunks?: number; chunkSizeChars?: number; maxTotalChars?: number }
): string;
export function selectRelevantContextChunks(
  query: string,
  textOrChunks: string | string[],
  optionsOrMaxChunks?:
    | { maxChunks?: number; chunkSizeChars?: number; maxTotalChars?: number }
    | number,
  maxTotalTokens?: number
): string | string[] {
  const queryTerms = Array.from(
    new Set(
      String(query || '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3)
    )
  );

  const scoreChunkTokens = (chunk: string, idx: number) => {
    const words = chunk.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    const freq = new Map<string, number>();
    for (const w of words) {
      freq.set(w, (freq.get(w) || 0) + 1);
    }
    let score = idx === 0 ? 1.5 : 0;
    for (const term of queryTerms) {
      const hits = freq.get(term) || 0;
      if (hits > 0) score += 3 + Math.min(2, (hits - 1) * 0.75);
    }
    return score;
  };

  if (Array.isArray(textOrChunks)) {
    const maxChunks =
      typeof optionsOrMaxChunks === 'number'
        ? Math.max(1, optionsOrMaxChunks)
        : optionsOrMaxChunks?.maxChunks ?? 3;
    const maxChars =
      typeof maxTotalTokens === 'number'
        ? Math.max(200, maxTotalTokens * 4)
        : typeof optionsOrMaxChunks === 'object' && optionsOrMaxChunks?.maxTotalChars
        ? optionsOrMaxChunks.maxTotalChars
        : 3200;

    const cleanChunks = textOrChunks.map((c) => String(c || '').trim()).filter(Boolean);
    if (cleanChunks.length === 0) return [];

    const scored = cleanChunks.map((chunk, idx) => ({
      idx,
      chunk,
      score: scoreChunkTokens(chunk, idx),
    }));

    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    const chosen = scored.slice(0, maxChunks).sort((a, b) => a.idx - b.idx);
    const out: string[] = [];
    let usedChars = 0;
    for (const c of chosen) {
      if (usedChars + c.chunk.length > maxChars && out.length > 0) break;
      out.push(c.chunk.slice(0, maxChars));
      usedChars += c.chunk.length;
    }
    return out;
  }

  const options =
    typeof optionsOrMaxChunks === 'object' && optionsOrMaxChunks !== null
      ? optionsOrMaxChunks
      : {};
  const cleanText = String(textOrChunks || '').trim();
  if (!cleanText) return '';
  const maxTotalChars = options.maxTotalChars ?? 3600;
  if (cleanText.length <= maxTotalChars) return cleanText;

  const chunkSize = options.chunkSizeChars ?? 700;
  const maxChunks =
    typeof optionsOrMaxChunks === 'number'
      ? Math.max(1, optionsOrMaxChunks)
      : options.maxChunks ?? 4;

  const paragraphs = cleanText.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const chunks: string[] = [];
  let buffer = '';
  for (const para of paragraphs) {
    if ((buffer + '\n\n' + para).length > chunkSize && buffer) {
      chunks.push(buffer.trim());
      buffer = para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }
  if (buffer) chunks.push(buffer.trim());

  if (chunks.length <= 1) {
    return truncateToTokenBudget(cleanText, Math.floor(maxTotalChars / 4)).text;
  }

  const scored = chunks.map((chunk, idx) => ({
    idx,
    chunk,
    score: scoreChunkTokens(chunk, idx),
  }));

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const chosen = scored.slice(0, maxChunks).sort((a, b) => a.idx - b.idx);
  return chosen.map((c) => c.chunk).join('\n\n---\n\n').slice(0, maxTotalChars);
}

/**
 * Strips unnecessary system prompt verbosity in compact mode.
 */
export function optimizeSystemPrompt(systemPrompt = '', maxTokens = 450): string {
  const clean = String(systemPrompt || '').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return '';
  return truncateToTokenBudget(clean, maxTokens).text;
}
