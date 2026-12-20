import { AuthClient } from './authClient';
import { buildApiHeaders, ensureCsrfToken } from '../utils/csrf';
import { evaluateStudyRelevance, STUDY_ONLY_REFUSAL_MESSAGE } from '../utils/studyGuardrail';
import type {
  AmiAgentMode,
  AmiAttachment,
  AmiBriefMode,
  AmiBriefResult,
  AmiChatMessage,
  AmiChatResponse,
  AmiMemoryCategory,
  AmiMemoryImportance,
  AmiMemoryItem,
  AmiModelCapabilities,
  AmiModelMode,
  AmiResearchMode,
  AmiResearchReport,
  AmiScenarioDomain,
  AmiSimulationResult,
  AmiSimulationVariable,
  AmiTranscribeResponse,
  AmiVisionAnalysisMode,
  AmiVisionResult,
  AmiWeatherData,
  AmiWorkflowPlan,
  AmiWorkflowStep,
} from '../types/ami';

const GUEST_AMI_MEM_KEY = 'learnco_guest_ami_memories_v1';
const GUEST_AMI_RES_KEY = 'learnco_guest_ami_research_v1';
const GUEST_AMI_WF_KEY = 'learnco_guest_ami_workflows_v1';

function readGuestStore<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeGuestStore<T>(key: string, val: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage limits
  }
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const method = (init?.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    await ensureCsrfToken();
  }
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: buildApiHeaders(
      init?.headers as Record<string, string> | undefined,
      method !== 'GET' && method !== 'HEAD'
    ),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

export class AmiClient {
  static async verifyCapabilities(): Promise<AmiModelCapabilities> {
    const data = await apiJson<{ capabilities: AmiModelCapabilities }>('/api/ami/models/verify');
    return data.capabilities;
  }

  static async getWeather(params: { city?: string; lat?: number; lon?: number }): Promise<AmiWeatherData> {
    const qs = new URLSearchParams();
    if (params.city) qs.set('city', params.city);
    if (params.lat !== undefined && params.lon !== undefined) {
      qs.set('lat', String(params.lat));
      qs.set('lon', String(params.lon));
    }
    const data = await apiJson<{ weather: AmiWeatherData }>(`/api/ami/weather?${qs.toString()}`);
    return data.weather;
  }

