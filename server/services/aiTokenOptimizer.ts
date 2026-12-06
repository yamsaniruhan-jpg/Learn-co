export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(String(text).length / 4));
}

export function truncateToTokenBudget(text: string, maxTokens: number): {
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

export interface CompactHistoryMessage {
  role: string;
  content: string;
}

/**
 * Deterministically compacts long multi-turn conversation histories with zero extra LLM calls.
 * Older turns beyond `maxRecentTurns` are distilled into a concise `<conversation_summary>` block.
 */
export function compactConversationHistory(
  messages: CompactHistoryMessage[],
  options: {
    maxRecentTurns?: number;
    maxTotalTokens?: number;
  } = {}
): {
  summaryText: string;
  recentMessages: CompactHistoryMessage[];
  compactedCount: number;
  estimatedTokens: number;
} {
  const list = Array.isArray(messages) ? messages.filter((m) => m && typeof m.content === 'string' && m.content.trim()) : [];
  const maxRecent = Math.max(1, options.maxRecentTurns ?? 6);
  const maxTokens = Math.max(150, options.maxTotalTokens ?? 900);

  if (list.length <= maxRecent) {
    const joined = list.map((m) => `${m.role}: ${m.content}`).join('\n');
    if (estimateTokens(joined) <= maxTokens) {
      return {
        summaryText: '',
        recentMessages: list.map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 1200),
        })),
        compactedCount: 0,
        estimatedTokens: estimateTokens(joined),
      };
    }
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
        return `- ${m.role === 'user' ? 'Student' : 'Tutor'}: ${firstSentence.slice(0, 110)}`;
      });
    summaryText = `<conversation_summary turns="${older.length}">\n${bullets.join('\n')}\n</conversation_summary>`;
  }

  // Fit recent messages within remaining token budget
  const summaryTokens = estimateTokens(summaryText);
  const remainingTokens = Math.max(120, maxTokens - summaryTokens);
  const maxCharsPerRecent = Math.max(160, Math.floor((remainingTokens * 4) / Math.max(1, recentRaw.length)));

  const recentMessages = recentRaw.map((m) => {
    const trimmed = m.content.trim();
    return {
      role: m.role,
      content: trimmed.length > maxCharsPerRecent ? `${trimmed.slice(0, maxCharsPerRecent - 3)}...` : trimmed,
    };
  });

  const totalTokens =
    summaryTokens +
    recentMessages.reduce((acc, m) => acc + estimateTokens(`${m.role}: ${m.content}`), 0);

  return {
    summaryText,
    recentMessages,
    compactedCount: older.length,
    estimatedTokens: totalTokens,
  };
}

/**
 * Selects only the most query-relevant text chunks (BM25-lite lexical scoring)
 * instead of dumping an entire document into the prompt.
 */
export function selectRelevantContextChunks(
  query: string,
  text: string,
  options: { maxChunks?: number; chunkSizeChars?: number; maxTotalChars?: number } = {}
): string {
  const cleanText = String(text || '').trim();
  if (!cleanText) return '';
  const maxTotalChars = options.maxTotalChars ?? 3600;
  if (cleanText.length <= maxTotalChars) return cleanText;

  const chunkSize = options.chunkSizeChars ?? 700;
  const maxChunks = options.maxChunks ?? 4;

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

  const queryTerms = Array.from(
    new Set(
      String(query || '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3)
    )
  );

  const scored = chunks.map((chunk, idx) => {
    const lower = chunk.toLowerCase();
    let score = idx === 0 ? 1.5 : 0; // slight preference for intro/definitions
    for (const term of queryTerms) {
      if (lower.includes(term)) score += 3;
    }
    return { idx, chunk, score };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const chosen = scored.slice(0, maxChunks).sort((a, b) => a.idx - b.idx);
  return chosen.map((c) => c.chunk).join('\n\n---\n\n').slice(0, maxTotalChars);
}

/**
 * Strips unnecessary system prompt verbosity in compact mode.
 */
export function optimizeSystemPrompt(systemPrompt: string, maxTokens = 450): string {
  const clean = String(systemPrompt || '').replace(/\n{3,}/g, '\n\n').trim();
  return truncateToTokenBudget(clean, maxTokens).text;
}
