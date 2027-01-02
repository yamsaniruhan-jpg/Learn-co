import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clapperboard,
  ClipboardCheck,
  Columns2,
  FileText,
  FolderPlus,
  Gamepad2,
  Headphones,
  Layers,
  Link2,
  ListChecks,
  Loader2,
  Mic,
  Network,
  Plus,
  Timer,
  Trash2,
  Upload,
  Youtube,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type { StudySet, StudySetItem } from '../../types/studyStudio';

export type StudioLaunchTarget =
  | 'workspace'
  | 'mindmap'
  | 'podcast'
  | 'lecture'
  | 'quiz'
  | 'exam'
  | 'flashcards'
  | 'essay'
  | 'explainer'
  | 'arcade';

interface StudySetsPanelProps {
  sets: StudySet[];
  activeSetId: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
  onSelectSet: (id: string) => void;
  onCreateSet: (title: string, subject: string, description?: string) => StudySet;
  onDeleteSet: (id: string) => void;
  onAddItem: (setId: string, item: StudySetItem) => void;
  onRemoveItem: (setId: string, itemId: string) => void;
  onLaunchTool: (target: StudioLaunchTarget, set: StudySet) => void;
}

const ACCEPTED_TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'csv',
  'json',
  'html',
  'htm',
  'tex',
  'rtf',
]);

function getExtension(fileName: string): string {
  const parts = fileName.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

function estimateWordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function formatRelativeDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Recently';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function isYoutubeUrl(url: string): boolean {
  return /(?:youtube\.com|youtu\.be)/i.test(url);
}

const LAUNCH_ACTIONS: Array<{
  id: StudioLaunchTarget;
  labelKey: string;
  fallback: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'workspace', labelKey: 'studio.tab.workspace', fallback: 'Split Tutor', desc: 'Source viewer, citations & voice chat', icon: Columns2 },
  { id: 'mindmap', labelKey: 'studio.tab.mindmap', fallback: 'Mind Map', desc: 'Interactive concept graph', icon: Network },
  { id: 'flashcards', labelKey: 'studio.tab.flashcards', fallback: 'Flashcards', desc: '3D spaced-repetition deck', icon: Layers },
  { id: 'quiz', labelKey: 'studio.tab.quiz', fallback: 'Adaptive Quiz', desc: 'Confidence-calibrated MCQs', icon: ListChecks },
  { id: 'exam', labelKey: 'studio.tab.exam', fallback: 'Practice Test', desc: 'Timed mock exam simulator', icon: Timer },
  { id: 'podcast', labelKey: 'studio.tab.podcast', fallback: 'Audio Recap', desc: 'Two-host podcast & WAV', icon: Headphones },
  { id: 'lecture', labelKey: 'studio.tab.lecture', fallback: 'Live Lecture', desc: 'Record & structure notes', icon: Mic },
  { id: 'explainer', labelKey: 'studio.tab.explainer', fallback: 'Explainer', desc: 'Animated visual storyboard', icon: Clapperboard },
  { id: 'essay', labelKey: 'studio.tab.essay', fallback: 'Essay Grader', desc: 'Weighted rubric feedback', icon: ClipboardCheck },
  { id: 'arcade', labelKey: 'studio.tab.arcade', fallback: 'Arcade', desc: 'Term match & speed recall', icon: Gamepad2 },
];