  static async chat(params: {
    prompt: string;
    agentMode: AmiAgentMode;
    modelMode: AmiModelMode;
    history: Array<Pick<AmiChatMessage, 'role' | 'content'>>;
    focusUrls?: string[];
    attachment?: AmiAttachment | null;
  }): Promise<AmiChatResponse> {
    if (!AuthClient.hasSession()) {
      const verdict = evaluateStudyRelevance([params.prompt, ...(params.focusUrls || [])]);
      if (!verdict.allowed) {
        throw new Error(verdict.message || STUDY_ONLY_REFUSAL_MESSAGE);
      }
      const memCount = readGuestStore<AmiMemoryItem[]>(GUEST_AMI_MEM_KEY, []).length;
      const modeLabel = params.agentMode === 'auto' ? 'Auto Orchestrator' : `${params.agentMode.toUpperCase()} Agent`;
      return {
        reply: `**AMI Guest Mode Preview (${modeLabel})**\n\nYou asked: *"${params.prompt.slice(0, 180)}"*\n\nSign in to unlock live Gemini 4 reasoning, Google Search citations, URL grounding, and multimodal file analysis. In Guest Mode, your prompt stays strictly local in this browser tab (${memCount} temporary vault items loaded).`,
        citations: [],
        trace: {
          agentUsed: params.agentMode,
          agentLabel: `${modeLabel} (Guest Preview)`,
          modelUsed: 'guest-preview',
          latencyMs: 24,
          memoriesUsedCount: memCount,
          usedSearchGrounding: false,
          usedUrlContext: false,
        },
        guestPreview: true,
      };
    }

    return apiJson<AmiChatResponse>('/api/ami/chat', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  static async runResearch(params: {
    query: string;
    mode: AmiResearchMode;
    focusUrls?: string[];
  }): Promise<AmiResearchReport> {
    if (!AuthClient.hasSession()) {
      const verdict = evaluateStudyRelevance([params.query, ...(params.focusUrls || [])]);
      if (!verdict.allowed) {
        throw new Error(verdict.message || STUDY_ONLY_REFUSAL_MESSAGE);
      }
      const now = new Date().toISOString();
      const report: AmiResearchReport = {
        id: `guest-res-${Date.now()}`,
        userId: 'guest',
        query: params.query,
        mode: params.mode,
        focusUrls: params.focusUrls || [],
        title: `Guest Research Preview: ${params.query.slice(0, 64)}`,
        summary: 'Preview synthesis structure. Sign in for live Google Search grounding and URL verification.',
        reportMarkdown: `### Executive Summary\nThis is a non-persisted Guest Mode preview for **${params.query}** using **${params.mode.toUpperCase()}** mode.\n\n### Verified Findings\n- Establish clear research criteria and primary evidence benchmarks before drawing conclusions.\n- Sign in to run live grounded web synthesis via Gemini Search & URL Context.\n\n### Open Debates / Limitations\n- Live citations require an authenticated scholar session.`,
        citations: [],
        modelUsed: 'guest-preview',
        latencyMs: 18,
        createdAt: now,
        updatedAt: now,
      };
      const existing = readGuestStore<AmiResearchReport[]>(GUEST_AMI_RES_KEY, []);
      writeGuestStore(GUEST_AMI_RES_KEY, [report, ...existing].slice(0, 8));
      return report;
    }

    const data = await apiJson<{ report: AmiResearchReport }>('/api/ami/research', {
      method: 'POST',
      body: JSON.stringify({ ...params, saveReport: true }),
    });
    return data.report;
  }

  static async listResearch(): Promise<AmiResearchReport[]> {
    if (!AuthClient.hasSession()) {
      return readGuestStore<AmiResearchReport[]>(GUEST_AMI_RES_KEY, []);
    }
    const data = await apiJson<{ reports: AmiResearchReport[] }>('/api/ami/research');
    return data.reports || [];
  }

  static async deleteResearch(id: string): Promise<void> {
    if (!AuthClient.hasSession()) {
      const existing = readGuestStore<AmiResearchReport[]>(GUEST_AMI_RES_KEY, []);
      writeGuestStore(
        GUEST_AMI_RES_KEY,
        existing.filter((r) => r.id !== id)
      );
      return;
    }
    await apiJson(`/api/ami/research/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  static async analyzeVisionFile(params: {
    mode: AmiVisionAnalysisMode;
    prompt?: string;
    attachment: AmiAttachment;
  }): Promise<AmiVisionResult> {
    if (!AuthClient.hasSession()) {
      const verdict = evaluateStudyRelevance([params.prompt, params.attachment?.name]);
      if (!verdict.allowed) {
        throw new Error(verdict.message || STUDY_ONLY_REFUSAL_MESSAGE);
      }
      return {
        title: `Guest File Preview: ${params.attachment.name}`,
        mode: params.mode,
        summary: 'File queued locally in Guest Mode preview. Sign in to run full Gemini 4 multimodal extraction & diagram solving.',
        insights: [
          `Detected MIME type: ${params.attachment.mimeType}`,
          `Selected analysis mode: ${params.mode.toUpperCase()}`,
          'Sign in to extract equations, tables, and live chart series.',
        ],
        extractedContent: `Filename: ${params.attachment.name}\nInstructions: ${params.prompt || 'General analysis'}`,
        chartSeries:
          params.mode === 'data'
            ? [
                { label: 'Sample A', value: 42 },
                { label: 'Sample B', value: 78 },
                { label: 'Sample C', value: 64 },
                { label: 'Sample D', value: 91 },
              ]
            : undefined,
        modelUsed: 'guest-preview',
        latencyMs: 22,
      };
    }

    const data = await apiJson<{ result: AmiVisionResult }>('/api/ami/vision-file', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    return data.result;
  }

  static async runSimulation(params: {
    scenario: string;
    domain: AmiScenarioDomain;
    horizon: string;
    variables: AmiSimulationVariable[];
    context?: string;
  }): Promise<AmiSimulationResult> {
    if (!AuthClient.hasSession()) {
      const verdict = evaluateStudyRelevance([params.scenario, params.context]);
      if (!verdict.allowed) {
        throw new Error(verdict.message || STUDY_ONLY_REFUSAL_MESSAGE);
      }
      return {
        title: `Guest Simulation: ${params.scenario.slice(0, 60)}`,
        domain: params.domain,
        horizon: params.horizon,
        executiveSummary: 'Guest Mode scenario projection demonstrating 3-branch forecasting. Sign in to run tailored modeling with your Memory Vault.',
        scenarios: [
          {
            name: 'Optimistic Execution',
            probabilityPct: 35,
            outcomeSummary: 'High consistency compounds gains across your chosen horizon.',
            trajectoryPoints: [30, 58, 82, 95],
          },
          {
            name: 'Realistic Base Case',
            probabilityPct: 50,
            outcomeSummary: 'Steady progress with periodic bottlenecks resolved on review cycles.',
            trajectoryPoints: [25, 46, 67, 81],
          },
          {
            name: 'Stress / Downside',
            probabilityPct: 15,
            outcomeSummary: 'Schedule overload or skipped revision slows velocity mid-horizon.',
            trajectoryPoints: [20, 32, 41, 52],
          },
        ],
        risks: ['Scope creep during peak weeks', 'Skipping spaced recall checkpoints'],
        recommendedActions: ['Protect two 45-minute deep work blocks weekly', 'Run bi-weekly practice benchmarks'],
        modelUsed: 'guest-preview',
        latencyMs: 19,
      };
    }

    const data = await apiJson<{ result: AmiSimulationResult }>('/api/ami/simulate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    return data.result;
  }

  static async generateWorkflow(goal: string): Promise<AmiWorkflowPlan> {
    if (!AuthClient.hasSession()) {
      const verdict = evaluateStudyRelevance(goal);
      if (!verdict.allowed) {
        throw new Error(verdict.message || STUDY_ONLY_REFUSAL_MESSAGE);
      }
      const now = new Date().toISOString();
      const wf: AmiWorkflowPlan = {
        id: `guest-wf-${Date.now()}`,
        userId: 'guest',
        goal,
        title: `Guest Workflow: ${goal.slice(0, 56)}`,
        modelUsed: 'guest-preview',
        createdAt: now,
        updatedAt: now,
        steps: [
          {
            id: 'step-1',
            title: 'Background Research Check',
            actionType: 'research',
            instruction: `Gather foundational references for "${goal.slice(0, 80)}".`,
            requiresConfirm: false,
            status: 'pending',
            payload: { query: goal },
          },
          {
            id: 'step-2',
            title: 'Save Goal to Memory Vault',
            actionType: 'note',
            instruction: 'Store this objective so AMI keeps context across tabs.',
            requiresConfirm: true,
            status: 'pending',
            payload: { noteTitle: 'Active Objective', noteContent: goal },
          },
          {
            id: 'step-3',
            title: 'Launch 25-Minute Focus Block',
            actionType: 'focus_timer',
            instruction: 'Enter Learn.co Zen Focus Timer to execute Step 1 distraction-free.',
            requiresConfirm: true,
            status: 'pending',
            payload: { minutes: 25, tabId: 'focus' },
          },
        ],
      };
      const existing = readGuestStore<AmiWorkflowPlan[]>(GUEST_AMI_WF_KEY, []);
      writeGuestStore(GUEST_AMI_WF_KEY, [wf, ...existing].slice(0, 6));
      return wf;
    }

    const data = await apiJson<{ workflow: AmiWorkflowPlan }>('/api/ami/workflow/plan', {
      method: 'POST',
      body: JSON.stringify({ goal }),
    });
    return data.workflow;
  }

  static async listWorkflows(): Promise<AmiWorkflowPlan[]> {
    if (!AuthClient.hasSession()) {
      return readGuestStore<AmiWorkflowPlan[]>(GUEST_AMI_WF_KEY, []);
    }
    const data = await apiJson<{ workflows: AmiWorkflowPlan[] }>('/api/ami/workflows');
    return data.workflows || [];
  }

  static async updateWorkflowSteps(id: string, steps: AmiWorkflowStep[]): Promise<AmiWorkflowPlan | null> {
    if (!AuthClient.hasSession()) {
      const existing = readGuestStore<AmiWorkflowPlan[]>(GUEST_AMI_WF_KEY, []);
      const next = existing.map((w) => (w.id === id ? { ...w, steps, updatedAt: new Date().toISOString() } : w));
      writeGuestStore(GUEST_AMI_WF_KEY, next);
      return next.find((w) => w.id === id) || null;
    }
    const data = await apiJson<{ workflow: AmiWorkflowPlan }>(`/api/ami/workflows/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ steps }),
    });
    return data.workflow;
  }

  static async deleteWorkflow(id: string): Promise<void> {
    if (!AuthClient.hasSession()) {
      const existing = readGuestStore<AmiWorkflowPlan[]>(GUEST_AMI_WF_KEY, []);
      writeGuestStore(
        GUEST_AMI_WF_KEY,
        existing.filter((w) => w.id !== id)
      );
      return;
    }
    await apiJson(`/api/ami/workflows/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  static async generateBrief(mode: AmiBriefMode, topic?: string): Promise<AmiBriefResult> {
    if (!AuthClient.hasSession()) {
      const verdict = evaluateStudyRelevance(topic);
      if (!verdict.allowed) {
        throw new Error(verdict.message || STUDY_ONLY_REFUSAL_MESSAGE);
      }
      return {
        mode,
        title: mode === 'meeting_prep' ? 'Guest Study & Session Prep Brief' : 'Guest Daily Focus Brief',
        summary: 'Preview brief based on temporary session state. Sign in to personalize daily briefs using your real Memory Vault and Mistake Notebook.',
        priorities: [
          'Complete 1 focused STEM practice drill (5–10 problems)',
          'Review unresolved concepts before scheduling new material',
          'Capture one clear learning preference inside Memory Vault',
        ],
        watchouts: ['Guest session notes clear when this tab closes.'],
        modelUsed: 'guest-preview',
        generatedAt: new Date().toISOString(),
      };
    }

    const data = await apiJson<{ brief: AmiBriefResult }>('/api/ami/brief', {
      method: 'POST',
      body: JSON.stringify({ mode, topic }),
    });
    return data.brief;
  }

  static async listMemories(): Promise<AmiMemoryItem[]> {
    if (!AuthClient.hasSession()) {
      return readGuestStore<AmiMemoryItem[]>(GUEST_AMI_MEM_KEY, []);
    }
    const data = await apiJson<{ memories: AmiMemoryItem[] }>('/api/ami/memory');
    return data.memories || [];
  }

  static async saveMemory(input: {
    id?: string;
    title: string;
    content: string;
    category: AmiMemoryCategory;
    importance: AmiMemoryImportance;
  }): Promise<AmiMemoryItem> {
    if (!AuthClient.hasSession()) {
      const now = new Date().toISOString();
      const existing = readGuestStore<AmiMemoryItem[]>(GUEST_AMI_MEM_KEY, []);
      const updatedItem: AmiMemoryItem = {
        id: input.id || `guest-mem-${Date.now()}`,
        userId: 'guest',
        title: input.title,
        content: input.content,
        category: input.category,
        importance: input.importance,
        createdAt: now,
        updatedAt: now,
      };
      const next = input.id
        ? existing.map((m) => (m.id === input.id ? updatedItem : m))
        : [updatedItem, ...existing];
      writeGuestStore(GUEST_AMI_MEM_KEY, next);
      return updatedItem;
    }

    const url = input.id ? `/api/ami/memory/${encodeURIComponent(input.id)}` : '/api/ami/memory';
    const method = input.id ? 'PUT' : 'POST';
    const data = await apiJson<{ memory: AmiMemoryItem }>(url, {
      method,
      body: JSON.stringify(input),
    });
    return data.memory;
  }

  static async deleteMemory(id: string): Promise<void> {
    if (!AuthClient.hasSession()) {
      const existing = readGuestStore<AmiMemoryItem[]>(GUEST_AMI_MEM_KEY, []);
      writeGuestStore(
        GUEST_AMI_MEM_KEY,
        existing.filter((m) => m.id !== id)
      );
      return;
    }
    await apiJson(`/api/ami/memory/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  static async summarizeMemories(): Promise<{ summary: string; count: number; modelUsed: string }> {
    if (!AuthClient.hasSession()) {
      const list = readGuestStore<AmiMemoryItem[]>(GUEST_AMI_MEM_KEY, []);
      return {
        summary:
          list.length === 0
            ? 'No temporary Guest memories saved yet. Add a sample preference or goal above.'
            : `Guest Summary (${list.length} item${list.length === 1 ? '' : 's'}): ${list.map((m) => m.title).join(' · ')}. Sign in to generate AI synthesis.`,
        count: list.length,
        modelUsed: 'guest-preview',
      };
    }
    return apiJson<{ summary: string; count: number; modelUsed: string }>('/api/ami/memory/summarize', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }

  static async transcribeAudio(params: {
    audioBase64: string;
    mimeType: string;
    promptHint?: string;
  }): Promise<AmiTranscribeResponse> {
    if (!AuthClient.hasSession()) {
      throw new Error('Server audio transcription requires a signed-in account.');
    }
    return apiJson<AmiTranscribeResponse>('/api/ami/transcribe', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }
}
