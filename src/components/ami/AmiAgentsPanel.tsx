import React, { useState, useRef } from 'react';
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
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import { FormattedMathText } from '../common/FormattedMathText';
import type {
  AmiAgentMode,
  AmiAttachment,
  AmiChatMessage,
  AmiModelMode,
} from '../../types/ami';

interface AmiAgentsPanelProps {
  onMemorySaved?: () => void;
}

const SPECIALIZED_AGENTS: Array<{ id: AmiAgentMode; label: string; desc: string }> = [
  { id: 'auto', label: 'Auto Orchestrator', desc: 'Smart routing' },
  { id: 'research', label: 'Research', desc: 'Cited web briefs' },
  { id: 'coding', label: 'Coding', desc: 'Code & algorithms' },
  { id: 'education', label: 'Education', desc: 'STEM tutoring' },
  { id: 'productivity', label: 'Productivity', desc: 'Focus & habits' },
  { id: 'assistant', label: 'Assistant', desc: 'General tasks' },
  { id: 'document', label: 'Document', desc: 'PDF & doc parsing' },
  { id: 'vision', label: 'Vision', desc: 'Images & diagrams' },
  { id: 'data', label: 'Data', desc: 'Metrics & CSV' },
  { id: 'planning', label: 'Planning', desc: 'Milestones' },
  { id: 'live', label: 'Concise Voice', desc: 'Short spoken style' },
];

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

