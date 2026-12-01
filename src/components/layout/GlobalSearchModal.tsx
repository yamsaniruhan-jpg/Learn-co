import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';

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
    id: 'concept-library',
    title: 'STEM Concept Library & Interactive Textbooks',
    category: 'Tool',
    tabId: 'concepts',
    icon: <BookOpen className="w-4 h-4 text-[#6C5CE7] dark:text-[#C4B5FD]" />,
    detail: 'Curated textbooks, calculus derivations, algorithms, and AI synthesis documents',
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

  const filteredItems = SEARCH_ITEMS.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.detail?.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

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
      } else if (e.key === 'Escape') {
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
      <div className="relative w-full max-w-xl bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#2D2A4A] dark:border-[#3A3A4A] shadow-[0_8px_0_#0B0914] dark:shadow-[0_8px_0_#000000] overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b-2 border-[#EAE5FC] dark:border-[#24242E] gap-3">
          <Search className="w-5 h-5 text-[#48436E] dark:text-[#B8B8C6] shrink-0" />
          <input
            autoFocus
            type="text"
            placeholder="Search STEM tracks, practice ladders, AI tools, or study planner... (⌘K)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-sm font-bold text-[#191536] dark:text-[#FFFFFF] placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none min-h-[38px]"
          />
          <kbd className="hidden sm:inline-block px-2.5 py-1 text-[10px] font-mono font-extrabold text-[#48436E] dark:text-[#B8B8C6] bg-[#EAE5FC] dark:bg-[#18181F] rounded-lg border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 divide-y-2 divide-[#F3F0FF] dark:divide-[#1D1D26]">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs font-semibold text-[#48436E] dark:text-[#B8B8C6]">
              No matching modules or concepts found for "{query}".
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.tabId, item.context);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#ECE8FF] dark:bg-[#1E193A] text-[#191536] dark:text-[#FFFFFF]'
                      : 'hover:bg-[#F3F0FF] dark:hover:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-[#FFFFFF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs sm:text-sm font-extrabold truncate">{item.title}</p>
                        <span className="text-[10px] px-2 py-0.5 rounded-md font-extrabold bg-[#EAE5FC] dark:bg-[#24242E] text-[#48436E] dark:text-[#B8B8C6]">
                          {item.category}
                        </span>
                      </div>
                      {item.detail && (
                        <p className="text-[11px] font-medium text-[#48436E] dark:text-[#B8B8C6] truncate mt-0.5">
                          {item.detail}
                        </p>
                      )}
                    </div>
                  </div>
                  {isSelected && (
                    <ArrowRight className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0 ml-2" />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2.5 bg-[#EAE5FC] dark:bg-[#18181F] border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] flex justify-between items-center text-[11px] font-bold text-[#48436E] dark:text-[#B8B8C6]">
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
