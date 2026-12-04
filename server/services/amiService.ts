import crypto from 'node:crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { Database } from '../db';
import type {
  AmiAgentMode,
  AmiAttachment,
  AmiBriefMode,
  AmiBriefResult,
  AmiChatMessage,
  AmiChatResponse,
  AmiCitation,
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
  AmiVisionAnalysisMode,
  AmiVisionResult,
  AmiWeatherData,
  AmiWorkflowPlan,
  AmiWorkflowStep,
} from '../../src/types/ami';

export const AMI_MODELS = {
  live: 'gemini-3.8-live',
  fast: 'gemini-3.1-flash-lite',
  reasoning: 'gemini-4-hydrogen',
  transcribe: 'gemini-3.5-transcribe',
} as const;

let cachedAi: GoogleGenAI | null = null;
let cachedKey: string | undefined;
let cachedLiveAi: GoogleGenAI | null = null;
let cachedLiveKey: string | undefined;

export function getAmiGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    cachedAi = null;
    cachedKey = undefined;
    return null;
  }
  if (!cachedAi || cachedKey !== apiKey) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }
  return cachedAi;
}

/**
 * Gemini Live API (BidiGenerateContent) requires v1beta; @google/genai >= 3.x defaults to v1,
 * whose BidiGenerateContent WebSocket path returns HTTP 404.
 */
export function getAmiLiveGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    cachedLiveAi = null;
    cachedLiveKey = undefined;
    return null;
  }
  if (!cachedLiveAi || cachedLiveKey !== apiKey) {
    cachedLiveAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedLiveKey = apiKey;
  }
  return cachedLiveAi;
}

