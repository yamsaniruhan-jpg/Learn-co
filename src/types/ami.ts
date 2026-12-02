export type AmiAgentMode =
  | 'auto'
  | 'research'
  | 'coding'
  | 'education'
  | 'productivity'
  | 'assistant'
  | 'document'
  | 'vision'
  | 'data'
  | 'planning'
  | 'live';

export type AmiModelMode = 'auto' | 'fast' | 'deep';

export type AmiResearchMode =
  | 'quick'
  | 'deep'
  | 'technical'
  | 'academic'
  | 'comparative'
  | 'news';

export type AmiVisionAnalysisMode = 'general' | 'document' | 'data' | 'stem';

export type AmiMemoryCategory = 'preference' | 'project' | 'learning' | 'instruction';
export type AmiMemoryImportance = 'low' | 'medium' | 'high';

export type AmiWorkflowActionType =
  | 'research'
  | 'note'
  | 'task'
  | 'focus_timer'
  | 'simulate'
  | 'navigate'
  | 'open_website';

export type AmiScenarioDomain = 'academic' | 'career' | 'project' | 'decision';

export type AmiBriefMode = 'daily_plan' | 'meeting_prep';

export type AmiVoiceName = 'Zephyr' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir';

export interface AmiAttachment {
  name: string;
  mimeType: string;
  data: string; // base64 string (without data URL prefix)
}

export interface AmiCitation {
  title: string;
  url: string;
}

export interface AmiChatTrace {
  agentUsed: AmiAgentMode;
  agentLabel: string;
  modelUsed: string;
  latencyMs: number;
  memoriesUsedCount: number;
  usedSearchGrounding: boolean;
  usedUrlContext: boolean;
}

export interface AmiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citations?: AmiCitation[];
  trace?: AmiChatTrace;
  attachmentName?: string;
}

export interface AmiChatResponse {
  reply: string;
  citations: AmiCitation[];
  trace: AmiChatTrace;
  suggestedMemory?: {
    title: string;
    content: string;
    category: AmiMemoryCategory;
    importance: AmiMemoryImportance;
  };
  guestPreview?: boolean;
}

export interface AmiResearchReport {
  id: string;
  userId: string;
  query: string;
  mode: AmiResearchMode;
  focusUrls: string[];
  title: string;
  summary: string;
  reportMarkdown: string;
  citations: AmiCitation[];
  modelUsed: string;
  latencyMs: number;
  createdAt: string;
  updatedAt: string;
}

export interface AmiChartPoint {
  label: string;
  value: number;
}

export interface AmiVisionResult {
  title: string;
  mode: AmiVisionAnalysisMode;
  summary: string;
  insights: string[];
  extractedContent: string;
  chartSeries?: AmiChartPoint[];
  modelUsed: string;
  latencyMs: number;
}

export interface AmiMemoryItem {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: AmiMemoryCategory;
  importance: AmiMemoryImportance;
  createdAt: string;
  updatedAt: string;
}

export interface AmiWorkflowStep {
  id: string;
  title: string;
  actionType: AmiWorkflowActionType;
  instruction: string;
  requiresConfirm: boolean;
  payload?: {
    query?: string;
    tabId?: string;
    url?: string;
    noteTitle?: string;
    noteContent?: string;
    minutes?: number;
    scenario?: string;
  };
  status?: 'pending' | 'running' | 'completed' | 'skipped';
  output?: string;
}

export interface AmiWorkflowPlan {
  id: string;
  userId: string;
  goal: string;
  title: string;
  steps: AmiWorkflowStep[];
  modelUsed: string;
  createdAt: string;
  updatedAt: string;
}

export interface AmiSimulationVariable {
  name: string;
  value: string;
}

export interface AmiSimulationOutcome {
  name: string;
  probabilityPct: number;
  outcomeSummary: string;
  trajectoryPoints: number[];
}

export interface AmiSimulationResult {
  title: string;
  domain: AmiScenarioDomain;
  horizon: string;
  executiveSummary: string;
  scenarios: AmiSimulationOutcome[];
  risks: string[];
  recommendedActions: string[];
  modelUsed: string;
  latencyMs: number;
}

export interface AmiBriefResult {
  mode: AmiBriefMode;
  title: string;
  summary: string;
  priorities: string[];
  watchouts: string[];
  modelUsed: string;
  generatedAt: string;
}

export interface AmiWeatherData {
  locationName: string;
  country?: string;
  latitude: number;
  longitude: number;
  temperatureC: number;
  apparentTemperatureC: number;
  windSpeedKmh: number;
  humidityPct?: number;
  conditionLabel: string;
  conditionCode: number;
  isDay: boolean;
  observedAt: string;
}

export interface AmiModelCapabilities {
  geminiConfigured: boolean;
  liveModel: string;
  fastModel: string;
  reasoningModel: string;
  transcribeModel?: string;
  weatherProvider: string;
  features: string[];
}

export interface AmiTranscribeResponse {
  transcript: string;
  modelUsed: string;
  latencyMs: number;
}