export const AmiAgentsPanel: React.FC<AmiAgentsPanelProps> = ({ onMemorySaved }) => {
  const [agentMode, setAgentMode] = useState<AmiAgentMode>('auto');
  const [modelMode, setModelMode] = useState<AmiModelMode>('auto');
  const [focusUrlInput, setFocusUrlInput] = useState('');
  const [attachment, setAttachment] = useState<AmiAttachment | null>(null);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [messages, setMessages] = useState<AmiChatMessage[]>([
    {
      id: 'ami-welcome',
      role: 'assistant',
      content:
        'Select any specialist persona on the left or stay on **Auto Orchestrator**. Attach files, paste screenshots directly, or add focus URLs for grounded responses backed by your Memory Vault.',
      timestamp: new Date().toLocaleTimeString(),
    },
  ]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = input.trim();
    if ((!prompt && !attachment) || isSending) return;

    setErrorMsg(null);
    setSavedNotice(null);
    const userMsg: AmiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt || `Analyze attached file: ${attachment?.name}`,
      attachmentName: attachment?.name,
      timestamp: new Date().toLocaleTimeString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    const currentAttachment = attachment;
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
        history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        focusUrls,
        attachment: currentAttachment,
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
    } finally {
      setIsSending(false);
    }
  };

  const handlePinToMemory = async (msg: AmiChatMessage) => {
    try {
      await AmiClient.saveMemory({
        title: `Pinned from ${msg.trace?.agentLabel || 'AMI Chat'}`,
        content: msg.content.slice(0, 600),
        category: 'learning',
        importance: 'medium',
      });
      setSavedNotice('Pinned insight to Memory Vault.');
      onMemorySaved?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to pin insight.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Agent Selector */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl p-4 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
              11 Specialized Agents
            </h3>
            <div className="flex rounded-lg border-2 border-[#C8BFEB] dark:border-[#2C2C38] overflow-hidden">
              {(['auto', 'fast', 'deep'] as AmiModelMode[]).map((mm) => (
                <button
                  key={mm}
                  type="button"
                  onClick={() => setModelMode(mm)}
                  className={`px-2 py-1 text-[10px] font-black uppercase cursor-pointer ${
                    modelMode === mm
                      ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
                      : 'bg-[#F3F0FF] dark:bg-[#18181D] text-[#48436E] dark:text-[#B8B8C6]'
                  }`}
                >
                  {mm}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {SPECIALIZED_AGENTS.map((ag) => (
              <button
                key={ag.id}
                type="button"
                onClick={() => setAgentMode(ag.id)}
                className={`p-2 rounded-lg border-2 text-left transition-colors cursor-pointer ${
                  agentMode === ag.id
                    ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B]'
                    : 'bg-[#F7F5FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF]'
                }`}
              >
                <div className="text-xs font-black truncate">{ag.label}</div>
                <div
                  className={`text-[10px] font-semibold truncate ${
                    agentMode === ag.id ? 'text-[#EDE9FE] dark:text-[#18181B]' : 'text-[#48436E] dark:text-[#B8B8C6]'
                  }`}
                >
                  {ag.desc}
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="text-[11px] font-black uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" /> Focus URLs (Optional)
            </label>
            <input
              type="text"
              value={focusUrlInput}
              onChange={(e) => setFocusUrlInput(e.target.value)}
              placeholder="https://docs.example.com, https://..."
              className="w-full px-3 py-2 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>
        </div>
      </div>

      {/* Right Chat Stream */}
      <div className="lg:col-span-8 rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col min-h-[480px]">
        {errorMsg && (
          <div className="mb-3 p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}
        {savedNotice && (
          <div className="mb-3 p-2.5 rounded-lg bg-[#D9F7EA] dark:bg-[#113325] border-2 border-[#2FA87A] text-xs font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
            {savedNotice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-3 max-h-[420px] pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`p-3.5 rounded-xl border-2 ${
                m.role === 'user'
                  ? 'bg-[#ECE7FF] dark:bg-[#1A1A22] border-[#6C5CE7] dark:border-[#CCFF00] ml-8'
                  : 'bg-[#F3F0FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] mr-4'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-black uppercase text-[#191536] dark:text-[#FFFFFF]">
                  {m.role === 'user' ? 'You' : m.trace?.agentLabel || 'AMI Orchestrator'}
                </span>
                <div className="flex items-center gap-2">
                  {m.attachmentName && (
                    <span className="px-2 py-0.5 rounded bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] text-[10px] font-bold text-[#48436E] dark:text-[#B8B8C6]">
                      {m.attachmentName}
                    </span>
                  )}
                  {m.role === 'assistant' && m.id !== 'ami-welcome' && (
                    <button
                      type="button"
                      onClick={() => void handlePinToMemory(m)}
                      className="px-2 py-0.5 rounded bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] text-[10px] font-black text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] flex items-center gap-1 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3 h-3" /> Pin Memory
                    </button>
                  )}
                </div>
              </div>

              <div className="text-xs leading-relaxed text-[#191536] dark:text-[#F4F4F5] space-y-2">
                <FormattedMathText text={m.content} />
              </div>

              {m.trace && (
                <div className="mt-3 pt-2 border-t-2 border-[#E6E0FA] dark:border-[#27272A] flex flex-wrap items-center gap-2 text-[10px] font-bold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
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
                      className="px-2 py-1 rounded-md bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] text-[10px] font-bold text-[#6C5CE7] dark:text-[#CCFF00] flex items-center gap-1 hover:underline"
                    >
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      <span className="max-w-[180px] truncate">{cit.title}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-3 pt-3 border-t-2 border-[#E6E0FA] dark:border-[#27272A] space-y-2">
          {attachment && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#ECE7FF] dark:bg-[#1A1A22] border-2 border-[#6C5CE7] dark:border-[#CCFF00] text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
              <span>Attached: {attachment.name}</span>
              <button type="button" onClick={() => setAttachment(null)} className="cursor-pointer">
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
              title="Attach image, PDF, CSV, JSON, or text"
              className="min-h-[44px] px-3 py-2.5 rounded-lg bg-[#F3F0FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] cursor-pointer"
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
              placeholder="Ask or speak to any specialist agent, or paste an image..."
              className="flex-1 min-w-[180px] min-h-[44px] px-3 py-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
            <button
              type="submit"
              disabled={isSending || (!input.trim() && !attachment)}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BD6] dark:bg-[#CCFF00] dark:hover:bg-[#BCEE00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed transition-colors"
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