export function getAmiCapabilities(): AmiModelCapabilities {
  return {
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    liveModel: AMI_MODELS.live,
    fastModel: AMI_MODELS.fast,
    reasoningModel: AMI_MODELS.reasoning,
    transcribeModel: AMI_MODELS.transcribe,
    weatherProvider: 'open-meteo',
    features: [
      'live-voice-vision',
      'voice-transcription',
      'multi-agent-orchestrator',
      'web-research-engine',
      'vision-file-intelligence',
      'personal-memory-vault',
      'autonomous-workflow-planner',
      'scenario-simulator',
      'daily-brief-weather',
    ],
  };
}

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\./,
  /^\[?::1\]?$/i,
  /^\[?fe80:/i,
  /^\[?fc00:/i,
  /^\[?fd/i,
  /\.local$/i,
  /\.internal$/i,
];

export function sanitizePublicUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (PRIVATE_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeFocusUrls(urls?: unknown, max = 8): string[] {
  if (!Array.isArray(urls)) return [];
  const clean: string[] = [];
  const seen = new Set<string>();
  for (const item of urls) {
    if (typeof item !== 'string') continue;
    const valid = sanitizePublicUrl(item);
    if (valid && !seen.has(valid)) {
      seen.add(valid);
      clean.push(valid);
      if (clean.length >= max) break;
    }
  }
  return clean;
}

const ALLOWED_ATTACHMENT_MIME_PREFIXES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain', 'text/markdown', 'text/csv', 'application/json'];
const MAX_ATTACHMENT_BYTES_B64 = 7_500_000;

export function sanitizeAmiAttachment(att?: AmiAttachment | null): AmiAttachment | undefined {
  if (!att || typeof att !== 'object') return undefined;
  const mime = String(att.mimeType || '').toLowerCase().split(';')[0].trim();
  if (!ALLOWED_ATTACHMENT_MIME_PREFIXES.includes(mime)) {
    throw new Error('Unsupported file type. Upload PNG, JPEG, WebP, PDF, TXT, MD, CSV, or JSON.');
  }
  if (typeof att.data !== 'string' || !att.data.trim()) {
    throw new Error('Attached file is empty.');
  }
  const cleanB64 = att.data.replace(/^data:[^;]+;base64,/, '').trim();
  if (cleanB64.length > MAX_ATTACHMENT_BYTES_B64) {
    throw new Error('Attached file exceeds the 5 MB limit.');
  }
  return {
    name: String(att.name || 'attachment').slice(0, 120),
    mimeType: mime,
    data: cleanB64,
  };
}

function attachmentToGeminiPart(att: AmiAttachment): any {
  if (att.mimeType.startsWith('text/') || att.mimeType === 'application/json') {
    const decoded = Buffer.from(att.data, 'base64').toString('utf8').slice(0, 32000);
    return { text: `\n[ATTACHED FILE: ${att.name} (${att.mimeType})]\n${decoded}\n[/ATTACHED FILE]\n` };
  }
  return {
    inlineData: {
      mimeType: att.mimeType,
      data: att.data,
    },
  };
}

function extractGroundingCitations(response: any): AmiCitation[] {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const citations: AmiCitation[] = [];
  const seen = new Set<string>();
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title || uri;
    if (typeof uri === 'string' && /^https?:\/\//i.test(uri) && !seen.has(uri)) {
      seen.add(uri);
      citations.push({
        title: String(title || uri).slice(0, 140),
        url: uri,
      });
    }
  }
  return citations.slice(0, 12);
}

function formatMemoriesForPrompt(memories: AmiMemoryItem[]): string {
  if (!memories.length) return '';
  const ordered = [...memories]
    .sort((a, b) => {
      const rank = { high: 3, medium: 2, low: 1 };
      return (rank[b.importance] || 1) - (rank[a.importance] || 1);
    })
    .slice(0, 12);
  const lines = ordered.map(
    (m) => `- [${m.category.toUpperCase()} | ${m.importance.toUpperCase()}] ${m.title}: ${m.content}`
  );
  return `\n[PERSONAL MEMORY VAULT — ACTIVE CONTEXT]:\n${lines.join('\n')}\n[/PERSONAL MEMORY VAULT]\n`;
}

export const AGENT_METADATA: Record<AmiAgentMode, { label: string; systemRole: string; preferSearch?: boolean }> = {
  auto: {
    label: 'Auto Orchestrator',
    systemRole: 'Adaptive chief-of-staff orchestrator that routes reasoning between STEM rigor, planning, synthesis, and practical execution.',
    preferSearch: true,
  },
  research: {
    label: 'Research Agent',
    systemRole: 'Evidence-first web and literature synthesis specialist. Always cite retrieved sources cleanly and distinguish established consensus from open questions.',
    preferSearch: true,
  },
  coding: {
    label: 'Coding Agent',
    systemRole: 'Principal software engineer specializing in clean, typed TypeScript/Python/algorithms, complexity proofs, debugging, and security.',
  },
  education: {
    label: 'Education Agent',
    systemRole: 'First-principles STEM tutor and Socratic coach using crisp derivations, analogies, and misconception checks.',
  },
  productivity: {
    label: 'Productivity Agent',
    systemRole: 'Deep-work, study cadence, and Pomodoro execution strategist turning vague intentions into crisp daily priorities.',
  },
  assistant: {
    label: 'Personal Assistant',
    systemRole: 'Proactive executive assistant summarizing commitments, answering everyday questions cleanly, and recalling Personal Memory Vault preferences.',
    preferSearch: true,
  },
  document: {
    label: 'Document Analysis',
    systemRole: 'Technical document and PDF analyst extracting key claims, tables, definitions, caveats, and actionable takeaways.',
  },
  vision: {
    label: 'Vision Intelligence',
    systemRole: 'Multimodal visual inspector parsing diagrams, equations, handwritten work, charts, UI screenshots, and lab setups with precision.',
  },
  data: {
    label: 'Data Analysis',
    systemRole: 'Quantitative data scientist interpreting CSV/JSON series, distributions, anomalies, and statistical hypotheses.',
  },
  planning: {
    label: 'Planning Agent',
    systemRole: 'Strategic roadmapping architect breaking complex academic or project goals into phased milestones and conflict-free tasks.',
  },
  live: {
    label: 'Live Voice Concierge',
    systemRole: 'Concise spoken-word AI partner keeping responses clear, structured, and natural for live dialogue.',
  },
};

function resolveAgentMode(requested: AmiAgentMode, prompt: string, attachment?: AmiAttachment): AmiAgentMode {
  if (requested !== 'auto') return requested;
  if (attachment) {
    if (attachment.mimeType.startsWith('image/')) return 'vision';
    if (attachment.mimeType === 'application/pdf') return 'document';
    if (attachment.mimeType.includes('csv') || attachment.mimeType.includes('json')) return 'data';
    return 'document';
  }
  const lower = prompt.toLowerCase();
  if (/\b(latest|news|recent|current|search|2025|2026|compare|source|citation|paper)\b/.test(lower)) return 'research';
  if (/\b(code|bug|typescript|python|react|sql|algorithm|function|api|compile|error)\b/.test(lower)) return 'coding';
  if (/\b(plan|schedule|roadmap|milestone|deadline|week|sprint)\b/.test(lower)) return 'planning';
  if (/\b(explain|derive|theorem|proof|solve|equation|homework|exam|teach)\b/.test(lower)) return 'education';
  if (/\b(focus|habit|routine|procrastinat|pomodoro|productive)\b/.test(lower)) return 'productivity';
  if (/\b(csv|dataset|chart|regression|variance|correlation|table)\b/.test(lower)) return 'data';
  return 'assistant';
}

function selectGeminiModel(modelMode: AmiModelMode = 'auto', needsSearch = false, hasMedia = false): {
  model: string;
  thinkingLevel?: ThinkingLevel;
} {
  if (modelMode === 'fast' && !needsSearch && !hasMedia) {
    return { model: AMI_MODELS.fast };
  }
  if (modelMode === 'deep') {
    return { model: AMI_MODELS.reasoning, thinkingLevel: ThinkingLevel.HIGH };
  }
  if (modelMode === 'fast') {
    return { model: AMI_MODELS.fast };
  }
  return { model: AMI_MODELS.reasoning, thinkingLevel: ThinkingLevel.MEDIUM };
}

export async function runAmiChat(params: {
  userId: string;
  prompt: string;
  agentMode?: AmiAgentMode;
  modelMode?: AmiModelMode;
  history?: Array<Pick<AmiChatMessage, 'role' | 'content'>>;
  focusUrls?: string[];
  attachment?: AmiAttachment | null;
}): Promise<AmiChatResponse> {
  const started = Date.now();
  const prompt = String(params.prompt || '').trim();
  const attachment = sanitizeAmiAttachment(params.attachment);
  if (!prompt && !attachment) {
    throw new Error('Please enter a message or attach a file.');
  }

  const effectiveAgent = resolveAgentMode(params.agentMode || 'auto', prompt, attachment);
  const agentInfo = AGENT_METADATA[effectiveAgent] || AGENT_METADATA.auto;
  const focusUrls = sanitizeFocusUrls(params.focusUrls, 6);
  const memories = Database.listAmiMemories(params.userId);
  const needsSearch = Boolean(agentInfo.preferSearch || focusUrls.length > 0);
  const { model, thinkingLevel } = selectGeminiModel(params.modelMode || 'auto', needsSearch, Boolean(attachment));

  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const tools: any[] = [];
  if (needsSearch) tools.push({ googleSearch: {} });
  if (focusUrls.length > 0) tools.push({ urlContext: {} });

  const historyLines = (params.history || [])
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'AMI'}: ${String(m.content || '').slice(0, 1200)}`)
    .join('\n');

  const parts: any[] = [];
  if (attachment) {
    parts.push(attachmentToGeminiPart(attachment));
  }

  let userContent = '';
  if (historyLines) userContent += `[RECENT CONVERSATION]:\n${historyLines}\n\n`;
  if (focusUrls.length > 0) userContent += `[FOCUS URLS]:\n${focusUrls.join('\n')}\n\n`;
  userContent += `[USER REQUEST]:\n${prompt || `Analyze attached file "${attachment?.name}" cleanly.`}`;
  parts.push({ text: userContent });

  const systemInstruction = `You are AMI (Advanced Multimodal Intelligence) inside Learn.co.
Active Specialist: ${agentInfo.label}.
Persona Mandate: ${agentInfo.systemRole}
${formatMemoriesForPrompt(memories)}
Guidelines:
- Give accurate, clear, well-structured answers using clean Markdown headings/bullets.
- Never fabricate citations, file contents, or tool outputs.
- Respect user constraints stored in the Personal Memory Vault.`;

  const config: any = {
    systemInstruction,
    ...(tools.length > 0 ? { tools } : {}),
  };
  if (model === AMI_MODELS.reasoning && thinkingLevel) {
    config.thinkingConfig = { thinkingLevel };
  }

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts }],
    config,
  });

  const reply = response.text?.trim() || 'I completed processing but did not receive text output. Please try phrasing your prompt with more detail.';
  const citations = extractGroundingCitations(response);

  return {
    reply,
    citations,
    trace: {
      agentUsed: effectiveAgent,
      agentLabel: agentInfo.label,
      modelUsed: model,
      latencyMs: Date.now() - started,
      memoriesUsedCount: memories.length,
      usedSearchGrounding: needsSearch,
      usedUrlContext: focusUrls.length > 0,
    },
  };
}

const RESEARCH_MODE_INSTRUCTIONS: Record<AmiResearchMode, string> = {
  quick: 'Deliver a crisp, high-signal executive brief with 3–5 bullet takeaways and key verified sources.',
  deep: 'Produce a comprehensive deep-dive report separated into: Consensus Findings, Quantitative Evidence, Open Debates / Uncertainties, and Actionable Recommendations.',
  technical: 'Focus on architecture, specifications, formulas, tradeoffs, benchmarks, and edge cases.',
  academic: 'Synthesize peer-reviewed frameworks, seminal mechanisms, empirical evidence, and open research questions.',
  comparative: 'Provide a structured multi-criteria comparison matrix comparing options across capability, cost, latency, reliability, and ideal fit.',
  news: 'Prioritize the most recent updates, announcements, dates, and primary reporting. Distinguish confirmed facts from speculation.',
};

export async function runAmiResearch(params: {
  userId: string;
  query: string;
  mode: AmiResearchMode;
  focusUrls?: string[];
  saveReport?: boolean;
}): Promise<AmiResearchReport> {
  const started = Date.now();
  const query = String(params.query || '').trim();
  if (!query) throw new Error('Research topic or question is required.');

  const mode: AmiResearchMode = RESEARCH_MODE_INSTRUCTIONS[params.mode] ? params.mode : 'deep';
  const focusUrls = sanitizeFocusUrls(params.focusUrls, 8);
  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const memories = Database.listAmiMemories(params.userId);
  const tools: any[] = [{ googleSearch: {} }];
  if (focusUrls.length > 0) tools.push({ urlContext: {} });

  const prompt = `Research Topic: ${query}
Synthesis Mode: ${mode.toUpperCase()} — ${RESEARCH_MODE_INSTRUCTIONS[mode]}
${focusUrls.length > 0 ? `Prioritize inspecting these user-supplied URLs:\n${focusUrls.join('\n')}\n` : ''}
${formatMemoriesForPrompt(memories)}
Format Requirements:
1. Begin with a crisp 1-line **Title:** line on its own line.
2. Follow with a 2-sentence **Executive Summary** paragraph.
3. Provide structured Markdown sections clearly separating **Verified Findings** from **Open Debates / Limitations**.
4. Do not invent URLs or numbers not found in retrieved context or verified training knowledge.`;

  const response = await ai.models.generateContent({
    model: AMI_MODELS.reasoning,
    contents: prompt,
    config: {
      tools,
      thinkingConfig: {
        thinkingLevel: mode === 'quick' ? ThinkingLevel.LOW : ThinkingLevel.HIGH,
      },
    },
  });

  const text = response.text?.trim() || 'No research synthesis generated.';
  const titleMatch = text.match(/^\*{0,2}Title:\*{0,2}\s*(.+)$/im);
  const title = titleMatch ? titleMatch[1].replace(/\*+/g, '').trim().slice(0, 120) : query.slice(0, 90);
  const summaryLines = text
    .replace(/^\*{0,2}Title:\*{0,2}.*$/im, '')
    .trim()
    .split(/\n\n+/)
    .find((p) => p.length > 30 && !p.startsWith('#'));
  const summary = (summaryLines || text.slice(0, 260)).replace(/\*+/g, '').trim().slice(0, 320);

  const now = new Date().toISOString();
  const report: AmiResearchReport = {
    id: `ami-res-${crypto.randomBytes(5).toString('hex')}`,
    userId: params.userId,
    query,
    mode,
    focusUrls,
    title,
    summary,
    reportMarkdown: text,
    citations: extractGroundingCitations(response),
    modelUsed: AMI_MODELS.reasoning,
    latencyMs: Date.now() - started,
    createdAt: now,
    updatedAt: now,
  };

  if (params.saveReport !== false) {
    Database.saveAmiResearch(report);
  }
  return report;
}

export async function runAmiVisionFile(params: {
  userId: string;
  mode: AmiVisionAnalysisMode;
  prompt?: string;
  attachment: AmiAttachment;
}): Promise<AmiVisionResult> {
  const started = Date.now();
  const att = sanitizeAmiAttachment(params.attachment);
  if (!att) throw new Error('A valid image, PDF, CSV, JSON, or text file is required.');

  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const modePromptMap: Record<AmiVisionAnalysisMode, string> = {
    general: 'Inspect the uploaded visual/file holistically, identify key subjects, layout, and practical takeaways.',
    document: 'Perform full document breakdown: structure, core claims, definitions, tables/numbers, and action items.',
    data: 'Extract quantitative metrics, tabular relationships, anomalies, and populate chartSeries with key numeric label/value pairs (max 12 bars).',
    stem: 'Solve or diagnose any STEM problem, equation, circuit, code snippet, or scientific diagram step-by-step.',
  };

  const userGoal = String(params.prompt || '').trim() || 'Analyze this input thoroughly.';
  const parts: any[] = [
    attachmentToGeminiPart(att),
    {
      text: `Analysis Mode: ${params.mode.toUpperCase()} (${modePromptMap[params.mode] || modePromptMap.general}).\nUser Instructions: ${userGoal}`,
    },
  ];

  const response = await ai.models.generateContent({
    model: AMI_MODELS.reasoning,
    contents: [{ role: 'user', parts }],
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          insights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          extractedContent: { type: Type.STRING },
          chartSeries: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                value: { type: Type.NUMBER },
              },
              required: ['label', 'value'],
            },
          },
        },
        required: ['title', 'summary', 'insights', 'extractedContent'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  return {
    title: String(parsed.title || att.name),
    mode: params.mode,
    summary: String(parsed.summary || 'Analysis completed.'),
    insights: Array.isArray(parsed.insights) ? parsed.insights.map(String).slice(0, 10) : [],
    extractedContent: String(parsed.extractedContent || ''),
    chartSeries: Array.isArray(parsed.chartSeries)
      ? parsed.chartSeries
          .filter((p: any) => p && typeof p.label === 'string' && Number.isFinite(Number(p.value)))
          .slice(0, 12)
          .map((p: any) => ({ label: String(p.label).slice(0, 28), value: Number(p.value) }))
      : undefined,
    modelUsed: AMI_MODELS.reasoning,
    latencyMs: Date.now() - started,
  };
}

export async function runAmiSimulation(params: {
  userId: string;
  scenario: string;
  domain: AmiScenarioDomain;
  horizon: string;
  variables?: AmiSimulationVariable[];
  context?: string;
}): Promise<AmiSimulationResult> {
  const started = Date.now();
  const scenario = String(params.scenario || '').trim();
  if (!scenario) throw new Error('Scenario description is required.');

  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const memories = Database.listAmiMemories(params.userId);
  const varsText = (params.variables || [])
    .filter((v) => v.name && v.value)
    .map((v) => `- ${v.name}: ${v.value}`)
    .join('\n');

  const prompt = `Model realistic future outcomes for this scenario:
Scenario: ${scenario}
Domain: ${params.domain}
Time Horizon: ${params.horizon || '3 months'}
${varsText ? `Key Variables:\n${varsText}\n` : ''}
${params.context ? `Additional Context: ${params.context}\n` : ''}
${formatMemoriesForPrompt(memories)}

Return 3 distinct outcome branches (Best Case, Realistic Base Case, Stress/Downside Case) whose probabilityPct values roughly sum to 100, with 4 numeric trajectoryPoints (0-100 scale representing readiness/progress over quarters of the horizon) for each branch.`;

  const response = await ai.models.generateContent({
    model: AMI_MODELS.reasoning,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          executiveSummary: { type: Type.STRING },
          scenarios: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                probabilityPct: { type: Type.NUMBER },
                outcomeSummary: { type: Type.STRING },
                trajectoryPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.NUMBER },
                },
              },
              required: ['name', 'probabilityPct', 'outcomeSummary', 'trajectoryPoints'],
            },
          },
          risks: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedActions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['title', 'executiveSummary', 'scenarios', 'risks', 'recommendedActions'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  return {
    title: String(parsed.title || scenario.slice(0, 80)),
    domain: params.domain,
    horizon: params.horizon || '3 months',
    executiveSummary: String(parsed.executiveSummary || ''),
    scenarios: Array.isArray(parsed.scenarios)
      ? parsed.scenarios.slice(0, 4).map((s: any) => ({
          name: String(s.name || 'Outcome'),
          probabilityPct: Math.max(0, Math.min(100, Math.round(Number(s.probabilityPct) || 33))),
          outcomeSummary: String(s.outcomeSummary || ''),
          trajectoryPoints: Array.isArray(s.trajectoryPoints)
            ? s.trajectoryPoints.slice(0, 6).map((n: any) => Math.max(0, Math.min(100, Math.round(Number(n) || 0))))
            : [25, 50, 75, 90],
        }))
      : [],
    risks: Array.isArray(parsed.risks) ? parsed.risks.map(String).slice(0, 6) : [],
    recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions.map(String).slice(0, 6) : [],
    modelUsed: AMI_MODELS.reasoning,
    latencyMs: Date.now() - started,
  };
}

export async function runAmiWorkflowPlan(params: {
  userId: string;
  goal: string;
}): Promise<AmiWorkflowPlan> {
  const goal = String(params.goal || '').trim();
  if (!goal) throw new Error('Workflow goal is required.');

  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const memories = Database.listAmiMemories(params.userId);
  const prompt = `Break this objective into an executable 4-to-6 step interactive workflow plan inside Learn.co + AMI:
Objective: ${goal}
${formatMemoriesForPrompt(memories)}

Valid actionType values:
- "research": run AMI Web Research for a specific query (provide payload.query)
- "note": save a key study note or preference to the Personal Memory Vault (provide payload.noteTitle & payload.noteContent)
- "task": create an actionable milestone / check-off task
- "focus_timer": jump to Learn.co Zen Focus Timer for deep work (provide payload.minutes)
- "simulate": run AMI Scenario Simulator (provide payload.scenario)
- "navigate": switch to a Learn.co tab (payload.tabId one of: "learn", "practice", "planner", "create", "simulations", "intelligence", "focus", "mentor")
- "open_website": suggest a verified external HTTPS resource URL (must set requiresConfirm=true and payload.url)

Mark destructive, external, or side-effecting steps with requiresConfirm=true.`;

  const response = await ai.models.generateContent({
    model: AMI_MODELS.reasoning,
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                actionType: { type: Type.STRING },
                instruction: { type: Type.STRING },
                requiresConfirm: { type: Type.BOOLEAN },
                query: { type: Type.STRING },
                tabId: { type: Type.STRING },
                url: { type: Type.STRING },
                noteTitle: { type: Type.STRING },
                noteContent: { type: Type.STRING },
                minutes: { type: Type.NUMBER },
                scenario: { type: Type.STRING },
              },
              required: ['title', 'actionType', 'instruction', 'requiresConfirm'],
            },
          },
        },
        required: ['title', 'steps'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  const validActions = new Set(['research', 'note', 'task', 'focus_timer', 'simulate', 'navigate', 'open_website']);
  const now = new Date().toISOString();

  const steps: AmiWorkflowStep[] = (Array.isArray(parsed.steps) ? parsed.steps : []).slice(0, 8).map((s: any, idx: number) => {
    const actionType = validActions.has(s.actionType) ? s.actionType : 'task';
    const safeUrl = s.url ? sanitizePublicUrl(s.url) : null;
    return {
      id: `step-${idx + 1}`,
      title: String(s.title || `Step ${idx + 1}`).slice(0, 120),
      actionType,
      instruction: String(s.instruction || '').slice(0, 500),
      requiresConfirm: Boolean(s.requiresConfirm || actionType === 'open_website' || actionType === 'note'),
      status: 'pending',
      payload: {
        ...(s.query ? { query: String(s.query).slice(0, 240) } : {}),
        ...(s.tabId ? { tabId: String(s.tabId).slice(0, 40) } : {}),
        ...(safeUrl ? { url: safeUrl } : {}),
        ...(s.noteTitle ? { noteTitle: String(s.noteTitle).slice(0, 120) } : {}),
        ...(s.noteContent ? { noteContent: String(s.noteContent).slice(0, 500) } : {}),
        ...(Number.isFinite(Number(s.minutes)) ? { minutes: Math.max(5, Math.min(120, Number(s.minutes))) } : {}),
        ...(s.scenario ? { scenario: String(s.scenario).slice(0, 240) } : {}),
      },
    };
  });

  const workflow: AmiWorkflowPlan = {
    id: `ami-wf-${crypto.randomBytes(5).toString('hex')}`,
    userId: params.userId,
    goal,
    title: String(parsed.title || goal.slice(0, 80)),
    steps,
    modelUsed: AMI_MODELS.reasoning,
    createdAt: now,
    updatedAt: now,
  };

  Database.saveAmiWorkflow(workflow);
  return workflow;
}

export async function runAmiBrief(params: {
  userId: string;
  mode: AmiBriefMode;
  topic?: string;
}): Promise<AmiBriefResult> {
  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const memories = Database.listAmiMemories(params.userId);
  const mistakes = Database.getMistakes(params.userId).filter((m) => !m.resolved).slice(0, 5);
  const gam = Database.getGamification(params.userId);

  const briefTypeLabel = params.mode === 'meeting_prep' ? 'Study Session / Meeting Prep Brief' : 'Daily Focus Plan Brief';
  const prompt = `Generate a ${briefTypeLabel}.
Topic / Focus: ${params.topic?.trim() || 'Today’s highest-leverage learning & productivity priorities'}
Current Streak: ${gam?.currentStreak ?? 0} days | XP: ${gam?.xp ?? 0}
Open Unresolved Mistakes: ${mistakes.map((m) => m.topicId).join(', ') || 'None'}
${formatMemoriesForPrompt(memories)}`;

  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          priorities: { type: Type.ARRAY, items: { type: Type.STRING } },
          watchouts: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['title', 'summary', 'priorities', 'watchouts'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  return {
    mode: params.mode,
    title: String(parsed.title || briefTypeLabel),
    summary: String(parsed.summary || ''),
    priorities: Array.isArray(parsed.priorities) ? parsed.priorities.map(String).slice(0, 5) : [],
    watchouts: Array.isArray(parsed.watchouts) ? parsed.watchouts.map(String).slice(0, 4) : [],
    modelUsed: AMI_MODELS.fast,
    generatedAt: new Date().toISOString(),
  };
}

export async function summarizeAmiMemories(userId: string): Promise<{ summary: string; count: number; modelUsed: string }> {
  const memories = Database.listAmiMemories(userId);
  if (memories.length === 0) {
    return {
      summary: 'Your Personal Memory Vault is empty. Add study goals, preferred explanations, or ongoing projects so AMI tailors every response.',
      count: 0,
      modelUsed: AMI_MODELS.fast,
    };
  }

  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const response = await ai.models.generateContent({
    model: AMI_MODELS.fast,
    contents: `Synthesize these Personal Memory Vault items into a concise 4-bullet learner profile brief:\n${formatMemoriesForPrompt(memories)}`,
  });

  return {
    summary: response.text?.trim() || 'Unable to summarize memories.',
    count: memories.length,
    modelUsed: AMI_MODELS.fast,
  };
}

export function createMemoryRecord(
  userId: string,
  input: {
    id?: string;
    title: string;
    content: string;
    category?: AmiMemoryCategory;
    importance?: AmiMemoryImportance;
  }
): AmiMemoryItem {
  const title = String(input.title || '').trim().slice(0, 120);
  const content = String(input.content || '').trim().slice(0, 1500);
  if (!title || !content) {
    throw new Error('Both memory title and content are required.');
  }

  const validCats: AmiMemoryCategory[] = ['preference', 'project', 'learning', 'instruction'];
  const validImp: AmiMemoryImportance[] = ['low', 'medium', 'high'];
  const category = validCats.includes(input.category as AmiMemoryCategory) ? (input.category as AmiMemoryCategory) : 'learning';
  const importance = validImp.includes(input.importance as AmiMemoryImportance) ? (input.importance as AmiMemoryImportance) : 'medium';

  const existing = input.id
    ? Database.listAmiMemories(userId).find((m) => m.id === input.id)
    : undefined;
  const now = new Date().toISOString();

  const item: AmiMemoryItem = {
    id: existing?.id || `ami-mem-${crypto.randomBytes(5).toString('hex')}`,
    userId,
    title,
    content,
    category,
    importance,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  return Database.saveAmiMemory(item);
}

const WMO_LABELS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Light snow',
  73: 'Moderate snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Heavy showers',
  95: 'Thunderstorm',
};

export async function fetchLiveWeather(params: {
  city?: string;
  lat?: number;
  lon?: number;
}): Promise<AmiWeatherData> {
  let latitude = typeof params.lat === 'number' && Number.isFinite(params.lat) ? params.lat : undefined;
  let longitude = typeof params.lon === 'number' && Number.isFinite(params.lon) ? params.lon : undefined;
  let locationName = params.city?.trim() || 'San Francisco';
  let country: string | undefined;

  if (latitude === undefined || longitude === undefined) {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(locationName)}&count=1&language=en&format=json`,
      { headers: { 'User-Agent': 'LearnCo-AMI/1.0' } }
    );
    if (!geoRes.ok) {
      throw new Error(`Weather location lookup failed (${geoRes.status}).`);
    }
    const geoJson: any = await geoRes.json();
    const hit = geoJson?.results?.[0];
    if (!hit) {
      throw new Error(`Location "${locationName}" not found.`);
    }
    latitude = Number(hit.latitude);
    longitude = Number(hit.longitude);
    locationName = String(hit.name || locationName);
    country = hit.country ? String(hit.country) : undefined;
  } else {
    locationName = params.city?.trim() || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;
  }

  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&timezone=auto`;
  const wxRes = await fetch(forecastUrl, { headers: { 'User-Agent': 'LearnCo-AMI/1.0' } });
  if (!wxRes.ok) {
    throw new Error(`Weather forecast unavailable (${wxRes.status}).`);
  }
  const wxJson: any = await wxRes.json();
  const cur = wxJson?.current || {};
  const code = Number(cur.weather_code ?? 0);

  return {
    locationName,
    country,
    latitude,
    longitude,
    temperatureC: Math.round(Number(cur.temperature_2m ?? 0) * 10) / 10,
    apparentTemperatureC: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m ?? 0) * 10) / 10,
    windSpeedKmh: Math.round(Number(cur.wind_speed_10m ?? 0) * 10) / 10,
    humidityPct: Number.isFinite(Number(cur.relative_humidity_2m)) ? Math.round(Number(cur.relative_humidity_2m)) : undefined,
    conditionLabel: WMO_LABELS[code] || 'Clear / Mild',
    conditionCode: code,
    isDay: cur.is_day !== 0,
    observedAt: String(cur.time || new Date().toISOString()),
  };
}

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/opus',
  'audio/aac',
  'audio/flac',
]);

export async function runAmiTranscribe(params: {
  audioBase64: string;
  mimeType: string;
  promptHint?: string;
}): Promise<{ transcript: string; modelUsed: string; latencyMs: number }> {
  const started = Date.now();
  const baseMime = String(params.mimeType || '')
    .toLowerCase()
    .split(';')[0]
    .trim();

  if (!ALLOWED_AUDIO_MIME_TYPES.has(baseMime)) {
    throw new Error('Unsupported audio format. Expected WebM, MP4, WAV, MP3, or OGG audio.');
  }

  const cleanB64 = String(params.audioBase64 || '')
    .replace(/^data:[^;]+;base64,/, '')
    .trim();
  if (!cleanB64) {
    throw new Error('Audio recording is empty.');
  }
  if (cleanB64.length > MAX_ATTACHMENT_BYTES_B64) {
    throw new Error('Audio clip exceeds the 5 MB transcription limit.');
  }

  const ai = getAmiGeminiClient();
  if (!ai) {
    throw new Error('Gemini API key is not configured on the server.');
  }

  const hint = String(params.promptHint || '').trim().slice(0, 200);
  const instruction = hint
    ? `Transcribe the user's spoken audio accurately into plain text. Return only the spoken words without commentary. Context hint: ${hint}`
    : "Transcribe the user's spoken audio accurately into plain text. Return only the spoken words without commentary.";

  const response = await ai.models.generateContent({
    model: AMI_MODELS.transcribe,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: baseMime,
            data: cleanB64,
          },
        },
        { text: instruction },
      ],
    },
  });

  const transcript = String(response.text || '').trim();
  return {
    transcript,
    modelUsed: AMI_MODELS.transcribe,
    latencyMs: Date.now() - started,
  };
}
