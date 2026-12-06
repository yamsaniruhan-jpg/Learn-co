import { Database } from '../db';
import { MASTER_QUESTION_BANK } from '../data/questionBankData';
import type { ReusableQuestionRecord, ReusableQuestionType } from '../../src/types/aiCost';

/**
 * Curated non-MCQ question starter bank so True/False, Fill-in-Blank, and Match-the-Following
 * quiz requests can also be served from the Reusable Question Bank at 0 AI token cost.
 */
const CURATED_INTERACTIVE_BANK: ReusableQuestionRecord[] = [
  {
    id: 'rq-tf-math-1',
    subject: 'math',
    chapter: 'Calculus Foundations',
    topic: 'Differentiability & Continuity',
    difficulty: 'intermediate',
    questionType: 'true_false',
    questionText: 'Every continuous function on $\\mathbb{R}$ is differentiable everywhere on $\\mathbb{R}$.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'Counterexample: $f(x) = |x|$ is continuous at $x = 0$, but has a sharp corner so $f\'(0)$ does not exist.',
    tags: ['calculus', 'continuity', 'differentiability'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
  {
    id: 'rq-tf-math-2',
    subject: 'math',
    chapter: 'Linear Algebra',
    topic: 'Eigenvalues & Matrices',
    difficulty: 'intermediate',
    questionType: 'true_false',
    questionText: 'Every square invertible matrix has zero as an eigenvalue.',
    options: ['True', 'False'],
    correctAnswer: 'False',
    explanation: 'If $\\lambda = 0$ is an eigenvalue of $A$, then $\\det(A - 0I) = \\det(A) = 0$, meaning $A$ is singular (non-invertible).',
    tags: ['linear algebra', 'eigenvalues', 'determinant'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
  {
    id: 'rq-tf-cs-1',
    subject: 'cs',
    chapter: 'Algorithms & Complexity',
    topic: 'Graph Traversals',
    difficulty: 'beginner',
    questionType: 'true_false',
    questionText: 'Breadth-First Search (BFS) uses a Queue (FIFO) and guarantees the shortest path in an unweighted graph.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'BFS explores nodes level by level using a FIFO queue, reaching nodes by minimum edge count first.',
    tags: ['bfs', 'graph', 'shortest path'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
  {
    id: 'rq-tf-physics-1',
    subject: 'physics',
    chapter: 'Mechanics & Conservation',
    topic: 'Work and Energy',
    difficulty: 'beginner',
    questionType: 'true_false',
    questionText: 'The net work done by conservative forces around any closed path is always zero.',
    options: ['True', 'False'],
    correctAnswer: 'True',
    explanation: 'Conservative forces depend only on endpoints ($\\oint \\mathbf{F}\\cdot d\\mathbf{r} = 0$), so closed-loop net work is zero.',
    tags: ['physics', 'work', 'conservative force'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
  {
    id: 'rq-fib-math-1',
    subject: 'math',
    chapter: 'Calculus Foundations',
    topic: 'Derivatives',
    difficulty: 'beginner',
    questionType: 'fill_in_blank',
    questionText: 'The derivative of $f(x) = \\sin(3x)$ with respect to $x$ is ______.',
    options: [],
    correctAnswer: '3cos(3x)',
    explanation: 'Applying the Chain Rule gives $\\frac{d}{dx}\\sin(3x) = \\cos(3x)\\cdot 3 = 3\\cos(3x)$.',
    tags: ['derivatives', 'chain rule'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
  {
    id: 'rq-fib-cs-1',
    subject: 'cs',
    chapter: 'Algorithms & Complexity',
    topic: 'Sorting & Searching',
    difficulty: 'beginner',
    questionType: 'fill_in_blank',
    questionText: 'The worst-case time complexity of Binary Search on a sorted array of $n$ elements is O(______).',
    options: [],
    correctAnswer: 'log n',
    explanation: 'Each comparison halves the remaining search interval, requiring at most $\\lceil \\log_2(n+1) \\rceil$ steps: $O(\\log n)$.',
    tags: ['binary search', 'big-o'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
  {
    id: 'rq-fib-chem-1',
    subject: 'chemistry',
    chapter: 'Equilibrium & Acids',
    topic: 'pH Scale',
    difficulty: 'beginner',
    questionType: 'fill_in_blank',
    questionText: 'At $25^\\circ\\text{C}$, a neutral aqueous solution has a pH value equal to ______.',
    options: [],
    correctAnswer: '7',
    explanation: 'Since $K_w = 10^{-14}$ at $25^\\circ\\text{C}$, $[\\text{H}^+] = [\\text{OH}^-] = 10^{-7}\\text{ M}$, giving $\\text{pH} = -\\log_{10}(10^{-7}) = 7$.',
    tags: ['chemistry', 'ph', 'equilibrium'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
  {
    id: 'rq-match-cs-1',
    subject: 'cs',
    chapter: 'Algorithms & Complexity',
    topic: 'Data Structures & Complexities',
    difficulty: 'intermediate',
    questionType: 'match',
    questionText: 'Match each algorithm or data structure operation with its standard time complexity.',
    options: ['O(1) average lookup', 'O(log n) worst-case', 'O(n log n) guaranteed', 'O(V + E) traversal'],
    correctAnswer: 'Hash Table -> O(1) average lookup | Binary Search -> O(log n) worst-case | Merge Sort -> O(n log n) guaranteed | BFS / DFS -> O(V + E) traversal',
    pairs: [
      { left: 'Hash Table Lookup', right: 'O(1) average lookup' },
      { left: 'Binary Search', right: 'O(log n) worst-case' },
      { left: 'Merge Sort', right: 'O(n log n) guaranteed' },
      { left: 'BFS / DFS', right: 'O(V + E) traversal' },
    ],
    explanation: 'Hash tables offer amortized $O(1)$ lookups; Binary Search halves ranges in $O(\\log n)$; Merge Sort guarantees $O(n\\log n)$; graph BFS/DFS visits every vertex and edge once.',
    tags: ['algorithms', 'complexity', 'data structures'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
  {
    id: 'rq-match-physics-1',
    subject: 'physics',
    chapter: 'Physics Foundations',
    topic: 'Fundamental Laws & Units',
    difficulty: 'beginner',
    questionType: 'match',
    questionText: 'Match each physical quantity with its SI unit.',
    options: ['Newton (N)', 'Joule (J)', 'Watt (W)', 'Tesla (T)'],
    correctAnswer: 'Force -> Newton (N) | Energy / Work -> Joule (J) | Power -> Watt (W) | Magnetic Field B -> Tesla (T)',
    pairs: [
      { left: 'Force', right: 'Newton (N)' },
      { left: 'Energy / Work', right: 'Joule (J)' },
      { left: 'Power', right: 'Watt (W)' },
      { left: 'Magnetic Field B', right: 'Tesla (T)' },
    ],
    explanation: 'Force is measured in $\\text{kg}\\cdot\\text{m}/\\text{s}^2$ (Newtons), energy in $\\text{N}\\cdot\\text{m}$ (Joules), power in $\\text{J}/\\text{s}$ (Watts), and magnetic flux density in Tesla.',
    tags: ['physics', 'si units'],
    source: 'master_bank',
    createdAt: '2026-01-01T00:00:00.000Z',
    usageCount: 0,
  },
];

function mapSubjectAlias(raw: string): string {
  const s = String(raw || '').toLowerCase().trim();
  if (s === 'mathematics' || s === 'calculus') return 'math';
  if (s === 'computer science' || s === 'computer science & ai') return 'cs';
  if (s === 'data science') return 'data_science';
  return s;
}

function mapDifficultyTier(raw?: string): 'beginner' | 'intermediate' | 'advanced' {
  const d = String(raw || '').toLowerCase().trim();
  if (d === 'beginner' || d === 'easy') return 'beginner';
  if (d === 'advanced' || d === 'hard') return 'advanced';
  return 'intermediate';
}

function normalizeQuestionType(raw?: string): ReusableQuestionType {
  const t = String(raw || '').toLowerCase().trim();
  if (t === 'true_false' || t === 'fill_in_blank' || t === 'match') return t;
  return 'multiple_choice';
}

export class ReusableQuestionBank {
  private static totalReuses = 0;

  private static getMasterAsReusable(): ReusableQuestionRecord[] {
    const converted: ReusableQuestionRecord[] = MASTER_QUESTION_BANK
      .filter((q) => Array.isArray(q.options) && q.options.length >= 2)
      .map((q) => ({
        id: q.id,
        subject: mapSubjectAlias(q.subjectId),
        chapter: q.courseId || q.topicId || 'Core Curriculum',
        topic: q.topicId || 'General',
        difficulty: mapDifficultyTier(q.difficulty),
        questionType: 'multiple_choice' as const,
        questionText: q.questionText,
        options: q.options || [],
        correctAnswer: Array.isArray(q.correctAnswer) ? String(q.correctAnswer[0] || '') : String(q.correctAnswer || ''),
        explanation: q.explanation,
        tags: q.tags || [],
        source: 'master_bank' as const,
        createdAt: '2026-01-01T00:00:00.000Z',
        usageCount: 0,
      }));
    return [...converted, ...CURATED_INTERACTIVE_BANK];
  }

  static listAll(): ReusableQuestionRecord[] {
    const stored = Database.listReusableQuestionBank();
    const master = this.getMasterAsReusable();
    const byId = new Map<string, ReusableQuestionRecord>();
    for (const q of master) byId.set(q.id, q);
    for (const q of stored) byId.set(q.id, q);
    return Array.from(byId.values());
  }

  /**
   * Finds matching stored/master bank questions before triggering any AI generation call.
   */
  static findReusableQuestions(params: {
    subject?: string;
    chapter?: string;
    topic?: string;
    difficulty?: string;
    questionType?: ReusableQuestionType | 'all';
    count: number;
  }): ReusableQuestionRecord[] {
    const targetSub = params.subject && params.subject !== 'all' ? mapSubjectAlias(params.subject) : '';
    const targetChapter = String(params.chapter || '').toLowerCase().trim();
    const targetTopic = String(params.topic || '').toLowerCase().trim();
    const targetDiff = params.difficulty ? mapDifficultyTier(params.difficulty) : undefined;
    const targetType = params.questionType && params.questionType !== 'all'
      ? normalizeQuestionType(params.questionType)
      : undefined;

    const topicTokens = targetTopic
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3);

    const pool = this.listAll();
    const scored: Array<{ q: ReusableQuestionRecord; score: number }> = [];

    for (const q of pool) {
      if (targetType && q.questionType !== targetType) continue;
      if (targetSub && mapSubjectAlias(q.subject) !== targetSub) continue;

      let score = 0;
      if (targetSub && mapSubjectAlias(q.subject) === targetSub) score += 10;
      if (targetDiff && q.difficulty === targetDiff) score += 3;

      const haystack = `${q.topic} ${q.chapter} ${q.questionText} ${(q.tags || []).join(' ')}`.toLowerCase();
      if (targetTopic) {
        if (q.topic.toLowerCase().includes(targetTopic)) score += 12;
        for (const tok of topicTokens) {
          if (haystack.includes(tok)) score += 4;
        }
      }
      if (targetChapter && q.chapter.toLowerCase().includes(targetChapter)) {
        score += 5;
      }

      // Require strong topical match when a specific topic was requested so irrelevant questions aren't served
      const topicMatchRequired = topicTokens.length > 0;
      const matchedTopic = topicTokens.some((tok) => haystack.includes(tok)) ||
        (targetTopic && q.topic.toLowerCase().includes(targetTopic));

      if (!topicMatchRequired || matchedTopic) {
        scored.push({ q, score });
      }
    }

    scored.sort((a, b) => b.score - a.score || (a.q.usageCount || 0) - (b.q.usageCount || 0));
    const selected = scored.slice(0, params.count).map((item) => item.q);

    if (selected.length > 0) {
      this.totalReuses += selected.length;
      for (const q of selected) {
        if (q.source !== 'master_bank' || Database.listReusableQuestionBank().some((s) => s.id === q.id)) {
          Database.saveReusableQuestion({
            ...q,
            usageCount: (q.usageCount || 0) + 1,
          });
        }
      }
    }

    return selected;
  }

  /**
   * Saves a batch of AI-generated questions into the persistent reusable question bank.
   */
  static storeBatch(params: {
    subject: string;
    chapter?: string;
    topic: string;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    questionType: ReusableQuestionType;
    source?: 'ai_batch' | 'admin_seed';
    questions: Array<{
      id?: string;
      questionText: string;
      options?: string[];
      correctAnswer: string;
      pairs?: Array<{ left: string; right: string }>;
      explanation: string;
      tags?: string[];
    }>;
  }): ReusableQuestionRecord[] {
    const now = new Date().toISOString();
    const subject = mapSubjectAlias(params.subject);
    const records: ReusableQuestionRecord[] = params.questions
      .filter((q) => q && typeof q.questionText === 'string' && q.questionText.trim().length > 5)
      .map((q, idx) => ({
        id: q.id && !q.id.startsWith('ai-q-') ? q.id : `rqb-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        subject,
        chapter: params.chapter || params.topic || 'Core Curriculum',
        topic: params.topic,
        difficulty: params.difficulty,
        questionType: params.questionType,
        questionText: q.questionText.trim(),
        options: Array.isArray(q.options) ? q.options.map(String) : [],
        correctAnswer: String(q.correctAnswer || ''),
        ...(Array.isArray(q.pairs) && q.pairs.length > 0 ? { pairs: q.pairs } : {}),
        explanation: String(q.explanation || ''),
        tags: Array.isArray(q.tags) ? q.tags : [subject, params.topic.toLowerCase()],
        source: params.source || 'ai_batch',
        createdAt: now,
        usageCount: 0,
      }));

    if (records.length > 0) {
      Database.saveReusableQuestionBatch(records);
    }
    return records;
  }

  static getStats() {
    const all = this.listAll();
    const bySubject: Record<string, number> = {};
    const byType: Record<string, number> = {};
    let storedUsageSum = 0;

    for (const q of all) {
      bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
      byType[q.questionType] = (byType[q.questionType] || 0) + 1;
      storedUsageSum += q.usageCount || 0;
    }

    return {
      totalQuestions: all.length,
      storedAiQuestions: Database.listReusableQuestionBank().length,
      bySubject,
      byType,
      totalReuses: Math.max(this.totalReuses, storedUsageSum),
    };
  }
}