export const StudySetsPanel: React.FC<StudySetsPanelProps> = ({
  sets,
  activeSetId,
  isAuthenticated,
  onRequireAuth,
  onSelectSet,
  onCreateSet,
  onDeleteSet,
  onAddItem,
  onRemoveItem,
  onLaunchTool,
}) => {
  const { language, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [isImportingUrl, setIsImportingUrl] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const [showNewSetForm, setShowNewSetForm] = useState(false);
  const [newSetTitle, setNewSetTitle] = useState('');
  const [newSetSubject, setNewSetSubject] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'info'; message: string } | null>(null);

  const activeSet = useMemo(
    () => sets.find((s) => s.id === activeSetId) || sets[0] || null,
    [sets, activeSetId]
  );

  const totalWords = useMemo(() => {
    if (!activeSet) return 0;
    return activeSet.items.reduce((sum, item) => sum + estimateWordCount(item.content), 0);
  }, [activeSet]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || !activeSet) return;
    setFeedback(null);
    const files = Array.from(fileList).slice(0, 6);
    let added = 0;

    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        setFeedback({ kind: 'error', message: `${file.name} is over 5 MB. Please upload a smaller file or paste its text.` });
        continue;
      }
      const ext = getExtension(file.name);
      if (ACCEPTED_TEXT_EXTENSIONS.has(ext) || file.type.startsWith('text/')) {
        try {
          const text = (await file.text()).trim();
          if (text.length < 10) {
            setFeedback({ kind: 'error', message: `${file.name} appears empty or too short.` });
            continue;
          }
          onAddItem(activeSet.id, {
            id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            kind: 'file',
            title: file.name.replace(/\.[^.]+$/, ''),
            fileName: file.name,
            content: text.slice(0, 40000),
            addedAt: new Date().toISOString(),
          });
          added += 1;
        } catch {
          setFeedback({ kind: 'error', message: `Could not read ${file.name}.` });
        }
      } else {
        setFeedback({
          kind: 'info',
          message: `For binary formats like .${ext || 'pdf'}, extract or paste the key text using Add Note, or import a public web/YouTube link.`,
        });
      }
    }

    if (added > 0) {
      setFeedback({ kind: 'info', message: `Added ${added} source${added === 1 ? '' : 's'} to ${activeSet.title}.` });
    }
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSet) return;
    const raw = urlInput.trim();
    if (!raw) return;
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    setFeedback(null);
    setIsImportingUrl(true);
    try {
      const res = await StudyStudioClient.importUrl({
        url: raw,
        language: language.name,
      });
      onAddItem(activeSet.id, res.item);
      setUrlInput('');
      setFeedback({ kind: 'info', message: `Imported “${res.item.title}” into ${activeSet.title}.` });
    } catch (err: any) {
      setFeedback({ kind: 'error', message: err?.message || 'Could not import this URL.' });
    } finally {
      setIsImportingUrl(false);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSet) return;
    const body = noteBody.trim();
    if (body.length < 20) {
      setFeedback({ kind: 'error', message: 'Enter at least 20 characters for your note.' });
      return;
    }
    onAddItem(activeSet.id, {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'note',
      title: noteTitle.trim() || `Study Note ${activeSet.items.length + 1}`,
      content: body.slice(0, 40000),
      addedAt: new Date().toISOString(),
    });
    setNoteTitle('');
    setNoteBody('');
    setShowNoteComposer(false);
    setFeedback({ kind: 'info', message: `Saved note to ${activeSet.title}.` });
  };

  const handleCreateSetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newSetTitle.trim();
    if (!title) return;
    const created = onCreateSet(title, newSetSubject.trim() || 'General');
    onSelectSet(created.id);
    setNewSetTitle('');
    setNewSetSubject('');
    setShowNewSetForm(false);
    setFeedback({ kind: 'info', message: `Created Study Set “${created.title}”.` });
  };

  return (
    <div className="space-y-6">
      {/* Top Intake Zone: Upload + URL/YouTube Importer */}
      <section className="rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-ink">{t('common.activeSet', 'Active Study Set')}</h2>
            <p className="text-xs text-ink-soft">
              Drop files, import a YouTube or article link, or paste notes. Every tool in Study Studio pulls straight from your active set.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewSetForm((v) => !v)}
            className="min-h-[38px] px-3.5 py-2 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-4 h-4 shrink-0" />
            <span>{t('common.newSet', 'Create Study Set')}</span>
          </button>
        </div>

        {showNewSetForm && (
          <form
            onSubmit={handleCreateSetSubmit}
            className="rounded-xl bg-subtle border border-line p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-5">
              <label htmlFor="new-set-title" className="block text-xs font-medium text-ink-soft mb-1">
                Set Title
              </label>
              <input
                id="new-set-title"
                type="text"
                value={newSetTitle}
                onChange={(e) => setNewSetTitle(e.target.value)}
                placeholder="e.g., Organic Chemistry Midterm"
                className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
                required
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="new-set-subject" className="block text-xs font-medium text-ink-soft mb-1">
                Subject
              </label>
              <input
                id="new-set-subject"
                type="text"
                value={newSetSubject}
                onChange={(e) => setNewSetSubject(e.target.value)}
                placeholder="e.g., Chemistry"
                className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
            <div className="sm:col-span-3 flex gap-2">
              <button
                type="submit"
                className="flex-1 min-h-[38px] px-3 py-2 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium cursor-pointer"
              >
                {t('common.save', 'Save')}
              </button>
              <button
                type="button"
                onClick={() => setShowNewSetForm(false)}
                className="min-h-[38px] px-3 py-2 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink-soft cursor-pointer"
              >
                {t('common.cancel', 'Cancel')}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Drag & drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFiles(e.dataTransfer.files);
            }}
            className={`lg:col-span-6 rounded-xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center gap-2.5 transition-colors ${
              isDragging
                ? 'border-brand bg-tint'
                : 'border-line bg-subtle/60 hover:border-line-strong'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".txt,.md,.markdown,.csv,.json,.html,.htm,.tex,.rtf,text/*"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div className="w-10 h-10 rounded-xl bg-tint text-brand-text flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div className="space-y-0.5 max-w-sm">
              <p className="text-sm font-medium text-ink">
                Drop TXT, MD, CSV, HTML, or notes files
              </p>
              <p className="text-xs text-ink-muted">
                Instant local ingestion · Up to 5 MB per file
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink cursor-pointer whitespace-nowrap"
              >
                Browse files
              </button>
              <button
                type="button"
                onClick={() => setShowNoteComposer((v) => !v)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Paste note
              </button>
            </div>
          </div>

          {/* URL / YouTube importer */}
          <form
            onSubmit={handleImportUrl}
            className="lg:col-span-6 rounded-xl bg-subtle/60 border border-line p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-medium text-ink">
                <Youtube className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{t('common.importUrl', 'Import URL / YouTube')}</span>
              </div>
              <p className="text-xs text-ink-soft">
                Paste any public article, Wikipedia page, or YouTube lecture URL to extract a structured study summary into your set.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://youtube.com/watch?v=... or article URL"
                  className="w-full ps-9 pe-3 py-2.5 rounded-lg border border-line bg-surface text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>
              <button
                type="submit"
                disabled={isImportingUrl || !urlInput.trim()}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-action hover:bg-action-hover disabled:opacity-55 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                {isImportingUrl ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Importing...
                  </>
                ) : (
                  'Import'
                )}
              </button>
            </div>
          </form>
        </div>

        {showNoteComposer && (
          <form onSubmit={handleAddNote} className="rounded-xl bg-subtle border border-line p-4 space-y-3">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title (optional)"
              className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
            />
            <textarea
              rows={5}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Paste lecture notes, textbook paragraphs, or exam objectives..."
              className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand resize-y"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNoteComposer(false)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink-soft cursor-pointer"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium cursor-pointer"
              >
                Add to Set
              </button>
            </div>
          </form>
        )}

        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-lg text-xs border ${
              feedback.kind === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                : 'bg-tint border-brand/20 text-brand-text'
            }`}
          >
            {feedback.message}
          </div>
        )}
      </section>

      {/* Jump Back In — Study Sets Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">{t('common.jumpBackIn', 'Jump back in')}</h3>
          <span className="text-xs text-ink-muted tabular-nums">
            {sets.length} study set{sets.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sets.map((set) => {
            const isSelected = activeSet?.id === set.id;
            const words = set.items.reduce((sum, i) => sum + estimateWordCount(i.content), 0);
            return (
              <div
                key={set.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectSet(set.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSet(set.id);
                  }
                }}
                className={`rounded-2xl border p-4 text-start transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-tint/60 border-brand'
                    : 'bg-surface border-line hover:border-line-strong'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-medium text-brand-text">{set.subject}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-ink-muted tabular-nums">
                        {formatRelativeDate(set.updatedAt)}
                      </span>
                      {sets.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Delete ${set.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSet(set.id);
                          }}
                          className="p-1 rounded-md text-ink-muted hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <h4 className="text-base font-semibold text-ink line-clamp-1">{set.title}</h4>
                  {set.description && (
                    <p className="text-xs text-ink-soft line-clamp-2 leading-relaxed">{set.description}</p>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs text-ink-muted pt-2 border-t border-line tabular-nums">
                  <span>
                    {set.items.length} source{set.items.length === 1 ? '' : 's'} · {words} words · {set.cards.length} cards
                  </span>
                  {isSelected && <span className="font-medium text-brand-text">Selected</span>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Set Sources + 1-Click Tool Launchers */}
      {activeSet && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sources list */}
          <section className="lg:col-span-5 rounded-2xl bg-surface border border-line p-5 space-y-4">
            <div className="space-y-0.5">
              <div className="text-xs text-ink-muted tabular-nums">
                {activeSet.subject} · {activeSet.items.length} sources · {totalWords} words
              </div>
              <h3 className="text-base font-semibold text-ink">{activeSet.title}</h3>
            </div>

            {activeSet.items.length === 0 ? (
              <p className="text-xs text-ink-soft py-6 text-center">
                No sources yet. Drop a file, paste a note, or import a YouTube link above to start.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {activeSet.items.map((item) => {
                  const Icon =
                    item.kind === 'youtube' || (item.sourceUrl && isYoutubeUrl(item.sourceUrl))
                      ? Youtube
                      : item.kind === 'url'
                        ? Link2
                        : FileText;
                  return (
                    <li key={item.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" />
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-medium text-ink truncate">{item.title}</div>
                          <div className="text-[11px] text-ink-muted tabular-nums">
                            {item.kind} · {estimateWordCount(item.content)} words
                          </div>
                          <p className="text-xs text-ink-soft line-clamp-2 leading-relaxed">
                            {item.content.slice(0, 180)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${item.title}`}
                        onClick={() => onRemoveItem(activeSet.id, item.id)}
                        className="p-1.5 rounded-md text-ink-muted hover:text-rose-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* 1-Click Tool Launch Grid */}
          <section className="lg:col-span-7 rounded-2xl bg-surface border border-line p-5 space-y-4">
            <div className="space-y-0.5">
              <h3 className="text-base font-semibold text-ink">Launch into any study mode</h3>
              <p className="text-xs text-ink-soft">
                Generate tools directly from “{activeSet.title}” in {language.nativeName}.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LAUNCH_ACTIONS.map(({ id, labelKey, fallback, desc, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onLaunchTool(id, activeSet)}
                  className="rounded-xl bg-subtle/70 hover:bg-hover border border-line p-3.5 text-start flex items-center justify-between gap-3 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-surface border border-line text-brand-text flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink truncate">
                        {t(labelKey, fallback)}
                      </div>
                      <div className="text-xs text-ink-soft truncate">{desc}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-ink shrink-0 rtl:rotate-180" />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
