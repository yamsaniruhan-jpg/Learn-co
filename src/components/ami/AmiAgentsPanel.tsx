import React, { useState, useRef, useEffect } from 'react';
import {
  Bot,
  Send,
  Paperclip,
  X,
  ExternalLink,
  BookmarkPlus,
  Cpu,
  Clock,
  Globe,
  Link2,
  Loader2,
  Copy,
  Check,
  Download,
  RotateCcw,
  Trash2,
  Sparkles,
  FilePlus2,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AiToolsClient } from '../../services/aiToolsClient';
import { AuthClient } from '../../services/authClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import { FormattedMathText } from '../common/FormattedMathText';
import type {
  AmiAgentMode,
  AmiAttachment,
  AmiChatMessage,
  AmiModelMode,
} from '../../types/ami';

interface AmiAgentsPanelProps {
  launchDraft?: {
    prompt: string;
    agentMode?: AmiAgentMode;
    nonce: number;
  } | null;
  onMemorySaved?: () => void;
  onNavigateToTab?: (tabId: string, context?: any) => void;
}

const SPECIALIZED_AGENTS: Array<{ id: AmiAgentMode; label: string; desc: string; starter: string }> = [
  {
    id: 'auto',
    label: 'Auto Orchestrator',
    desc: 'Smart routing',
    starter: 'Synthesize a study plan for multivariable calculus and prove Green’s theorem step by step.',
  },
  {
    id: 'research',
    label: 'Research',
    desc: 'Cited web briefs',
    starter: 'Summarize peer-reviewed benchmarks on spaced repetition intervals vs blocked practice.',
  },
  {
    id: 'coding',
    label: 'Coding',
    desc: 'Code & algorithms',
    starter: 'Implement Dijkstra’s shortest path in TypeScript with binary heap and analyze time complexity.',
  },
  {
    id: 'education',
    label: 'Education',
    desc: 'STEM tutoring',
    starter: 'Explain intuition behind eigenvalues and eigenvectors using geometric transformations.',
  },
  {
    id: 'productivity',
    label: 'Productivity',
    desc: 'Focus & habits',
    starter: 'Design a 3-block deep work routine for exam week without cognitive burnout.',
  },
  {
    id: 'assistant',
    label: 'Study Assistant',
    desc: 'Study notes & recall',
    starter: 'Turn my active Memory Vault goals into 5 rapid active-recall check questions.',
  },
  {
    id: 'document',
    label: 'Document',
    desc: 'PDF & doc parsing',
    starter: 'Extract core definitions, theorems, and edge-case assumptions from the attached notes.',
  },
  {
    id: 'vision',
    label: 'Vision',
    desc: 'Images & diagrams',
    starter: 'Inspect the attached diagram/equation photo and verify each derivation step.',
  },
  {
    id: 'data',
    label: 'Data',
    desc: 'Metrics & CSV',
    starter: 'Analyze variance, outliers, and correlation trends in this study dataset.',
  },
  {
    id: 'planning',
    label: 'Planning',
    desc: 'Milestones',
    starter: 'Break a 4-week AP Physics C mechanics + E&M revision into weekly milestones.',
  },
  {
    id: 'live',
    label: 'Concise Voice',
    desc: 'Short spoken style',
    starter: 'Give me a crisp 45-second oral explanation of the Second Law of Thermodynamics.',
  },
];

const WELCOME_MESSAGE: AmiChatMessage = {
  id: 'ami-welcome',
  role: 'assistant',
  content:
    'Select any specialist persona on the left or stay on **Auto Orchestrator**. Attach files, paste screenshots directly, use starter prompts, or add focus URLs for grounded responses backed by your Memory Vault.',
  timestamp: new Date().toLocaleTimeString(),
};

