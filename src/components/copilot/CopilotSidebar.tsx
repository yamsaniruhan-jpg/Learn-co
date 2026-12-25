import React, { useState } from 'react';
import {
  Plus,
  Search,
  MessageSquare,
  Pin,
  Trash2,
  Edit2,
  Check,
  X,
  Compass,
  GraduationCap,
  Sparkles,
  Bot,
  Brain,
  HelpCircle,
  BookOpen,
  Calculator,
  Code2,
  Stethoscope,
  Target,
  FileText,
} from 'lucide-react';
import {
  CopilotConversation,
  CopilotMode,
  LearnerLevel,
} from '../../types/copilot';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface CopilotSidebarProps {
  conversations: CopilotConversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onTogglePin: (id: string, pinned: boolean) => void;
  learnerLevel: LearnerLevel;
  onChangeLearnerLevel: (level: LearnerLevel) => void;
  activeMode: CopilotMode;
  onChangeMode: (mode: CopilotMode) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  onDeleteAllHistory?: () => void;
  onExportHistory?: () => void;
}

export const CopilotSidebar: React.FC<CopilotSidebarProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onRenameConversation,
  onTogglePin,
  learnerLevel,
  onChangeLearnerLevel,
  activeMode,
  onChangeMode,
  searchQuery,
  onSearchChange,
  isMobileOpen = false,
  onCloseMobile,
  onDeleteAllHistory,
  onExportHistory,
}) => {
  const mobileDialogRef = useDialogA11y(Boolean(isMobileOpen), onCloseMobile || (() => {}));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleStartRename = (conv: CopilotConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const handleSaveRename = (convId: string, e: React.MouseEvent | React.FormEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (editTitle.trim()) {
      onRenameConversation(convId, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleCancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const levels: Array<{ id: LearnerLevel; label: string; desc: string }> = [
    { id: 'beginner', label: 'Beginner', desc: 'Intuitive analogies & foundations' },
    { id: 'intermediate', label: 'Intermediate', desc: 'Standard undergraduate rigor' },
    { id: 'advanced', label: 'Advanced', desc: 'Formal proof & operator theory' },
    { id: 'exam_focused', label: 'Exam Focus', desc: 'High-yield shortcuts & traps' },
  ];

  const modes: Array<{ id: CopilotMode; label: string; icon: React.ReactNode }> = [
    { id: 'socratic_hint', label: 'Socratic Hint', icon: <HelpCircle className="w-3.5 h-3.5 text-amber-500" /> },
    { id: 'conceptual_explainer', label: 'First Principles', icon: <BookOpen className="w-3.5 h-3.5 text-brand" /> },
    { id: 'exam_solver', label: 'Rigorous Proof', icon: <Calculator className="w-3.5 h-3.5 text-purple-500" /> },
    { id: 'code_tutor', label: 'Code & AI/ML', icon: <Code2 className="w-3.5 h-3.5 text-emerald-500" /> },
    { id: 'mistake_doctor', label: 'Mistake Doctor', icon: <Stethoscope className="w-3.5 h-3.5 text-rose-500" /> },
    { id: 'practice_generator', label: 'Practice Drill', icon: <Target className="w-3.5 h-3.5 text-cyan-500" /> },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-surface select-none">
      {/* Top Header & New Conversation Button */}
      <div className="p-4 border-b border-line space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-tint dark:bg-hover border border-line text-brand-text">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-ink uppercase tracking-wider">
                Sessions &amp; Memory
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-caption font-bold px-2 py-0.5 rounded-lg bg-tint dark:bg-hover text-brand-text border border-line tabular-nums whitespace-nowrap">
              {conversations.length} Active
            </span>
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:text-ink cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewConversation();
            if (onCloseMobile) onCloseMobile();
          }}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-action hover:bg-action-hover border border-action text-white text-xs font-bold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Tutoring Session</span>
        </button>

        {/* Search Conversations */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            placeholder="Search past tutoring chats..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search past tutoring chats"
            className="w-full pl-8.5 pr-3 py-1.5 rounded-xl bg-subtle dark:bg-canvas border border-line focus:border-brand text-xs text-ink placeholder:text-ink-muted dark:placeholder:text-ink-muted transition-colors outline-hidden"
          />
        </div>
      </div>

      {/* Conversation History List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {conversations.length === 0 ? (
          <div className="p-6 text-center text-ink-muted space-y-2">
            <MessageSquare className="w-8 h-8 mx-auto text-[#E4E2F2] dark:text-[#2A2A36]" />
            <p className="text-xs font-semibold">No conversations found.</p>
            <p className="text-caption">Start a new session to begin Socratic inquiry.</p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;

            return (
              <div
                key={conv.id}
                onClick={() => onSelectConversation(conv.id)}
                className={`group relative p-2.5 rounded-xl text-xs transition-colors cursor-pointer border ${
                  isActive
                    ? 'bg-tint border-brand text-ink'
                    : 'bg-surface hover:bg-subtle border-transparent text-ink-soft'
                }`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSaveRename(conv.id, e)}
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      aria-label="Rename conversation title"
                      className="flex-1 px-2 py-1 bg-surface dark:bg-canvas rounded-lg border border-brand text-xs text-ink outline-hidden"
                      autoFocus
                    />
                    <button
                      type="submit"
                      aria-label="Save conversation title"
                      className="p-1 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/12 rounded-lg"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelRename}
                      aria-label="Cancel rename"
                      className="p-1 text-ink-muted hover:bg-tint rounded-lg"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 truncate">
                        {conv.pinned && (
                          <Pin className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                        )}
                        <span className="font-semibold truncate text-[12px]">
                          {conv.title}
                        </span>
                      </div>

                      {/* Action buttons (kept accessible via focus-within and touch screens) */}
                      <div
                        className={`${
                          confirmDeleteId === conv.id
                            ? 'flex'
                            : 'flex md:hidden md:group-hover:flex md:group-focus-within:flex'
                        } items-center gap-0.5 shrink-0`}
                      >
                        {confirmDeleteId === conv.id ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                                onDeleteConversation(conv.id);
                              }}
                              title="Confirm delete"
                              aria-label={`Confirm delete ${conv.title}`}
                              className="p-1 text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                              }}
                              title="Cancel delete"
                              aria-label="Cancel delete"
                              className="p-1 text-ink-soft hover:text-ink rounded-lg hover:bg-tint cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onTogglePin(conv.id, !conv.pinned);
                              }}
                              title={conv.pinned ? 'Unpin conversation' : 'Pin conversation'}
                              aria-label={conv.pinned ? `Unpin ${conv.title}` : `Pin ${conv.title}`}
                              className="p-1 text-ink-muted hover:text-amber-500 rounded-lg hover:bg-tint"
                            >
                              <Pin className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleStartRename(conv, e)}
                              title="Rename conversation"
                              aria-label={`Rename ${conv.title}`}
                              className="p-1 text-ink-muted hover:text-brand-text rounded-lg hover:bg-tint"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(conv.id);
                              }}
                              title="Delete conversation"
                              aria-label={`Delete ${conv.title}`}
                              className="p-1 text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-500/12"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {conv.lastMessageSnippet && (
                      <p className="text-caption text-ink-muted truncate">
                        {conv.lastMessageSnippet}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-caption text-ink-muted pt-0.5 tabular-nums">
                      <span className="capitalize">{conv.mode.replace('_', ' ')}</span>
                      <span>{new Date(conv.updatedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Configuration: Learner Level & Mode Selector */}
      <div className="p-3 border-t border-line bg-subtle dark:bg-canvas space-y-3">
        {/* Learner Level Selection */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-caption font-bold text-ink-soft uppercase tracking-wider flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5 text-brand-text" />
              <span>Learner Rigor Level</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {levels.map((lvl) => (
              <button
                key={lvl.id}
                onClick={() => onChangeLearnerLevel(lvl.id)}
                className={`min-h-[44px] px-2.5 py-2 rounded-xl text-caption font-semibold text-left border transition-colors cursor-pointer ${
                  learnerLevel === lvl.id
                    ? 'bg-action text-white border-action font-bold'
                    : 'bg-surface text-ink-soft border-line hover:border-brand'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Mode Switches */}
        <div>
          <span className="text-caption font-bold text-ink-soft uppercase tracking-wider block mb-1.5">
            Active Pedagogical Mode
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {modes.map((m) => (
              <button
                key={m.id}
                onClick={() => onChangeMode(m.id)}
                className={`min-h-[44px] flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-caption font-semibold border transition-colors cursor-pointer ${
                  activeMode === m.id
                    ? 'bg-tint dark:bg-hover text-brand-text border-brand font-bold'
                    : 'bg-surface text-ink-soft border-line hover:border-brand'
                }`}
              >
                {m.icon}
                <span className="truncate">{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Save & Delete All History Actions */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line">
          <button
            onClick={onExportHistory}
            className="min-h-[44px] flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-caption font-bold border border-emerald-500/35 transition-colors cursor-pointer"
            title="Save & Export All History"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Save History</span>
          </button>
          <button
            onClick={onDeleteAllHistory}
            className="min-h-[44px] flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-caption font-bold border border-rose-500/35 transition-colors cursor-pointer"
            title="Delete All History"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete All</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-72 lg:w-80 flex-col h-full border-r border-line shrink-0 select-none">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-scrim"
            onClick={onCloseMobile}
          />
          <div
            ref={mobileDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Copilot conversation history"
            tabIndex={-1}
            className="relative w-4/5 max-w-xs h-full z-10 animate-in slide-in-from-left duration-200 border-r border-line"
          >
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
