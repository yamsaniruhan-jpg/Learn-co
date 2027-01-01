import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Headphones,
  Layers,
  ListChecks,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Network,
  Search,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type {
  SourceChapter,
  SourcePassage,
  SpaceSummary,
  StudySet,
  TutorChatMessage,
} from '../../types/studyStudio';
import { MindMapCanvas } from './MindMapCanvas';

interface YouLearnWorkspacePanelProps {
  studySet?: StudySet | null;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
  onLaunchTab?: (tab: 'flashcards' | 'quiz' | 'exam' | 'podcast') => void;
}

type CompanionTab = 'chat' | 'chapters' | 'summary' | 'mindmap';
type TutorMode = 'standard' | 'eli5' | 'socratic' | 'exam';

function extractYouTubeEmbedId(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return /^[\w-]{6,20}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[\w-]{6,20}$/.test(v)) return v;
      const m = parsed.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{6,20})/);
      if (m) return m[1];
    }
  } catch {
    return null;
  }
  return null;
}

function splitIntoPassages(studySet?: StudySet | null, filterItemId?: string): SourcePassage[] {
  if (!studySet) return [];
  const items =
    filterItemId && filterItemId !== 'all'
      ? studySet.items.filter((i) => i.id === filterItemId)
      : studySet.items;

  const passages: SourcePassage[] = [];
  let counter = 1;
  for (const item of items) {
    const blocks = item.content
      .split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0C00-\u0C7F\u4E00-\u9FFF])/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    let buffer = '';
    for (const block of blocks) {
      if (buffer.length + block.length < 320) {
        buffer = buffer ? `${buffer} ${block}` : block;
      } else {
        if (buffer) {
          passages.push({ id: counter++, sourceTitle: item.title, text: buffer });
        }
        buffer = block.slice(0, 900);
      }
      if (counter > 36) break;
    }
    if (buffer && counter <= 36) {
      passages.push({ id: counter++, sourceTitle: item.title, text: buffer });
    }
    if (counter > 36) break;
  }
  return passages;
}

function summaryToMarkdown(summary: SpaceSummary): string {
  const lines = [`# ${summary.title}`, '', `> ${summary.tldr}`, '', '## Key Takeaways'];
  for (const k of summary.keyTakeaways) lines.push(`- ${k}`);
  lines.push('');
  for (const sec of summary.sections) {
    lines.push(`## ${sec.heading}`);
    for (const pt of sec.points) lines.push(`- ${pt}`);
    lines.push('');
  }
  if (summary.examTraps.length > 0) {
    lines.push('## Exam Traps');
    for (const trap of summary.examTraps) lines.push(`- ${trap}`);
  }
  return lines.join('\n');
}

