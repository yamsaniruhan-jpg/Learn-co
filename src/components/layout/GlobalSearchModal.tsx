import React, { useMemo, useState, useEffect } from 'react';
import {
  Search,
  BookOpen,
  Target,
  Sparkles,
  Compass,
  Calendar,
  Award,
  ArrowRight,
  Calculator,
  Terminal,
  Atom,
  FlaskConical,
  Dna,
  BookMarked,
  BrainCircuit,
  Clock,
  ShoppingBag,
  X,
  Cpu,
  GitBranch,
  Flame,
} from 'lucide-react';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tabId: string, context?: any) => void;
  onSelectConcept?: (conceptId: string) => void;
}

interface SearchItem {
  id: string;
  title: string;
  category: 'Subject' | 'Practice' | 'Tool' | 'Concept' | 'Action';
  tabId: string;
  context?: any;
  icon: React.ReactNode;
  detail?: string;
}

const SEARCH_ITEMS: SearchItem[] = [
  {
    id: 'math',
    title: 'Mathematics & Calculus Track',
    category: 'Subject',
    tabId: 'learn',
    context: { subjectId: 'math' },
    icon: <Calculator className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />,
    detail: 'Derivatives, Integrals, Linear Algebra, Optimization',
  },
  {
    id: 'cs',
    title: 'Computer Science & AI Track',
    category: 'Subject',
    tabId: 'learn',
    context: { subjectId: 'cs' },
    icon: <Terminal className="w-4 h-4 text-[#D97706] dark:text-[#FCD34D]" />,
    detail: 'Gradient Descent, Transformers, Data Structures, Complexity',
  },
  {
    id: 'physics',
    title: 'Physics & Classical Mechanics Track',
    category: 'Subject',
    tabId: 'learn',
    context: { subjectId: 'physics' },
    icon: <Atom className="w-4 h-4 text-[#0E4A8A] dark:text-[#93C5FD]" />,
    detail: 'Work-Energy, Thermodynamics, Electromagnetism, Quantum',
  },
  {
    id: 'chemistry',
    title: 'Chemistry & Molecular Dynamics Track',
    category: 'Subject',
    tabId: 'learn',
    context: { subjectId: 'chemistry' },
    icon: <FlaskConical className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7]" />,
    detail: 'Reaction Kinetics, SN1/SN2 Stereochemistry, Equilibrium',
  },
  {
    id: 'biology',
    title: 'Biology & Genetics Track',
    category: 'Subject',
    tabId: 'learn',
    context: { subjectId: 'biology' },
    icon: <Dna className="w-4 h-4 text-[#C62828] dark:text-[#FCA5A5]" />,
    detail: 'Cellular Respiration, CRISPR Gene Editing, Signal Pathways',
  },
  {
    id: 'english',
    title: 'English & Linguistics Track',
    category: 'Subject',
    tabId: 'learn',
    context: { subjectId: 'english' },
    icon: <BookMarked className="w-4 h-4 text-[#6C5CE7] dark:text-[#C4B5FD]" />,
    detail: 'Rhetoric, Syntactic Parallelism, Literary Tropes, Etymology',
  },
  {
    id: 'data_science',
    title: 'Data Science & Applied AI Track',
    category: 'Subject',
    tabId: 'learn',
    context: { subjectId: 'data_science' },
    icon: <BrainCircuit className="w-4 h-4 text-[#0E4A8A] dark:text-[#6EE7B7]" />,
    detail: 'Statistical Inference, L1/L2 Regularization, ROC-AUC, ML Pipelines',
  },
  {
    id: 'focus-timer',
    title: 'Zen Focus Timer & Focus Pulse (+XP)',
    category: 'Tool',
    tabId: 'focus',
    icon: <Clock className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />,
    detail: 'Calibrated Pomodoro sprints, binaural 40Hz audio, focus pulse XP & scratchpad',
  },
  {
    id: 'user-guide-item',
    title: 'User Guide & Daily Quota Limits Manual',
    category: 'Tool',
    tabId: 'user-guide',
    icon: <BookOpen className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />,
    detail: 'Complete guide: Creator Studio (3/day), Gemini (25/day), Practice (25/day), 12 feature walkthroughs & workflows',
  },
  {
    id: 'practice-adaptive',
    title: 'Launch 5-Question Adaptive Practice Ladder',
    category: 'Practice',
    tabId: 'practice',
    icon: <Target className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7]" />,
    detail: 'Calibrated diagnostic ladder with progressive hints & XP',
  },
  {
    id: 'practice-survival',
    title: 'Survival Mode Gauntlet',
    category: 'Practice',
    tabId: 'practice',
    context: { mode: 'survival' },
    icon: <Flame className="w-4 h-4 text-[#C62828] dark:text-[#FCA5A5]" />,
    detail: 'Sudden-death consecutive streak challenge with escalating difficulty',
  },
  {
    id: 'concept-library',
    title: 'STEM Concept Library & Interactive Textbooks',
    category: 'Tool',
    tabId: 'concepts',
    icon: <BookOpen className="w-4 h-4 text-[#6C5CE7] dark:text-[#C4B5FD]" />,
    detail: 'Curated textbooks, calculus derivations, algorithms, and AI synthesis documents',
  },
  {
    id: 'knowledge-tree-item',
    title: 'Knowledge Tree & Chapter Boss Battles',
    category: 'Tool',
    tabId: 'knowledge-tree',
    icon: <GitBranch className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7]" />,
    detail: 'Prerequisite-gated concept mastery roadmap and end-of-chapter boss challenges',
  },
  {
    id: 'ai-tools-studio',
    title: 'AI Tools Studio (Teacher, Doubts, Quiz, Notes, Revision, Evaluator)',
    category: 'Tool',
    tabId: 'ai-tools',
    icon: <Cpu className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />,
    detail: 'Dedicated AI tools with Beginner, Intermediate, and Advanced difficulty modes',
  },
  {
    id: 'saved-flashcard-arena',
    title: 'Flashcard Arena & Saved Study Notes',
    category: 'Tool',
    tabId: 'saved',
    icon: <BookMarked className="w-4 h-4 text-[#6C5CE7] dark:text-[#C4B5FD]" />,
    detail: 'Spaced-repetition flashcards and saved AI-generated study notes',
  },
  {
    id: 'creator-studio',
    title: 'AI Creator Studio (PDF & Notes to Flashcards/Quizzes)',
    category: 'Tool',
    tabId: 'create',
    icon: <Sparkles className="w-4 h-4 text-[#D97706] dark:text-[#FCD34D]" />,
    detail: 'Upload course notes, syllabus, or research papers',
  },
  {
    id: 'copilot-socratic',
    title: 'Omni Socratic AI Copilot',
    category: 'Tool',
    tabId: 'copilot',
    icon: <Sparkles className="w-4 h-4 text-[#6C5CE7] dark:text-[#C4B5FD]" />,
    detail: 'Interactive first-principles tutor and step-by-step solver',
  },
  {
    id: 'ami-intelligence-suite',
    title: 'AMI Intelligence Suite (Live Voice, Agents, Research & Vault)',
    category: 'Tool',
    tabId: 'ami',
    icon: <Sparkles className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />,
    detail: 'Live voice & webcam vision, 11 agents, web research, memory vault, workflows & scenario sim',
  },
  {
    id: 'mentor-diag',
    title: 'Personal Mentor & Ebbinghaus Retention Forecast',
    category: 'Tool',
    tabId: 'mentor',
    icon: <Compass className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7]" />,
    detail: 'Cognitive gap analysis & weekly study prescriptions',
  },
  {
    id: 'study-planner',
    title: 'Study Timetable & Planner',
    category: 'Tool',
    tabId: 'planner',
    icon: <Calendar className="w-4 h-4 text-[#0E4A8A] dark:text-[#93C5FD]" />,
    detail: 'Manage weekly study sessions and exam preparation schedule',
  },
  {
    id: 'gamification-badges',
    title: 'XP Economy, Streaks & Leaderboard',
    category: 'Tool',
    tabId: 'gamification',
    icon: <Award className="w-4 h-4 text-[#D97706] dark:text-[#FCD34D]" />,
    detail: 'View tier progression, unlocked badges, and daily study streak',
  },
  {
    id: 'marketplace-courses',
    title: 'Course Marketplace & Structured Modules',
    category: 'Tool',
    tabId: 'marketplace',
    icon: <ShoppingBag className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />,
    detail: 'Search curated courses by subject, difficulty, and rating',
  },
];

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const listboxId = React.useId();
  const resultsStatusId = React.useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return SEARCH_ITEMS;
    return SEARCH_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(normalized) ||
        item.detail?.toLowerCase().includes(normalized) ||
        item.category.toLowerCase().includes(normalized)
    );
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const selected = filteredItems[selectedIndex];
    if (!selected) return;
    const option = document.getElementById(`${listboxId}-${selected.id}`);
    if (option && typeof option.scrollIntoView === 'function') {
      option.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, listboxId, filteredItems, selectedIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
      } else if (e.key === 'Enter' && filteredItems[selectedIndex]) {
        e.preventDefault();
        const selected = filteredItems[selectedIndex];
        onNavigate(selected.tabId, selected.context);
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, onNavigate, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4">
      {/* 100% Solid Opaque Backdrop */}
      <div
        className="fixed inset-0 bg-[#16132A] dark:bg-[#050507]"
        onClick={onClose}
      />

      {/* Palette Container */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search LearnCo"
        tabIndex={-1}
        className="relative w-full max-w-xl bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl border border-[#D9D5F0] dark:border-[#3A3A4A] elev-3 overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b-2 border-[#ECECF6] dark:border-[#23232D] gap-3">
          <Search className="w-5 h-5 text-[#48436E] dark:text-[#B8B8C6] shrink-0" />
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-describedby={resultsStatusId}
            aria-activedescendant={
              filteredItems[selectedIndex] ? `${listboxId}-${filteredItems[selectedIndex].id}` : undefined
            }
            aria-label="Search STEM tracks, practice ladders, AI tools, or study planner"
            placeholder="Search STEM tracks, practice ladders, AI tools, or study planner... (⌘K)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-sm font-bold text-[#191536] dark:text-[#FFFFFF] placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none min-h-[38px]"
          />
          <kbd className="hidden sm:inline-block px-2.5 py-1 text-[10px] font-mono font-extrabold text-[#48436E] dark:text-[#B8B8C6] bg-[#ECECF6] dark:bg-[#1B1B22] rounded-lg border border-[#E4E2F2] dark:border-[#2A2A36]">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="sm:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#ECECF6] dark:hover:bg-[#1B1B22] cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Results List */}
        <p id={resultsStatusId} role="status" aria-live="polite" className="sr-only">
          {filteredItems.length} result{filteredItems.length === 1 ? '' : 's'} available
        </p>
        <div
          id={listboxId}
          role="listbox"
          aria-label="Search results"
          className="max-h-80 overflow-y-auto p-2 divide-y-2 divide-[#F5F5FB] dark:divide-[#1D1D26]"
        >
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs font-semibold text-[#48436E] dark:text-[#B8B8C6]">
              No matching modules or concepts found for "{query}".
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  id={`${listboxId}-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={-1}
                  onClick={() => {
                    onNavigate(item.tabId, item.context);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#EDEDF8] dark:bg-[#1E193A] text-[#191536] dark:text-[#FFFFFF]'
                      : 'hover:bg-[#F5F5FB] dark:hover:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="p-2 rounded-lg bg-[#FFFFFF] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] shrink-0">
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-extrabold truncate">{item.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md font-extrabold bg-[#ECECF6] dark:bg-[#23232D] text-[#48436E] dark:text-[#B8B8C6]">
                          {item.category}
                        </span>
                      </span>
                      {item.detail && (
                        <span className="block text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] truncate mt-0.5">
                          {item.detail}
                        </span>
                      )}
                    </span>
                  </span>
                  {isSelected && (
                    <ArrowRight className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0 ml-2" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2.5 bg-[#ECECF6] dark:bg-[#1B1B22] border-t-2 border-[#E4E2F2] dark:border-[#2A2A36] flex justify-between items-center text-[11px] font-bold text-[#48436E] dark:text-[#B8B8C6]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
          </div>
          <span>LearnCo Omni Search</span>
        </div>
      </div>
    </div>
  );
};
