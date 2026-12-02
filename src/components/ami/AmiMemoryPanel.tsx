import React, { useState } from 'react';
import {
  Brain,
  Plus,
  Trash2,
  Edit3,
  Sparkles,
  Loader2,
  Check,
  X,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import type {
  AmiMemoryCategory,
  AmiMemoryImportance,
  AmiMemoryItem,
} from '../../types/ami';

interface AmiMemoryPanelProps {
  memories: AmiMemoryItem[];
  onRefresh: () => Promise<void> | void;
}

const CATEGORIES: AmiMemoryCategory[] = ['learning', 'project', 'preference', 'instruction'];
const IMPORTANCE_LEVELS: AmiMemoryImportance[] = ['low', 'medium', 'high'];

export const AmiMemoryPanel: React.FC<AmiMemoryPanelProps> = ({ memories, onRefresh }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AmiMemoryCategory>('learning');
  const [importance, setImportance] = useState<AmiMemoryImportance>('medium');
  const [isSaving, setIsSaving] = useState(false);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('learning');
    setImportance('medium');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || isSaving) return;
    setErrorMsg(null);
    setIsSaving(true);
    try {
      await AmiClient.saveMemory({
        id: editingId || undefined,
        title: title.trim(),
        content: content.trim(),
        category,
        importance,
      });
      resetForm();
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save memory entry.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (item: AmiMemoryItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setCategory(item.category);
    setImportance(item.importance);
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      await AmiClient.deleteMemory(id);
      if (editingId === id) resetForm();
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to delete memory.');
    }
  };

  const handleSummarize = async () => {
    setIsSummarizing(true);
    setErrorMsg(null);
    try {
      const res = await AmiClient.summarizeMemories();
      setSummaryText(res.summary);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to synthesize vault summary.');
    } finally {
      setIsSummarizing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Editor Column */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
              <Brain className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
              {editingId ? 'Edit Memory Entry' : 'Add to Memory Vault'}
            </h3>
            <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
              AMI injects active memories across Live Voice, Agents, Research &amp; Briefs
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-2.5 py-1 rounded bg-[#F3F0FF] dark:bg-[#18181D] border border-[#C8BFEB] dark:border-[#2C2C38] text-[10px] font-black text-[#191536] dark:text-[#FFFFFF] cursor-pointer"
            >
              <X className="w-3 h-3 inline mr-1" /> Cancel
            </button>
          )}
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Short memory title (e.g., Linear Algebra Focus)"
          className="w-full px-3 py-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
        />

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase text-[#48436E] dark:text-[#B8B8C6]">
              Memory Details
            </span>
            <AmiVoiceInputButton
              disabled={isSaving}
              label="Dictate Memory"
              promptHint="Personal study goal, preference, or instruction"
              onError={(err) => setErrorMsg(err)}
              onTranscript={(spoken) =>
                setContent((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
          </div>
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Speak or type details, study constraints, goals, or instructions for AMI..."
            className="w-full px-3 py-2.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-black uppercase text-[#48436E] dark:text-[#B8B8C6] mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AmiMemoryCategory)}
              className="w-full px-2.5 py-2 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase text-[#48436E] dark:text-[#B8B8C6] mb-1">
              Importance
            </label>
            <select
              value={importance}
              onChange={(e) => setImportance(e.target.value as AmiMemoryImportance)}
              className="w-full px-2.5 py-2 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            >
              {IMPORTANCE_LEVELS.map((imp) => (
                <option key={imp} value={imp}>
                  {imp.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={!title.trim() || !content.trim() || isSaving}
          className="w-full min-h-[44px] py-2.5 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BD6] dark:bg-[#CCFF00] dark:hover:bg-[#BCEE00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed transition-colors"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : editingId ? (
            <Check className="w-4 h-4" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          {editingId ? 'Update Memory' : 'Save to Memory Vault'}
        </button>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}
      </form>

      {/* Vault List & Digest */}
      <div className="lg:col-span-7 rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#E6E0FA] dark:border-[#27272A]">
          <h4 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
            Stored Memories ({memories.length})
          </h4>
          <button
            type="button"
            onClick={() => void handleSummarize()}
            disabled={isSummarizing}
            className="px-3 py-1.5 rounded-lg bg-[#F3F0FF] dark:bg-[#18181D] border-2 border-[#6C5CE7] dark:border-[#CCFF00] text-xs font-black text-[#6C5CE7] dark:text-[#CCFF00] flex items-center gap-1.5 cursor-pointer"
          >
            {isSummarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            AI Memory Digest
          </button>
        </div>

        {summaryText && (
          <div className="p-3.5 rounded-xl bg-[#ECE7FF] dark:bg-[#1A1A22] border-2 border-[#6C5CE7] dark:border-[#CCFF00] text-xs font-semibold text-[#191536] dark:text-[#FFFFFF] whitespace-pre-wrap">
            {summaryText}
          </div>
        )}

        {memories.length === 0 ? (
          <p className="py-12 text-center text-xs font-bold text-[#48436E] dark:text-[#B8B8C6]">
            Your Personal Memory Vault is empty. Save preferences, exam dates, or instructions so AMI adapts automatically.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
            {memories.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-xl bg-[#F3F0FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-[#191536] dark:text-[#FFFFFF]">{m.title}</span>
                      <span className="px-2 py-0.5 rounded bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] text-[10px] font-black uppercase text-[#6C5CE7] dark:text-[#CCFF00]">
                        {m.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-black uppercase ${
                          m.importance === 'high'
                            ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]'
                            : m.importance === 'medium'
                            ? 'bg-[#FEF3C7] dark:bg-[#3A270B] border-[#D97706] text-[#78350F] dark:text-[#FCD34D]'
                            : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]'
                        }`}
                      >
                        {m.importance}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(m)}
                      className="p-1.5 rounded bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(m.id)}
                      className="p-1.5 rounded bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">{m.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