export const YouLearnWorkspacePanel: React.FC<YouLearnWorkspacePanelProps> = ({
  studySet,
  isAuthenticated,
  onRequireAuth,
  onLaunchTab,
}) => {
  const { language, t } = useLanguage();
  const [selectedItemId, setSelectedItemId] = useState<string>('all');
  const [sourceSearch, setSourceSearch] = useState('');
  const [highlightedRef, setHighlightedRef] = useState<number | null>(null);
  const passageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const [companionTab, setCompanionTab] = useState<CompanionTab>('chat');
  const [tutorMode, setTutorMode] = useState<TutorMode>('standard');
  const [messages, setMessages] = useState<TutorChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const [chapters, setChapters] = useState<SourceChapter[]>([]);
  const [isLoadingChapters, setIsLoadingChapters] = useState(false);
  const [summary, setSummary] = useState<SpaceSummary | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeItem = useMemo(() => {
    if (!studySet) return null;
    if (selectedItemId === 'all') return studySet.items[0] || null;
    return studySet.items.find((i) => i.id === selectedItemId) || studySet.items[0] || null;
  }, [studySet, selectedItemId]);

  const youtubeEmbedId = useMemo(
    () => (activeItem?.sourceUrl ? extractYouTubeEmbedId(activeItem.sourceUrl) : null),
    [activeItem]
  );

  const passages = useMemo(
    () => splitIntoPassages(studySet, selectedItemId),
    [studySet, selectedItemId]
  );

  const visiblePassages = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    if (!q) return passages;
    return passages.filter(
      (p) => p.text.toLowerCase().includes(q) || p.sourceTitle.toLowerCase().includes(q)
    );
  }, [passages, sourceSearch]);

  const combinedText = useMemo(() => {
    if (!studySet) return '';
    const subset =
      selectedItemId !== 'all'
        ? studySet.items.filter((i) => i.id === selectedItemId)
        : studySet.items;
    return subset.map((i) => `## ${i.title}\n${i.content}`).join('\n\n');
  }, [studySet, selectedItemId]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const jumpToPassage = (refNumber: number) => {
    setSourceSearch('');
    setHighlightedRef(refNumber);
    requestAnimationFrame(() => {
      const el = passageRefs.current[refNumber];
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    setTimeout(() => {
      setHighlightedRef((curr) => (curr === refNumber ? null : curr));
    }, 3200);
  };

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/\[\d+\]/g, '').trim();
    const u = new SpeechSynthesisUtterance(cleaned);
    u.lang = language.speechLang;
    window.speechSynthesis.speak(u);
  };

  const handleAsk = async (questionOverride?: string) => {
    const q = (questionOverride ?? input).trim();
    if (!q) return;
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (passages.length === 0) {
      setError('Add notes, files, or a YouTube URL to your Space first.');
      return;
    }
    setError(null);
    setCompanionTab('chat');
    const userMsg: TutorChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: q,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!questionOverride) setInput('');
    setIsAsking(true);

    try {
      const res = await StudyStudioClient.askSourceTutor({
        question: q,
        passages,
        history: nextHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        mode: tutorMode,
        language: language.name,
      });
      const assistantMsg: TutorChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        citations: res.citations,
        followUps: res.followUps,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (voiceOutput) speakText(res.answer);
    } catch (err: any) {
      setError(err?.message || 'Could not reach the grounded source tutor.');
    } finally {
      setIsAsking(false);
    }
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice input is not supported in this browser.');
      return;
    }
    setError(null);
    const rec = new SpeechRec();
    rec.lang = language.speechLang;
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const spoken = String(event.results?.[0]?.[0]?.transcript || '').trim();
      if (spoken) {
        setInput(spoken);
        setVoiceOutput(true);
        void handleAsk(spoken);
      }
    };
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const handleGenerateChapters = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (passages.length === 0) {
      setError('Add source content first to generate chapters.');
      return;
    }
    setError(null);
    setIsLoadingChapters(true);
    try {
      const res = await StudyStudioClient.generateChapters({
        passages,
        language: language.name,
      });
      setChapters(res.chapters);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate chapters.');
    } finally {
      setIsLoadingChapters(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (combinedText.trim().length < 30) {
      setError('Add at least 30 characters of source notes to summarize.');
      return;
    }
    setError(null);
    setIsLoadingSummary(true);
    try {
      const res = await StudyStudioClient.generateSummary({
        title: studySet?.title,
        content: combinedText,
        language: language.name,
      });
      setSummary(res.summary);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate summary.');
    } finally {
      setIsLoadingSummary(false);
    }
  };

  const renderCitedAnswer = (text: string) => {
    const parts = text.split(/(\[\d+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(\d+)\]$/);
      if (!match) return <React.Fragment key={idx}>{part}</React.Fragment>;
      const refNum = Number(match[1]);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => jumpToPassage(refNum)}
          title={`Jump to passage ${refNum}`}
          className="inline-flex items-center justify-center px-1.5 mx-0.5 rounded bg-tint text-brand-text font-mono text-[11px] font-semibold hover:underline cursor-pointer"
        >
          {refNum}
        </button>
      );
    });
  };

  const handleDownloadSummary = () => {
    if (!summary) return;
    const blob = new Blob([summaryToMarkdown(summary)], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(summary.title || 'summary').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* LEFT PANE: Source Viewer (Video / Document / Searchable Transcript) */}
      <section className="xl:col-span-6 rounded-2xl bg-surface border border-line flex flex-col overflow-hidden min-h-[620px]">
        <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-subtle/40">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-brand-text shrink-0" />
            <span className="text-xs font-semibold text-ink truncate">
              {studySet?.title || 'Source Viewer'}
            </span>
            <span className="text-xs text-ink-muted tabular-nums">
              · {passages.length} passages
            </span>
          </div>

          {studySet && studySet.items.length > 1 && (
            <select
              aria-label="Filter source"
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-line bg-surface text-xs text-ink max-w-[200px]"
            >
              <option value="all">All sources ({studySet.items.length})</option>
              {studySet.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Optional embedded YouTube lecture preview */}
        {youtubeEmbedId && (
          <div className="aspect-video w-full bg-black border-b border-line">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${youtubeEmbedId}`}
              title={activeItem?.title || 'Lecture video'}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        )}

        {/* Source search */}
        <div className="px-4 py-2.5 border-b border-line">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={sourceSearch}
              onChange={(e) => setSourceSearch(e.target.value)}
              placeholder="Search inside your sources..."
              className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-line bg-subtle text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
        </div>

        {/* Numbered citation-ready passages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 max-h-[520px]">
          {visiblePassages.length === 0 ? (
            <p className="text-xs text-ink-muted text-center py-10">
              {passages.length === 0
                ? 'No sources yet. Open the Spaces tab to upload files, paste notes, or import a YouTube link.'
                : 'No passages match your search.'}
            </p>
          ) : (
            visiblePassages.map((p) => {
              const isHighlighted = highlightedRef === p.id;
              return (
                <div
                  key={p.id}
                  ref={(el) => {
                    passageRefs.current[p.id] = el;
                  }}
                  className={`rounded-xl p-3 border transition-colors ${
                    isHighlighted
                      ? 'bg-tint border-brand ring-2 ring-brand/25'
                      : 'bg-subtle/40 border-line/70 hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted mb-1 tabular-nums">
                    <span className="font-mono font-semibold text-brand-text">[{p.id}]</span>
                    <span className="truncate">{p.sourceTitle}</span>
                  </div>
                  <p className="text-xs text-ink leading-relaxed">{p.text}</p>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* RIGHT PANE: Tabbed AI Companion (Chat, Chapters, Summary, Mind Map) */}
      <section className="xl:col-span-6 rounded-2xl bg-surface border border-line flex flex-col overflow-hidden min-h-[620px]">
        {/* Companion Tab Bar */}
        <div className="px-3 py-2.5 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-subtle/40">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface border border-line overflow-x-auto">
            {(
              [
                { id: 'chat', label: 'Tutor Chat', icon: MessageSquare },
                { id: 'chapters', label: 'Chapters', icon: BookOpen },
                { id: 'summary', label: 'Summary', icon: ListChecks },
                { id: 'mindmap', label: 'Mind Map', icon: Network },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setCompanionTab(id)}
                className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  companionTab === id
                    ? 'bg-tint text-brand-text'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {companionTab === 'chat' && (
            <button
              type="button"
              onClick={() => {
                setVoiceOutput((v) => {
                  if (v && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  return !v;
                });
              }}
              aria-label={voiceOutput ? 'Mute spoken replies' : 'Enable voice replies'}
              title={voiceOutput ? 'Voice replies on' : 'Voice replies off'}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                voiceOutput
                  ? 'bg-tint border-brand/30 text-brand-text'
                  : 'bg-surface border-line text-ink-soft hover:text-ink'
              }`}
            >
              {voiceOutput ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Voice</span>
            </button>
          )}
        </div>

        {error && (
          <div className="mx-4 mt-3 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* TAB 1: Grounded Tutor Chat */}
        {companionTab === 'chat' && (
          <div className="flex-1 flex flex-col justify-between min-h-0">
            {/* Teaching style selector */}
            <div className="px-4 py-2 border-b border-line flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-ink-muted me-1">Mode:</span>
              {(
                [
                  { id: 'standard', label: 'Standard' },
                  { id: 'eli5', label: 'Simple' },
                  { id: 'socratic', label: 'Socratic' },
                  { id: 'exam', label: 'Exam prep' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTutorMode(m.id)}
                  className={`px-2 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                    tutorMode === m.id
                      ? 'bg-subtle text-ink border border-line-strong'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Message stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[420px]">
              {messages.length === 0 ? (
                <div className="space-y-4 py-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-ink">
                      Ask anything about this Space
                    </h3>
                    <p className="text-xs text-ink-soft leading-relaxed">
                      Every answer is grounded in your passages on the left with clickable citations. Speak hands-free with Voice Mode or tap a starter prompt below.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      'Summarize the most important concepts with citations.',
                      'Explain the hardest concept here in plain language.',
                      'What exam questions are most likely from this material?',
                      'Quiz me one question at a time on these notes.',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleAsk(prompt)}
                        className="p-3 rounded-xl border border-line bg-subtle/60 hover:bg-hover text-start text-xs text-ink transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-action text-white'
                          : 'bg-subtle border border-line text-ink'
                      }`}
                    >
                      {msg.role === 'assistant' ? renderCitedAnswer(msg.content) : msg.content}
                    </div>

                    {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {msg.citations.map((cit) => (
                          <button
                            key={cit.refNumber}
                            type="button"
                            onClick={() => jumpToPassage(cit.refNumber)}
                            className="text-[11px] text-ink-muted hover:text-brand-text cursor-pointer"
                          >
                            [{cit.refNumber}] {cit.sourceTitle}
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.role === 'assistant' && msg.followUps && msg.followUps.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {msg.followUps.map((f, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => void handleAsk(f)}
                            className="px-2.5 py-1 rounded-lg border border-line bg-surface hover:bg-hover text-[11px] text-ink-soft hover:text-ink cursor-pointer"
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
              {isAsking && (
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Searching passages and citing answer...
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk();
              }}
              className="p-3 border-t border-line flex items-center gap-2 bg-surface"
            >
              <button
                type="button"
                onClick={toggleVoiceInput}
                aria-label={isListening ? 'Stop voice input' : 'Speak question'}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isListening
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-subtle border-line text-ink hover:bg-hover'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask in ${language.nativeName}...`}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-line bg-subtle text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
              />
              <button
                type="submit"
                disabled={isAsking || !input.trim()}
                aria-label="Send message"
                className="w-10 h-10 rounded-xl bg-action hover:bg-action-hover disabled:opacity-50 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: Chapters */}
        {companionTab === 'chapters' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Auto Chapters</h3>
                <p className="text-xs text-ink-soft">
                  Jump straight to any section inside the source viewer on the left.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateChapters}
                disabled={isLoadingChapters}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isLoadingChapters ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                {chapters.length > 0 ? 'Refresh' : 'Generate Chapters'}
              </button>
            </div>

            {chapters.length === 0 ? (
              <div className="rounded-xl bg-subtle/60 border border-line p-8 text-center text-xs text-ink-soft">
                Click Generate Chapters to segment this Space into structured, jumpable chapters.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {chapters.map((ch) => (
                  <button
                    key={ch.index}
                    type="button"
                    onClick={() => jumpToPassage(ch.passageRef)}
                    className="w-full py-3.5 text-start hover:bg-subtle/50 px-2 rounded-lg transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">
                        {ch.index}. {ch.title}
                      </span>
                      <span className="font-mono text-brand-text tabular-nums shrink-0">
                        {ch.timestamp} · [{ch.passageRef}]
                      </span>
                    </div>
                    <p className="text-xs text-ink-soft leading-relaxed">{ch.summary}</p>
                    {ch.keyQuote && (
                      <p className="text-[11px] italic text-ink-muted">“{ch.keyQuote}”</p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Summary & Smart Notes */}
        {companionTab === 'summary' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Smart Summary &amp; Notes</h3>
                <p className="text-xs text-ink-soft">
                  Distill dense readings into concise exam-ready study notes.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {summary && (
                  <button
                    type="button"
                    onClick={handleDownloadSummary}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export MD
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleGenerateSummary}
                  disabled={isLoadingSummary}
                  className="min-h-[34px] px-3.5 py-1 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  {isLoadingSummary ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  {summary ? 'Refresh' : 'Summarize'}
                </button>
              </div>
            </div>

            {!summary ? (
              <div className="rounded-xl bg-subtle/60 border border-line p-8 text-center text-xs text-ink-soft">
                Generate a structured TL;DR, key takeaways, topic outline, and exam traps in {language.nativeName}.
              </div>
            ) : (
              <div className="space-y-5">
                <div className="rounded-xl bg-tint p-4 space-y-1">
                  <div className="text-[11px] font-semibold text-brand-text">TL;DR</div>
                  <p className="text-sm text-ink leading-relaxed">{summary.tldr}</p>
                </div>

                {summary.keyTakeaways.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-semibold text-ink">Key Takeaways</h4>
                    <ul className="list-disc ps-5 space-y-1 text-xs text-ink-soft leading-relaxed">
                      {summary.keyTakeaways.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {summary.sections.map((sec, idx) => (
                  <div key={idx} className="space-y-1.5 border-t border-line pt-3">
                    <h4 className="text-xs font-semibold text-ink">{sec.heading}</h4>
                    <ul className="list-disc ps-5 space-y-1 text-xs text-ink-soft leading-relaxed">
                      {sec.points.map((pt, pIdx) => (
                        <li key={pIdx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                ))}

                {summary.examTraps.length > 0 && (
                  <div className="space-y-1.5 border-t border-line pt-3">
                    <h4 className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                      Common Exam Traps
                    </h4>
                    <ul className="list-disc ps-5 space-y-1 text-xs text-ink-soft leading-relaxed">
                      {summary.examTraps.map((trap, idx) => (
                        <li key={idx}>{trap}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {onLaunchTab && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
                    <button
                      type="button"
                      onClick={() => onLaunchTab('flashcards')}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Flashcards
                    </button>
                    <button
                      type="button"
                      onClick={() => onLaunchTab('quiz')}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      Adaptive Quiz
                    </button>
                    <button
                      type="button"
                      onClick={() => onLaunchTab('podcast')}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      Audio Recap
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Embedded Mind Map */}
        {companionTab === 'mindmap' && (
          <div className="flex-1 overflow-y-auto p-4">
            <MindMapCanvas
              compact
              studySet={studySet}
              sourceText={combinedText}
              isAuthenticated={isAuthenticated}
              onRequireAuth={onRequireAuth}
              onAskAboutNode={(topicPrompt) => {
                setCompanionTab('chat');
                void handleAsk(topicPrompt);
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
};