function fileToBase64(file: File): Promise<AmiAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const comma = res.indexOf(',');
      resolve({
        name: file.name,
        mimeType: file.type || 'text/plain',
        data: comma >= 0 ? res.slice(comma + 1) : res,
      });
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export const AmiAgentsPanel: React.FC<AmiAgentsPanelProps> = ({
  launchDraft,
  onMemorySaved,
  onNavigateToTab,
}) => {
  const [agentMode, setAgentMode] = useState<AmiAgentMode>('auto');
  const [modelMode, setModelMode] = useState<AmiModelMode>('auto');
  const [focusUrlInput, setFocusUrlInput] = useState('');
  const [attachment, setAttachment] = useState<AmiAttachment | null>(null);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [messages, setMessages] = useState<AmiChatMessage[]>([WELCOME_MESSAGE]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!launchDraft) return;
    if (launchDraft.agentMode) setAgentMode(launchDraft.agentMode);
    if (launchDraft.prompt) setInput(launchDraft.prompt);
  }, [launchDraft]);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const activeAgentSpec = SPECIALIZED_AGENTS.find((a) => a.id === agentMode) || SPECIALIZED_AGENTS[0];

  const handleFileChange = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const encoded = await fileToBase64(file);
      setAttachment(encoded);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to attach file.');
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'));
    if (item) {
      const file = item.getAsFile();
      if (file) {
        await handleFileChange(file);
      }
    }
  };

  const executePrompt = async (promptText: string, attachedFile: AmiAttachment | null) => {
    if ((!promptText && !attachedFile) || isSending) return;

    setErrorMsg(null);
    setSavedNotice(null);
    setLastFailedPrompt(null);
    const userMsg: AmiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: promptText || `Analyze attached file: ${attachedFile?.name}`,
      attachmentName: attachedFile?.name,
      timestamp: new Date().toLocaleTimeString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setAttachment(null);
    setIsSending(true);

    try {
      const focusUrls = focusUrlInput
        .split(/[\s,\n]+/)
        .map((u) => u.trim())
        .filter((u) => /^https?:\/\//i.test(u));

      const res = await AmiClient.chat({
        prompt: userMsg.content,
        agentMode,
        modelMode,
        history: nextHistory
          .filter((m) => m.id !== 'ami-welcome')
          .slice(-8)
          .map((m) => ({ role: m.role, content: m.content })),
        focusUrls,
        attachment: attachedFile,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          citations: res.citations,
          trace: res.trace,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reach AMI agent.');
      setLastFailedPrompt(userMsg.content);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executePrompt(input.trim(), attachment);
  };

  const handlePinToMemory = async (msg: AmiChatMessage) => {
    try {
      await AmiClient.saveMemory({
        title: `Pinned from ${msg.trace?.agentLabel || 'AMI Chat'}`,
        content: msg.content.slice(0, 800),
        category: 'learning',
        importance: 'medium',
      });
      setSavedNotice('Pinned insight to Memory Vault.');
      onMemorySaved?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to pin insight.');
    }
  };

  const handleSaveToNotes = async (msg: AmiChatMessage) => {
    if (!AuthClient.hasSession()) {
      setErrorMsg('Sign in to save AMI agent syntheses to your Saved Notes library.');
      return;
    }
    try {
      await AiToolsClient.saveNote({
        title: `${msg.trace?.agentLabel || 'AMI Agent'} Study Synthesis`,
        subjectId: 'math',
        difficulty: 'intermediate',
        summary: msg.content.slice(0, 180),
        markdownNotes: msg.content,
        keyTerms: [],
        sourceType: 'ai_notes_maker',
      });
      setSavedNotice('Saved response to your Personal Saved Notes.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save response to notes.');
    }
  };

  const handleCopyMessage = async (msg: AmiChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === msg.id ? null : curr)), 1600);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleExportMarkdown = () => {
    const md = messages
      .filter((m) => m.id !== 'ami-welcome')
      .map(
        (m) =>
          `### ${m.role === 'user' ? 'Scholar' : m.trace?.agentLabel || 'AMI'} (${m.timestamp})\n\n${m.content}`
      )
      .join('\n\n---\n\n');
    if (!md.trim()) return;
    const blob = new Blob([`# AMI Specialist Session Export\n\n${md}\n`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ami-session-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleResetChat = () => {
    setMessages([
      {
        ...WELCOME_MESSAGE,
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
    setErrorMsg(null);
    setSavedNotice(null);
    setLastFailedPrompt(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Agent Selector */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl p-4 bg-surface border border-line space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-ink flex items-center gap-2">
              <Bot className="w-4 h-4 text-brand-text" />
              11 Specialized Agents
            </h3>
            <div role="group" aria-label="AMI model tier" className="flex rounded-lg border border-line overflow-hidden">
              {(['auto', 'fast', 'deep'] as AmiModelMode[]).map((mm) => (
                <button
                  key={mm}
                  type="button"
                  aria-pressed={modelMode === mm}
                  onClick={() => setModelMode(mm)}
                  className={`px-2.5 py-1 text-caption font-black uppercase cursor-pointer ${
                    modelMode === mm
                      ? 'bg-action text-white'
                      : 'bg-canvas dark:bg-subtle text-ink-soft'
                  }`}
                >
                  {mm}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {SPECIALIZED_AGENTS.map((ag) => {
              const active = agentMode === ag.id;
              return (
                <button
                  key={ag.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAgentMode(ag.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-action border-action text-white'
                      : 'bg-subtle border-line hover:border-brand text-ink'
                  }`}
                >
                  <div className="text-xs font-black truncate">{ag.label}</div>
                  <div
                    className={`text-caption font-semibold truncate ${
                      active ? 'text-white/90' : 'text-ink-soft'
                    }`}
                  >
                    {ag.desc}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Contextual Starter Prompt */}
          <div className="p-3 rounded-lg bg-subtle border border-line space-y-1.5">
            <div className="text-caption font-black uppercase text-brand-text flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> {activeAgentSpec.label} Starter
            </div>
            <p className="text-caption text-ink-soft leading-snug">{activeAgentSpec.starter}</p>
            <button
              type="button"
              onClick={() => setInput(activeAgentSpec.starter)}
              className="text-caption font-black text-brand-text hover:underline cursor-pointer"
            >
              Use Starter Prompt →
            </button>
          </div>

          <div className="space-y-1.5 pt-1">
            <label
              htmlFor="ami-agent-focus-urls"
              className="text-caption font-black uppercase tracking-wider text-ink-soft flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5" /> Focus URLs (Optional)
            </label>
            <input
              id="ami-agent-focus-urls"
              type="text"
              value={focusUrlInput}
              onChange={(e) => setFocusUrlInput(e.target.value)}
              placeholder="https://docs.example.com, https://..."
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
            />
          </div>
        </div>
      </div>

      {/* Right Chat Stream */}
      <div className="lg:col-span-8 rounded-xl p-5 bg-surface border border-line flex flex-col min-h-[480px]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-line">
          <div>
            <h4 className="text-sm font-black text-ink">
              {activeAgentSpec.label} Conversation
            </h4>
            <p className="text-caption text-ink-soft">
              Model routing: <strong className="uppercase">{modelMode}</strong> · Memory Vault grounded
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={messages.length <= 1}
              onClick={handleExportMarkdown}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer disabled:opacity-40"
              title="Export conversation as Markdown"
            >
              <Download className="w-3.5 h-3.5" /> Export .md
            </button>
            <button
              type="button"
              disabled={messages.length <= 1}
              onClick={handleResetChat}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-line text-caption font-black text-ink-soft hover:text-danger flex items-center gap-1 cursor-pointer disabled:opacity-40"
              title="Clear conversation"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-3 p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5] flex flex-wrap items-center justify-between gap-2"
          >
            <span>{errorMsg}</span>
            {lastFailedPrompt && !isSending && (
              <button
                type="button"
                onClick={() => void executePrompt(lastFailedPrompt, null)}
                className="px-2.5 py-1 rounded bg-surface border border-line text-ink text-caption font-black flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Retry
              </button>
            )}
          </div>
        )}
        {savedNotice && (
          <div className="mb-3 p-2.5 rounded-lg bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] text-xs font-bold text-[#0E5E40] dark:text-[#6EE7B7] flex items-center justify-between">
            <span>{savedNotice}</span>
            {onNavigateToTab && savedNotice.includes('Saved Notes') && (
              <button
                type="button"
                onClick={() => onNavigateToTab('saved', { section: 'notes' })}
                className="underline font-black cursor-pointer"
              >
                Open Saved Notes
              </button>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-3 max-h-[420px] pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`p-3.5 rounded-xl border ${
                m.role === 'user'
                  ? 'bg-tint dark:bg-[#1A1A22] border-brand ml-6 sm:ml-10'
                  : 'bg-canvas dark:bg-subtle border-line mr-2 sm:mr-6'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-caption font-black uppercase text-ink">
                  {m.role === 'user' ? 'You' : m.trace?.agentLabel || 'AMI Orchestrator'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {m.attachmentName && (
                    <span className="px-2 py-0.5 rounded bg-surface border border-line text-caption font-bold text-ink-soft">
                      {m.attachmentName}
                    </span>
                  )}
                  {m.id !== 'ami-welcome' && (
                    <button
                      type="button"
                      onClick={() => void handleCopyMessage(m)}
                      className="px-2 py-0.5 rounded bg-surface border border-line text-caption font-black text-ink hover:border-brand flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === m.id ? <Check className="w-3 h-3 text-positive" /> : <Copy className="w-3 h-3" />}
                      {copiedId === m.id ? 'Copied' : 'Copy'}
                    </button>
                  )}
                  {m.role === 'assistant' && m.id !== 'ami-welcome' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handlePinToMemory(m)}
                        className="px-2 py-0.5 rounded bg-surface border border-line text-caption font-black text-ink hover:border-brand flex items-center gap-1 cursor-pointer"
                      >
                        <BookmarkPlus className="w-3 h-3 text-brand-text" /> Pin Vault
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveToNotes(m)}
                        className="px-2 py-0.5 rounded bg-surface border border-line text-caption font-black text-ink hover:border-brand flex items-center gap-1 cursor-pointer"
                      >
                        <FilePlus2 className="w-3 h-3 text-brand-text" /> Save Note
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="text-xs leading-relaxed text-ink space-y-2">
                <FormattedMathText text={m.content} />
              </div>

              {m.trace && (
                <div className="mt-3 pt-2 border-t border-line flex flex-wrap items-center gap-2 text-caption font-bold text-ink-soft tabular-nums">
                  <span className="flex items-center gap-1">
                    <Cpu className="w-3 h-3" /> {m.trace.modelUsed}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {m.trace.latencyMs}ms
                  </span>
                  <span>Vault memories: {m.trace.memoriesUsedCount}</span>
                  {m.trace.usedSearchGrounding && (
                    <span className="px-1.5 py-0.5 rounded bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7] flex items-center gap-1">
                      <Globe className="w-2.5 h-2.5" /> Web Search
                    </span>
                  )}
                </div>
              )}

              {m.citations && m.citations.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {m.citations.map((cit, i) => (
                    <a
                      key={`${cit.url}-${i}`}
                      href={cit.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 rounded-md bg-surface border border-line text-caption font-bold text-brand-text flex items-center gap-1 hover:underline"
                    >
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      <span className="max-w-[180px] truncate">{cit.title}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div ref={streamEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="mt-3 pt-3 border-t border-line space-y-2">
          {attachment && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-tint dark:bg-[#1A1A22] border border-brand text-xs font-bold text-ink">
              <span>Attached: {attachment.name}</span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Remove attachment"
                className="cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.txt,.md,.csv,.json"
              className="hidden"
              onChange={(e) => void handleFileChange(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach image, PDF, CSV, JSON, or text"
              title="Attach image, PDF, CSV, JSON, or text"
              className="min-h-[44px] px-3 py-2.5 rounded-lg bg-canvas dark:bg-subtle border border-line text-ink hover:border-brand cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <AmiVoiceInputButton
              disabled={isSending}
              promptHint={`AMI ${agentMode} specialist agent prompt`}
              onError={(err) => setErrorMsg(err)}
              onTranscript={(spoken) =>
                setInput((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
            <input
              type="text"
              value={input}
              onPaste={handlePaste}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask ${activeAgentSpec.label}, or paste an image...`}
              className="flex-1 min-w-[180px] min-h-[44px] px-3 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
            />
            <button
              type="submit"
              disabled={isSending || (!input.trim() && !attachment)}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover border border-action text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
            >
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Run
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
