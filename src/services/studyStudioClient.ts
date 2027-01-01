import { apiFetch } from '../utils/csrf';
import type {
  AdaptiveQuizQuestion,
  ArcadeDeck,
  EssayEvaluation,
  ExplainerStoryboard,
  MindMapData,
  PodcastDialogueLine,
  PodcastScript,
  PracticeExam,
  RubricCriterion,
  SourceChapter,
  SourceCitation,
  SourcePassage,
  SpaceSummary,
  StructuredLectureNotes,
  StudySetItem,
} from '../types/studyStudio';

async function postJson<T>(url: string, body: Record<string, any>): Promise<T> {
  const res = await apiFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const StudyStudioClient = {
  generatePodcastScript(params: {
    title?: string;
    content: string;
    format: 'dual_podcast' | 'solo_lecture';
    length: 'brief' | 'standard' | 'deep';
    language?: string;
  }) {
    return postJson<{ success: boolean; script: PodcastScript; modelUsed: string }>(
      '/api/study-studio/podcast/script',
      params
    );
  },

  synthesizePodcastAudio(params: {
    dialogue: PodcastDialogueLine[];
    voiceAlex?: string;
    voiceSam?: string;
    speechLang?: string;
  }) {
    return postJson<{ success: boolean; audioBase64: string; mimeType: string; modelUsed: string }>(
      '/api/study-studio/podcast/synthesize',
      params
    );
  },

  transcribeLectureAudio(params: { audioBase64: string; mimeType: string; language?: string }) {
    return postJson<{ success: boolean; transcript: string; modelUsed: string }>(
      '/api/study-studio/lecture/transcribe',
      params
    );
  },

  generateLectureNotes(params: {
    title?: string;
    transcript: string;
    depth: 'summarized' | 'standard' | 'comprehensive';
    language?: string;
  }) {
    return postJson<{ success: boolean; notes: StructuredLectureNotes; modelUsed: string }>(
      '/api/study-studio/lecture/notes',
      params
    );
  },

  gradeEssay(params: {
    prompt?: string;
    gradeLevel: string;
    essay: string;
    rubric: RubricCriterion[];
    language?: string;
  }) {
    return postJson<{ success: boolean; evaluation: EssayEvaluation; modelUsed: string }>(
      '/api/study-studio/essay/grade',
      params
    );
  },

  generateExplainerStoryboard(params: {
    topic: string;
    context?: string;
    sceneCount?: number;
    language?: string;
  }) {
    return postJson<{ success: boolean; storyboard: ExplainerStoryboard; modelUsed: string }>(
      '/api/study-studio/explainer/storyboard',
      params
    );
  },

  narrateExplainerScene(params: { text: string; voice?: string; speechLang?: string }) {
    return postJson<{ success: boolean; audioBase64: string; mimeType: string; modelUsed: string }>(
      '/api/study-studio/explainer/narrate',
      params
    );
  },

  extractArcadeDeck(params: { title?: string; text: string; count?: number; language?: string }) {
    return postJson<{ success: boolean; deck: ArcadeDeck; modelUsed: string }>(
      '/api/study-studio/arcade/extract',
      params
    );
  },

  importUrl(params: { url: string; language?: string }) {
    return postJson<{ success: boolean; item: StudySetItem }>(
      '/api/study-studio/import-url',
      params
    );
  },

  generateAdaptiveQuiz(params: { content: string; count?: number; language?: string }) {
    return postJson<{ success: boolean; questions: AdaptiveQuizQuestion[]; modelUsed: string }>(
      '/api/study-studio/quiz/generate',
      params
    );
  },

  generatePracticeExam(params: {
    title?: string;
    content: string;
    count?: number;
    durationMinutes?: number;
    language?: string;
  }) {
    return postJson<{ success: boolean; exam: PracticeExam; modelUsed: string }>(
      '/api/study-studio/exam/generate',
      params
    );
  },

  askSourceTutor(params: {
    question: string;
    passages: SourcePassage[];
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    mode?: 'standard' | 'eli5' | 'socratic' | 'exam';
    language?: string;
  }) {
    return postJson<{
      success: boolean;
      answer: string;
      citations: SourceCitation[];
      followUps: string[];
      modelUsed: string;
    }>('/api/study-studio/tutor/ask', params);
  },

  generateChapters(params: { passages: SourcePassage[]; language?: string }) {
    return postJson<{ success: boolean; chapters: SourceChapter[]; modelUsed: string }>(
      '/api/study-studio/source/chapters',
      params
    );
  },

  generateSummary(params: { title?: string; content: string; language?: string }) {
    return postJson<{ success: boolean; summary: SpaceSummary; modelUsed: string }>(
      '/api/study-studio/source/summary',
      params
    );
  },

  generateMindMap(params: { title?: string; content: string; language?: string }) {
    return postJson<{ success: boolean; mindMap: MindMapData; modelUsed: string }>(
      '/api/study-studio/source/mindmap',
      params
    );
  },
};

export function base64ToAudioBlobUrl(base64: string, mimeType = 'audio/wav'): string {
  const cleaned = base64.replace(/^data:[^;]+;base64,/i, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
}
