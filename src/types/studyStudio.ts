export interface PodcastDialogueLine {
  speaker: 'Alex' | 'Sam';
  text: string;
  style?: string;
}

export interface PodcastScript {
  title: string;
  summary: string;
  durationEstimateMinutes: number;
  keyTakeaways: string[];
  dialogue: PodcastDialogueLine[];
}

export interface LectureNoteSection {
  heading: string;
  bullets: string[];
}

export interface LectureFlashcard {
  front: string;
  back: string;
}

export interface StructuredLectureNotes {
  title: string;
  summary: string;
  sections: LectureNoteSection[];
  keyTerms: Array<{ term: string; definition: string }>;
  examAlerts: string[];
  flashcards: LectureFlashcard[];
}

export interface RubricCriterion {
  id: string;
  name: string;
  weight: number;
  description: string;
}

export interface EssayCriterionScore {
  criterionName: string;
  score: number;
  maxScore: number;
  level: 'Exemplary' | 'Proficient' | 'Developing' | 'Needs Work';
  feedback: string;
}

export interface EssayAnnotation {
  quote: string;
  type: 'strength' | 'suggestion' | 'issue';
  comment: string;
  rewriteSuggestion: string;
}

export interface EssayEvaluation {
  overallScore: number;
  letterGrade: string;
  summaryVerdict: string;
  wordCount: number;
  criteriaScores: EssayCriterionScore[];
  annotations: EssayAnnotation[];
  strengths: string[];
  priorityFixes: string[];
  revisedThesisSuggestion: string;
}

export type ExplainerDiagramType =
  | 'flow'
  | 'comparison'
  | 'cycle'
  | 'timeline'
  | 'formula'
  | 'pillars';

export interface ExplainerScene {
  sceneNumber: number;
  title: string;
  narration: string;
  caption: string;
  diagramType: ExplainerDiagramType;
  nodes: Array<{ label: string; detail: string }>;
  formula?: string;
  keyTakeaway: string;
  durationSeconds: number;
}

export interface ExplainerStoryboard {
  title: string;
  overview: string;
  estimatedTotalSeconds: number;
  scenes: ExplainerScene[];
}

export interface ArcadeCard {
  id: string;
  term: string;
  definition: string;
}

export interface ArcadeDeck {
  id: string;
  title: string;
  subject: string;
  cards: ArcadeCard[];
  createdAt: string;
}

export interface StudySetItem {
  id: string;
  kind: 'file' | 'youtube' | 'url' | 'note' | 'lecture';
  title: string;
  content: string;
  sourceUrl?: string;
  fileName?: string;
  addedAt: string;
}

export interface StudySet {
  id: string;
  title: string;
  subject: string;
  description: string;
  items: StudySetItem[];
  cards: ArcadeCard[];
  updatedAt: string;
  createdAt: string;
}

export interface AdaptiveQuizQuestion {
  id: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PracticeExamQuestion {
  id: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PracticeExam {
  title: string;
  durationMinutes: number;
  questions: PracticeExamQuestion[];
}

export interface SourcePassage {
  id: number;
  sourceTitle: string;
  text: string;
}

export interface SourceCitation {
  refNumber: number;
  sourceTitle: string;
  quote: string;
}

export interface TutorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: SourceCitation[];
  followUps?: string[];
  createdAt: string;
}

export interface SourceChapter {
  index: number;
  timestamp: string;
  title: string;
  summary: string;
  keyQuote: string;
  passageRef: number;
}

export interface SpaceSummary {
  title: string;
  tldr: string;
  keyTakeaways: string[];
  sections: Array<{ heading: string; points: string[] }>;
  examTraps: string[];
}

export interface MindMapNode {
  id: string;
  label: string;
  detail: string;
  level: 0 | 1 | 2;
  parentId?: string;
}

export interface MindMapData {
  title: string;
  nodes: MindMapNode[];
}

