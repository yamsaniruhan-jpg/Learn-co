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
    <aside
      aria-label="Context Companion Panel"
      className="w-80 xl:w-88 border-l-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] flex flex-col shrink-0 h-full overflow-hidden transition-all duration-200"
    >
      {/* Panel Header */}
      <div className="p-4 border-b-2 border-[#EAE5FC] dark:border-[#24242E] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black text-[#191536] dark:text-[#FFFFFF] uppercase tracking-wider font-mono">
              Study Companion
            </h3>
            <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] truncate max-w-[170px] font-semibold">
              {activeContextTitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#48436E] hover:text-[#191536] dark:text-[#B8B8C6] dark:hover:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] transition-colors cursor-pointer"
          aria-label="Close companion panel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Invariant & Socratic Guide */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* Active Context Card */}
        <div className="p-3.5 rounded-xl bg-[#EAE5FC] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2">
          <div className="flex items-center gap-1.5 text-[#6C5CE7] dark:text-[#CCFF00] font-extrabold">
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Active Focus Invariants</span>
          </div>
          <p className="text-[#48436E] dark:text-[#B8B8C6] text-[11px] font-medium leading-relaxed">
            Always verify boundary limits and check first-derivative critical points before establishing monotonicity.
          </p>
        </div>

        {/* Quick Socratic Prompts */}
        <div>
          <h4 className="micro font-bold text-[#48436E] dark:text-[#B8B8C6] mb-2">
            Quick Socratic Actions
          </h4>
          <div className="space-y-1.5">
            {quickPrompts.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onAskCopilot(prompt)}
                className="w-full text-left p-2.5 rounded-lg bg-[#FFFFFF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF] text-[11px] font-bold transition-colors flex items-center justify-between group cursor-pointer"
              >
                <span className="truncate mr-1">{prompt}</span>
                <ChevronRight className="w-3 h-3 text-[#48436E] dark:text-[#9494A3] group-hover:text-[#6C5CE7] dark:group-hover:text-[#CCFF00] shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Cognitive Retention Mini Widget */}
        <div className="p-3 rounded-xl bg-[#EAE5FC] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-extrabold text-[#191536] dark:text-[#FFFFFF] text-[11px]">
              Memory Stability{activeSubject ? ` (${activeSubject.toUpperCase()})` : ''}
            </span>
            <span className="text-[11px] font-mono font-black text-[#6C5CE7] dark:text-[#CCFF00]">
              {averageMastery}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Memory stability"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(averageMastery)}
            className="w-full bg-[#D8D0F5] dark:bg-[#2C2C38] rounded-lg h-2"
          >
            <div
              aria-hidden="true"
              className="bg-[#6C5CE7] dark:bg-[#CCFF00] h-2 rounded-lg transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, averageMastery))}%` }}
            />
          </div>
          <p className="text-[10px] font-semibold text-[#48436E] dark:text-[#B8B8C6] mt-1.5">
            {averageMastery > 0
              ? `Current streak: ${activeStreak} day${activeStreak === 1 ? '' : 's'} · Calibrated from practice attempts.`
              : 'Complete a diagnostic practice session to calibrate memory stability.'}
          </p>
        </div>
      </div>

      {/* Instant Copilot Input Bar */}
      <div className="p-3 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#EAE5FC] dark:bg-[#18181F]">
        <form onSubmit={handleSend} className="relative flex items-center">
          <input
            type="text"
            aria-label="Ask a quick Socratic question"
            placeholder="Ask quick Socratic question..."
            value={quickQuestion}
            onChange={(e) => setQuickQuestion(e.target.value)}
            className="w-full bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#323240] rounded-lg px-3 py-2 text-xs font-semibold text-[#191536] dark:text-[#FFFFFF] placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none focus:ring-2 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00] pr-9"
          />
          <button
            type="submit"
            aria-label="Send question to Socratic tutor"
            disabled={!quickQuestion.trim()}
            className="absolute right-2 p-1 text-[#6C5CE7] dark:text-[#CCFF00] disabled:text-[#9A94BC] dark:disabled:text-[#555566] disabled:cursor-not-allowed hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] rounded-md transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </aside>
  );
};
