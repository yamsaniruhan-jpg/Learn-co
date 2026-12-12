import React, { useEffect, useMemo, useState } from 'react';
import {
  Search, X, ArrowRight, Calculator, Terminal, Atom, FlaskConical, Dna, BookMarked,
  BrainCircuit, Clock, BookOpen, Target, Flame, GitBranch, Cpu, Sparkles, Compass,
  Calendar, Award, ShoppingBag, CornerDownLeft, Command,
} from 'lucide-react';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import { LearningClient } from '../../services/learningClient';

export interface SearchItem {
  id: string;
  title: string;
  category: string;
  tabId: string;
  context?: Record<string, any>;
  icon: React.ReactNode;
  detail?: string;
}

const SEARCH_ITEMS: SearchItem[] = [
  { id: 'math', title: 'Mathematics & calculus', category: 'Subject', tabId: 'learn', context: { subjectId: 'math' }, icon: <Calculator className="w-4 h-4" />, detail: 'Derivatives, integrals, linear algebra, optimisation' },
  { id: 'cs', title: 'Computer science & AI', category: 'Subject', tabId: 'learn', context: { subjectId: 'cs' }, icon: <Terminal className="w-4 h-4" />, detail: 'Gradient descent, transformers, data structures, complexity' },
  { id: 'physics', title: 'Physics', category: 'Subject', tabId: 'learn', context: { subjectId: 'physics' }, icon: <Atom className="w-4 h-4" />, detail: 'Mechanics, thermodynamics, electromagnetism, waves' },
  { id: 'chemistry', title: 'Chemistry', category: 'Subject', tabId: 'learn', context: { subjectId: 'chemistry' }, icon: <FlaskConical className="w-4 h-4" />, detail: 'Kinetics, stereochemistry, equilibrium, bonding' },
  { id: 'biology', title: 'Biology', category: 'Subject', tabId: 'learn', context: { subjectId: 'biology' }, icon: <Dna className="w-4 h-4" />, detail: 'Cellular respiration, genetics, signalling' },
  { id: 'english', title: 'English & linguistics', category: 'Subject', tabId: 'learn', context: { subjectId: 'english' }, icon: <BookMarked className="w-4 h-4" />, detail: 'Rhetoric, syntax, literary devices, etymology' },
  { id: 'data_science', title: 'Data science & applied AI', category: 'Subject', tabId: 'learn', context: { subjectId: 'data_science' }, icon: <BrainCircuit className="w-4 h-4" />, detail: 'Inference, regularisation, ROC-AUC, ML pipelines' },
  { id: 'ai-tutor', title: 'Ask the AI tutor', category: 'AI', tabId: 'copilot', icon: <Sparkles className="w-4 h-4" />, detail: 'Explain a concept, solve a doubt or review a photo' },
  { id: 'creator-studio', title: 'Creator Studio', category: 'AI', tabId: 'create', icon: <Sparkles className="w-4 h-4" />, detail: 'Turn PDFs and notes into summaries, flashcards and quizzes' },
  { id: 'practice-adaptive', title: 'Adaptive practice ladder', category: 'Practice', tabId: 'practice', icon: <Target className="w-4 h-4" />, detail: 'Five calibrated questions with hints and XP' },
  { id: 'practice-survival', title: 'Survival gauntlet', category: 'Practice', tabId: 'practice', context: { mode: 'survival' }, icon: <Flame className="w-4 h-4" />, detail: 'Sudden-death consecutive streak challenge' },
  { id: 'planner', title: 'Study planner', category: 'Tool', tabId: 'planner', icon: <Calendar className="w-4 h-4" />, detail: 'Weekly schedule, deadlines and study sessions' },
  { id: 'focus-timer', title: 'Focus timer', category: 'Tool', tabId: 'focus', icon: <Clock className="w-4 h-4" />, detail: 'Pomodoro sessions and soundscapes' },
  { id: 'saved', title: 'My library', category: 'Tool', tabId: 'saved', icon: <BookMarked className="w-4 h-4" />, detail: 'Saved notes, bookmarks and flashcards' },
  { id: 'concept-library', title: 'Concept library', category: 'Tool', tabId: 'concepts', icon: <BookOpen className="w-4 h-4" />, detail: 'Interactive textbooks and concept maps' },
  { id: 'knowledge-tree', title: 'Knowledge tree', category: 'Tool', tabId: 'knowledge-tree', icon: <GitBranch className="w-4 h-4" />, detail: 'Prerequisite paths and chapter challenges' },
  { id: 'ai-tools-studio', title: 'AI tools', category: 'AI', tabId: 'ai-tools', icon: <Cpu className="w-4 h-4" />, detail: 'Teacher, quiz maker, notes, revision and evaluator' },
  { id: 'mentor', title: 'Mentorship', category: 'Community', tabId: 'mentor', icon: <Compass className="w-4 h-4" />, detail: 'Find a mentor and book a live session' },
  { id: 'gamification-badges', title: 'Achievements & streaks', category: 'Progress', tabId: 'gamification', icon: <Award className="w-4 h-4" />, detail: 'XP, levels, missions and badges' },
  { id: 'marketplace', title: 'Course marketplace', category: 'Discover', tabId: 'marketplace', icon: <ShoppingBag className="w-4 h-4" />, detail: 'Browse and enrol in structured courses' },
];

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tabId: string, context?: any) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose, onNavigate }) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [lessons, setLessons] = useState<SearchItem[]>([]);
  const listboxId = React.useId();
  const resultsStatusId = React.useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (!isOpen || lessons.length > 0) return;
    let cancelled = false;
    LearningClient.getCurriculum()
      .then((subjects) => {
        if (cancelled) return;
        const entries: SearchItem[] = [];
        for (const subject of subjects) {
          for (const chapter of subject.chapters || []) {
            for (const topic of chapter.topics || []) {
              for (const subtopic of topic.subtopics || []) {
                for (const concept of subtopic.concepts || []) {
                  entries.push({
                    id: `lesson-${concept.id}`,
                    title: concept.title,
                    category: 'Lesson',
                    tabId: 'learn',
                    context: { subjectId: subject.id, conceptId: concept.id },
                    icon: <BookOpen className="w-4 h-4" />,
                    detail: `${subject.name} · ${chapter.title}`,
                  });
                }
              }
            }
          }
        }
        setLessons(entries);
      })
      .catch(() => setLessons([]));
    return () => { cancelled = true; };
  }, [isOpen, lessons.length]);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const matches = (item: SearchItem) =>
      item.title.toLowerCase().includes(normalized) ||
      item.detail?.toLowerCase().includes(normalized) ||
      item.category.toLowerCase().includes(normalized);
    if (!normalized) return SEARCH_ITEMS.slice(0, 10);
    const lessonMatches = lessons.filter(matches).slice(0, 30);
    const toolMatches = SEARCH_ITEMS.filter(matches);
    return [...lessonMatches, ...toolMatches].slice(0, 40);
  }, [query, lessons]);

  useEffect(() => setSelectedIndex(0), [query]);

  useEffect(() => {
    if (!isOpen) return;
    const selected = filteredItems[selectedIndex];
    if (!selected) return;
    const option = document.getElementById(`${listboxId}-${selected.id}`);
    option?.scrollIntoView?.({ block: 'nearest' });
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

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="overlay flex items-start justify-center pt-[10vh] px-4">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search LearnCo"
        tabIndex={-1}
        className="panel elev-3 relative w-full max-w-xl overflow-hidden z-10 animate-in"
      >
        <div className="search-head">
          <Search className="w-5 h-5" />
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-describedby={resultsStatusId}
            aria-activedescendant={filteredItems[selectedIndex] ? `${listboxId}-${filteredItems[selectedIndex].id}` : undefined}
            aria-label="Search lessons, subjects and tools"
            placeholder="Search lessons, subjects and tools…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="search-input"
          />
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close search"><X size={18} /></button>
        </div>

        <p id={resultsStatusId} role="status" aria-live="polite" className="sr-only">
          {filteredItems.length} result{filteredItems.length === 1 ? '' : 's'} available
        </p>

        <div id={listboxId} role="listbox" aria-label="Search results" className="search-results">
          <div className="search-caption">
            {query.trim() ? `${filteredItems.length} result${filteredItems.length === 1 ? '' : 's'}` : 'Jump to'}
            {query.trim() && filteredItems.some((item) => item.category === 'Lesson') && <span>Lessons open directly</span>}
          </div>
          {filteredItems.length === 0 ? (
            <div className="search-empty">
              <Search size={20} />
              <p>No matches for “{query}”.</p>
              <span>Try a concept name, a subject or a tool.</span>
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
                  onClick={() => { onNavigate(item.tabId, item.context); onClose(); }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={isSelected ? 'search-result is-selected' : 'search-result'}
                >
                  <span className="search-result-icon">{item.icon}</span>
                  <span className="search-result-copy">
                    <span><strong>{item.title}</strong><em>{item.category}</em></span>
                    {item.detail && <span>{item.detail}</span>}
                  </span>
                  {isSelected && <ArrowRight className="search-result-arrow" size={16} />}
                </button>
              );
            })
          )}
        </div>

        <div className="search-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> to navigate</span>
          <span><kbd><CornerDownLeft size={11} /></kbd> to open</span>
          <span className="search-foot-brand"><Command size={12} /> K</span>
        </div>
      </div>
    </div>
  );
};
