import React, { useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  HelpCircle,
  Lightbulb,
  FileText,
  ChevronRight,
  Calculator,
  Compass,
} from 'lucide-react';
import { useDialogA11y } from "../../hooks/useDialogA11y";
import { Button } from '../ui/Button';

interface RightContextPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeContextTitle?: string;
  activeSubject?: string;
  averageMastery?: number;
  activeStreak?: number;
  onAskCopilot: (prompt: string) => void;
}

export const RightContextPanel: React.FC<RightContextPanelProps> = ({
  isOpen,
  onClose,
  activeContextTitle = 'General Learning Space',
  activeSubject,
  averageMastery = 0,
  activeStreak = 0,
  onAskCopilot,
}) => {
  const [quickQuestion, setQuickQuestion] = useState('');

  const ref = useDialogA11y(isOpen, onClose);
  if (!isOpen) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuestion.trim()) return;
    onAskCopilot(quickQuestion);
    setQuickQuestion('');
  };

  const quickPrompts = [
    'Break this down from first principles',
    'Derive the core formula step by step',
    'Give me an intuitive counter-example',
    'Generate a diagnostic check question',
  ];

  return (
    <div className="overlay flex justify-end" onClick={e => { if (e.currentTarget === e.target) onClose(); }}>
    <div ref={ref} role="dialog" aria-modal="true"
      aria-label="Context Companion Panel"
      className="w-full max-w-sm xl:w-96 border-l border-line bg-surface flex flex-col shrink-0 h-full overflow-hidden transition-all duration-200"
    >
      {/* Panel Header */}
      <div className="p-4 border-b border-line flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-action text-white">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black text-ink uppercase tracking-wide">
              Study Companion
            </h3>
            <p className="text-caption text-ink-soft truncate max-w-[170px] font-semibold">
              {activeContextTitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-ink-soft hover:text-ink dark:hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
          aria-label="Close companion panel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Invariant & Socratic Guide */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* Active Context Card */}
        <div className="p-3.5 rounded-xl bg-subtle border border-line space-y-2">
          <div className="flex items-center gap-1.5 text-brand-text font-extrabold">
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Active Focus Invariants</span>
          </div>
          <p className="text-ink-soft text-caption font-medium leading-relaxed">
            Always verify boundary limits and check first-derivative critical points before establishing monotonicity.
          </p>
        </div>

        {/* Quick Socratic Prompts */}
        <div>
          <h4 className="micro font-bold text-ink-soft mb-2">
            Quick Socratic Actions
          </h4>
          <div className="space-y-1.5">
            {quickPrompts.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onAskCopilot(prompt)}
                className="w-full text-left p-2.5 rounded-lg bg-surface dark:bg-subtle border border-line hover:border-brand text-ink text-caption font-bold transition-colors flex items-center justify-between group cursor-pointer"
              >
                <span className="truncate mr-1">{prompt}</span>
                <ChevronRight className="w-3 h-3 text-ink-soft dark:text-ink-muted group-hover:text-brand-text shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Cognitive Retention Mini Widget */}
        <div className="p-3 rounded-xl bg-subtle border border-line">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-extrabold text-ink text-caption">
              Memory Stability{activeSubject ? ` (${activeSubject.toUpperCase()})` : ''}
            </span>
            <span className="text-caption font-black text-brand-text">
              {averageMastery}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Memory stability"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(averageMastery)}
            className="w-full bg-progress-track dark:bg-[#2A2A36] rounded-lg h-2"
          >
            <div
              aria-hidden="true"
              className="bg-action h-2 rounded-lg transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, averageMastery))}%` }}
            />
          </div>
          <p className="text-caption font-semibold text-ink-soft mt-1.5">
            {averageMastery > 0
              ? `Current streak: ${activeStreak} day${activeStreak === 1 ? '' : 's'} · Calibrated from practice attempts.`
              : 'Complete a diagnostic practice session to calibrate memory stability.'}
          </p>
        </div>
      </div>

      {/* Instant Copilot Input Bar */}
      <div className="p-3 border-t border-line bg-subtle">
        <form onSubmit={handleSend} className="relative flex items-center">
          <input
            type="text"
            aria-label="Ask a quick Socratic question"
            placeholder="Ask quick Socratic question..."
            value={quickQuestion}
            onChange={(e) => setQuickQuestion(e.target.value)}
            className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-xs font-semibold text-ink placeholder:text-ink-muted dark:placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand pr-9"
          />
          <button
            type="submit"
            aria-label="Send question to Socratic tutor"
            disabled={!quickQuestion.trim()}
            className="absolute right-2 p-1 text-brand-text disabled:text-[#9A94BC] dark:disabled:text-[#555566] disabled:cursor-not-allowed hover:bg-subtle rounded-md transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
    </div>
  );
};
