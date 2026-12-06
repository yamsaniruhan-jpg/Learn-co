import { buildApiHeaders } from '../utils/csrf';
import type { ExplanationDifficulty } from '../types/curriculum';
import type { SavedFlashcard, SavedNote } from '../types/auth';

export interface AiTeacherLesson {
  title: string;
  overview: string;
  simpleExplanation: string;
  keyTakeaways: string[];
  workedExample: { problem: string; solution: string };
  quickCheck: { question: string; answer: string };
}

export interface AiGeneratedQuizQuestion {
  id: string;
  questionType?: 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'match' | string;
  questionText: string;
  options: string[];
  matchPairs?: Array<{ left: string; right: string }>;
  correctAnswer: string;
  explanation: string;
}

export interface AiGeneratedNote {
  title: string;
  summary: string;
  keyTerms: string[];
  markdownNotes: string;
}

export interface AiRevisionPlan {
  headline: string;
  priorityTopics: string[];
  dailySchedule: Array<{ day: string; focus: string; tasks: string[]; minutes: number }>;
  cheatSheetMarkdown: string;
}

export interface AiTestEvaluation {
  score: number;
  gradeBand: string;
  strengths: string[];
  gaps: string[];
  constructiveFeedback: string;
  modelSolution: string;
}

export interface AiCostMeta {
  cacheHit?: boolean;
  cacheLayer?: string;
  bankReused?: boolean;
  creditsCharged?: number;
  creditsRemaining?: number;
  modelUsed?: string;
}

async function postJson<T>(url: string, body: Record<string, any>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: buildApiHeaders(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const AiToolsClient = {
  teachConcept(params: {
    topic: string;
    subject: string;
    difficulty: ExplanationDifficulty;
    goal?: string;
  }) {
    return postJson<{ success: boolean; difficulty: ExplanationDifficulty; lesson: AiTeacherLesson } & AiCostMeta>(
      '/api/ai/teacher',
      params
    );
  },

  solveDoubt(params: {
    prompt: string;
    mode?: 'socratic_hint' | 'conceptual_explainer' | 'step_by_step';
    difficulty: ExplanationDifficulty;
    context?: string;
  }) {
    return postJson<{ reply: string; fallback?: boolean; difficulty?: ExplanationDifficulty } & AiCostMeta>(
      '/api/ai/chat',
      params
    );
  },

  generateQuiz(params: {
    subject: string;
    chapter?: string;
    topic: string;
    difficulty: ExplanationDifficulty;
    questionType?: 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'match' | 'mixed';
    count: number;
  }) {
    return postJson<{ success: boolean; questions: AiGeneratedQuizQuestion[]; source?: string } & AiCostMeta>(
      '/api/ai/quiz/generate',
      params
    );
  },

  makeNotes(params: {
    title?: string;
    subject: string;
    material: string;
    difficulty: ExplanationDifficulty;
  }) {
    return postJson<{ success: boolean; note: AiGeneratedNote; difficulty: ExplanationDifficulty } & AiCostMeta>(
      '/api/ai/notes-maker',
      params
    );
  },

  buildRevisionPlan(params: {
    focusSubject: string;
    examTarget?: string;
    daysAvailable: number;
    difficulty: ExplanationDifficulty;
    weakTopics: string[];
  }) {
    return postJson<{ success: boolean; plan: AiRevisionPlan; difficulty: ExplanationDifficulty } & AiCostMeta>(
      '/api/ai/revision-assistant',
      params
    );
  },

  evaluateTestAnswer(params: {
    subject: string;
    questionPrompt: string;
    studentAnswer: string;
    rubric?: string;
    difficulty: ExplanationDifficulty;
  }) {
    return postJson<{ success: boolean; evaluation: AiTestEvaluation } & AiCostMeta>(
      '/api/ai/evaluate-test',
      params
    );
  },

  // Per-User Saved Notes
  async listSavedNotes(): Promise<SavedNote[]> {
    const res = await fetch('/api/user/notes', { credentials: 'include' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to load saved notes');
    return data.notes || [];
  },

  saveNote(payload: {
    title: string;
    subjectId: string;
    topicId?: string;
    difficulty: ExplanationDifficulty;
    summary: string;
    markdownNotes: string;
    keyTerms?: string[];
    sourceType?: SavedNote['sourceType'];
  }) {
    return postJson<{ success: boolean; note: SavedNote }>('/api/user/notes', payload);
  },

  async deleteNote(id: string): Promise<void> {
    const res = await fetch(`/api/user/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildApiHeaders(),
      credentials: 'include',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.error || 'Failed to delete note');
    }
  },

  // Per-User Saved Flashcards + SM-2 review
  async listSavedFlashcards(): Promise<SavedFlashcard[]> {
    const res = await fetch('/api/user/flashcards', { credentials: 'include' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Failed to load flashcards');
    return data.flashcards || [];
  },

  saveFlashcard(payload: {
    front: string;
    back: string;
    subjectId: string;
    topicTitle?: string;
    conceptId?: string;
    difficulty?: ExplanationDifficulty;
  }) {
    return postJson<{ success: boolean; flashcard: SavedFlashcard }>('/api/user/flashcards', payload);
  },

  reviewFlashcard(id: string, quality: number) {
    return postJson<{ success: boolean; flashcard: SavedFlashcard }>(
      `/api/user/flashcards/${encodeURIComponent(id)}/review`,
      { quality }
    );
  },

  async deleteFlashcard(id: string): Promise<void> {
    const res = await fetch(`/api/user/flashcards/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildApiHeaders(),
      credentials: 'include',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.error || 'Failed to delete flashcard');
    }
  },
};
