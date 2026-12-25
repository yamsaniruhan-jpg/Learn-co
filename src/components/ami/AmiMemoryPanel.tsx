import React, { useState, useMemo } from 'react';
import {
  Brain,
  Plus,
  Trash2,
  Edit3,
  Sparkles,
  Loader2,
  Check,
  X,
  Search,
  Bot,
  Copy,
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
  onAskWithMemory?: (item: AmiMemoryItem) => void;
}

const CATEGORIES: AmiMemoryCategory[] = ['learning', 'project', 'preference', 'instruction'];
const IMPORTANCE_LEVELS: AmiMemoryImportance[] = ['low', 'medium', 'high'];

const PRESET_TEMPLATES: Array<{
  title: string;
  content: string;
  category: AmiMemoryCategory;
  importance: AmiMemoryImportance;
}> = [
  {
    title: 'Derivation Style Preference',
    content: 'Always show physical intuition and dimensional analysis before expanding symbolic algebra.',
    category: 'preference',
    importance: 'high',
  },
  {
    title: 'Active Exam Sprint',
    content: 'Preparing for multivariable calculus & electromagnetism finals; emphasize boundary value checks.',
    category: 'learning',
    importance: 'high',
  },
  {
    title: 'Socratic Hint Rule',
    content: 'Give me one guiding hint first on proof questions unless I explicitly ask for the full solution.',
    category: 'instruction',
    importance: 'medium',
  },
];

export const AmiMemoryPanel: React.FC<AmiMemoryPanelProps> = ({
  memories,
  onRefresh,
  onAskWithMemory,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AmiMemoryCategory>('learning');
  const [importance, setImportance] = useState<AmiMemoryImportance>('medium');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | AmiMemoryCategory>('all');
  const [isSaving, setIsSaving] = useState(false);
  const [summaryText, setSummaryText] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('learning');
    setImportance('medium');
  };

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      if (filterCategory !== 'all' && m.category !== filterCategory) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return m.title.toLowerCase().includes(q) || m.content.toLowerCase().includes(q);
    });
  }, [memories, filterCategory, searchQuery]);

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

  const handleCopyDigest = async () => {
    if (!summaryText) return;
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Editor Column */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-xl p-5 bg-surface border border-line space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-ink flex items-center gap-2">
              <Brain className="w-4 h-4 text-brand-text" />
              {editingId ? 'Edit Memory Entry' : 'Add to Memory Vault'}
            </h3>
            <p className="text-xs font-medium text-ink-soft">
              AMI injects active memories across Live Voice, Agents, Research &amp; Briefs
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-canvas dark:bg-subtle border border-line text-caption font-black text-ink cursor-pointer"
            >
              <X className="w-3 h-3 inline mr-1" /> Cancel
            </button>
          )}
        </div>

        {/* Quick Preset Chips */}
        {!editingId && (
          <div className="space-y-1.5">
            <div className="text-caption font-black uppercase text-ink-soft">Quick Templates</div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={() => {
                    setTitle(tpl.title);
                    setContent(tpl.content);
                    setCategory(tpl.category);
                    setImportance(tpl.importance);
                  }}
                  className="px-2.5 py-1 rounded-md bg-subtle border border-line hover:border-brand text-caption font-bold text-brand-text cursor-pointer"
                >
                  + {tpl.title}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="ami-mem-title" className="block text-caption font-black uppercase text-ink-soft mb-1">
            Memory Title
          </label>
          <input
            id="ami-mem-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short memory title (e.g., Linear Algebra Focus)"
            className="w-full min-h-[42px] px-3 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="ami-mem-content" className="text-caption font-black uppercase text-ink-soft">
              Memory Details
            </label>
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
            id="ami-mem-content"
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Speak or type details, study constraints, goals, or instructions for AMI..."
            className="w-full px-3 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ami-mem-cat" className="block text-caption font-black uppercase text-ink-soft mb-1">
              Category
            </label>
            <select
              id="ami-mem-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as AmiMemoryCategory)}
              className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-subtle border border-line text-xs font-bold text-ink focus:outline-none focus:border-brand"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ami-mem-imp" className="block text-caption font-black uppercase text-ink-soft mb-1">
              Importance
            </label>
            <select
              id="ami-mem-imp"
              value={importance}
              onChange={(e) => setImportance(e.target.value as AmiMemoryImportance)}
              className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-subtle border border-line text-xs font-bold text-ink focus:outline-none focus:border-brand"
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
          className="w-full min-h-[44px] py-2.5 rounded-lg bg-action hover:bg-action-hover border border-action text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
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
          <div role="alert" className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}
      </form>

      {/* Vault List & Digest */}
      <div className="lg:col-span-7 rounded-xl p-5 bg-surface border border-line space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <h4 className="text-sm font-black text-ink">
            Stored Memories ({filteredMemories.length}/{memories.length})
          </h4>
          <button
            type="button"
            onClick={() => void handleSummarize()}
            disabled={isSummarizing}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-canvas dark:bg-subtle border border-brand text-xs font-black text-brand-text flex items-center gap-1.5 cursor-pointer"
          >
            {isSummarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            AI Memory Digest
          </button>
        </div>

        {memories.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search stored memories"
                placeholder="Search memories..."
                className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-lg bg-subtle border border-line text-xs font-semibold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
              />
            </div>
            <div role="group" aria-label="Filter by memory category" className="flex flex-wrap gap-1">
              {(['all', ...CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={filterCategory === cat}
                  onClick={() => setFilterCategory(cat)}
                  className={`min-h-[38px] px-2.5 py-1 rounded-lg border text-caption font-black uppercase cursor-pointer ${
                    filterCategory === cat
                      ? 'bg-action border-action text-white'
                      : 'bg-subtle border-line text-ink-soft'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {summaryText && (
          <div className="p-3.5 rounded-xl bg-tint dark:bg-[#1A1A22] border border-brand text-xs font-semibold text-ink space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-caption font-black uppercase text-brand-text">Synthesized Learner Profile</span>
              <button
                type="button"
                onClick={() => void handleCopyDigest()}
                className="px-2 py-0.5 rounded bg-surface border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
              >
                {copiedSummary ? <Check className="w-3 h-3 text-positive" /> : <Copy className="w-3 h-3" />}
                {copiedSummary ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="whitespace-pre-wrap leading-relaxed">{summaryText}</div>
          </div>
        )}

        {filteredMemories.length === 0 ? (
          <p className="py-12 text-center text-xs font-bold text-ink-soft">
            {memories.length === 0
              ? 'Your Personal Memory Vault is empty. Save preferences, exam dates, or instructions so AMI adapts automatically.'
              : 'No memory entries match your current filter.'}
          </p>
        ) : (
          <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
            {filteredMemories.map((m) => (
              <div
                key={m.id}
                className="p-3.5 rounded-xl bg-canvas dark:bg-subtle border border-line space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-ink">{m.title}</span>
                      <span className="px-2 py-0.5 rounded bg-surface border border-line text-caption font-black uppercase text-brand-text">
                        {m.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-caption font-black uppercase ${
                          m.importance === 'high'
                            ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]'
                            : m.importance === 'medium'
                            ? 'bg-[#FEF3C7] dark:bg-[#3A270B] border-[#D97706] text-[#78350F] dark:text-[#FCD34D]'
                            : 'bg-surface border-line text-ink-soft'
                        }`}
                      >
                        {m.importance}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onAskWithMemory && (
                      <button
                        type="button"
                        onClick={() => onAskWithMemory(m)}
                        aria-label={`Ask AMI Agent using ${m.title}`}
                        title="Use in AI Agents"
                        className="p-1.5 rounded bg-surface border border-line hover:border-brand text-brand-text cursor-pointer"
                      >
                        <Bot className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEdit(m)}
                      aria-label={`Edit ${m.title}`}
                      className="p-1.5 rounded bg-surface border border-line text-ink cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(m.id)}
                      aria-label={`Delete ${m.title}`}
                      className="p-1.5 rounded bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-medium text-ink-soft leading-relaxed">{m.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
