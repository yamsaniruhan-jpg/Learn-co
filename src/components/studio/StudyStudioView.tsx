import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Clapperboard,
  ClipboardCheck,
  Columns2,
  FolderOpen,
  Gamepad2,
  Headphones,
  Layers,
  ListChecks,
  Mic,
  Network,
  Timer,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { LanguageSwitcher } from '../layout/LanguageSwitcher';
import type { ArcadeCard, StudySet, StudySetItem } from '../../types/studyStudio';
import { StudySetsPanel, type StudioLaunchTarget } from './StudySetsPanel';
import { YouLearnWorkspacePanel } from './YouLearnWorkspacePanel';
import { MindMapCanvas } from './MindMapCanvas';
import { AudioRecapPanel } from './AudioRecapPanel';
import { LiveLecturePanel } from './LiveLecturePanel';
import { AdaptiveQuizPanel } from './AdaptiveQuizPanel';
import { PracticeExamPanel } from './PracticeExamPanel';
import { AestheticFlashcardsPanel } from './AestheticFlashcardsPanel';
import { EssayGraderPanel } from './EssayGraderPanel';
import { ExplainerPlayerPanel } from './ExplainerPlayerPanel';
import { StudyArcadePanel } from './StudyArcadePanel';

export type StudyStudioSubTab =
  | 'sets'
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

const VALID_TABS: readonly StudyStudioSubTab[] = [
  'sets',
  'workspace',
  'mindmap',
  'podcast',
  'lecture',
  'quiz',
  'exam',
  'flashcards',
  'essay',
  'explainer',
  'arcade',
];

function isValidTab(val?: string): val is StudyStudioSubTab {
  return Boolean(val && (VALID_TABS as readonly string[]).includes(val));
}

const SETS_STORAGE_KEY = 'learnco_study_sets_v1';

const STARTER_SETS: StudySet[] = [
  {
    id: 'starter-bio',
    title: 'Cell Biology & Respiration',
    subject: 'Biology',
    description: 'Core metabolic pathways from glycolysis through oxidative phosphorylation and organelle functions.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: new Date().toISOString(),
    items: [
      {
        id: 'bio-item-1',
        kind: 'note',
        title: 'Cellular Respiration Overview',
        content:
          'Cellular respiration converts glucose and oxygen into ATP across four stages. First, glycolysis in the cytoplasm splits one 6-carbon glucose into two 3-carbon pyruvate molecules, netting 2 ATP and 2 NADH without oxygen. Next, pyruvate oxidation inside the mitochondrial matrix turns each pyruvate into Acetyl-CoA, releasing CO2. Third, the citric acid (Krebs) cycle runs twice per glucose, generating NADH, FADH2, 2 ATP, and 4 CO2. Finally, oxidative phosphorylation along the inner mitochondrial membrane uses the electron transport chain and ATP synthase to harvest roughly 28 to 32 ATP while reducing oxygen to water.',
        addedAt: new Date().toISOString(),
      },
    ],
    cards: [
      { id: 'sb-1', term: 'Glycolysis', definition: 'Splits glucose into two pyruvate molecules in the cytoplasm, netting 2 ATP and 2 NADH.' },
      { id: 'sb-2', term: 'Krebs Cycle', definition: 'Mitochondrial matrix cycle that generates NADH, FADH2, 2 ATP, and 4 CO2 per glucose.' },
      { id: 'sb-3', term: 'ATP Synthase', definition: 'Membrane enzyme driven by a proton gradient to synthesize ATP during oxidative phosphorylation.' },
      { id: 'sb-4', term: 'Mitochondria', definition: 'Double-membrane organelle where pyruvate oxidation, Krebs cycle, and ETC occur.' },
      { id: 'sb-5', term: 'Oxygen Role', definition: 'Final electron acceptor at the end of the electron transport chain, forming water.' },
      { id: 'sb-6', term: 'Pyruvate Oxidation', definition: 'Converts 3-carbon pyruvate into Acetyl-CoA while releasing CO2 and producing NADH.' },
    ],
  },
  {
    id: 'starter-cs',
    title: 'Algorithms & Complexity',
    subject: 'Computer Science',
    description: 'Essential search, sorting, graph traversal, and Big-O complexity fundamentals.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
    items: [
      {
        id: 'cs-item-1',
        kind: 'note',
        title: 'Core Algorithms Summary',
        content:
          'Binary search halves a sorted search space each step for O(log n) lookup. Hash tables map keys via a hash function to buckets for average O(1) lookup, insertion, and deletion. Merge sort applies divide-and-conquer to achieve stable O(n log n) sorting. Breadth-first search (BFS) uses a queue to explore unweighted graphs level by level and guarantees shortest path in number of edges. Dijkstra finds shortest paths in weighted graphs with non-negative edges using a priority queue.',
        addedAt: new Date().toISOString(),
      },
    ],
    cards: [
      { id: 'sc-1', term: 'Binary Search', definition: 'Halves a sorted search space in O(log n) time.' },
      { id: 'sc-2', term: 'Hash Table', definition: 'Maps keys to buckets for average O(1) lookup.' },
      { id: 'sc-3', term: 'Merge Sort', definition: 'Divide-and-conquer stable sort running in O(n log n).' },
      { id: 'sc-4', term: 'BFS', definition: 'Explores graph nodes level by level using a queue.' },
      { id: 'sc-5', term: 'Dijkstra', definition: 'Shortest path algorithm for graphs with non-negative edge weights.' },
      { id: 'sc-6', term: 'Stack', definition: 'Last-in, first-out linear data structure.' },
    ],
  },
];

function loadSets(): StudySet[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SETS_STORAGE_KEY) || 'null');
    if (Array.isArray(raw) && raw.length > 0) return raw;
  } catch {
    // ignore storage errors
  }
  return STARTER_SETS;
}

function saveSets(sets: StudySet[]) {
  try {
    localStorage.setItem(SETS_STORAGE_KEY, JSON.stringify(sets.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}

const TABS: Array<{
  id: StudyStudioSubTab;
  labelKey: string;
  fallback: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'sets', labelKey: 'studio.tab.sets', fallback: 'Spaces', icon: FolderOpen },
  { id: 'workspace', labelKey: 'studio.tab.workspace', fallback: 'Split Tutor', icon: Columns2 },
  { id: 'mindmap', labelKey: 'studio.tab.mindmap', fallback: 'Mind Map', icon: Network },
  { id: 'flashcards', labelKey: 'studio.tab.flashcards', fallback: 'Flashcards', icon: Layers },
  { id: 'quiz', labelKey: 'studio.tab.quiz', fallback: 'Adaptive Quiz', icon: ListChecks },
  { id: 'exam', labelKey: 'studio.tab.exam', fallback: 'Practice Test', icon: Timer },
  { id: 'podcast', labelKey: 'studio.tab.podcast', fallback: 'Audio Recap', icon: Headphones },
  { id: 'lecture', labelKey: 'studio.tab.lecture', fallback: 'Live Lecture', icon: Mic },
  { id: 'explainer', labelKey: 'studio.tab.explainer', fallback: 'Explainer', icon: Clapperboard },
  { id: 'essay', labelKey: 'studio.tab.essay', fallback: 'Essay Grader', icon: ClipboardCheck },
  { id: 'arcade', labelKey: 'studio.tab.arcade', fallback: 'Arcade', icon: Gamepad2 },
];

interface StudyStudioViewProps {
  initialSubTab?: string;
  onChangeSubTab?: (tab: StudyStudioSubTab) => void;
  onOpenAuthModal?: () => void;
}

export const StudyStudioView: React.FC<StudyStudioViewProps> = ({
  initialSubTab,
  onChangeSubTab,
  onOpenAuthModal,
}) => {
  const { isAuthenticated } = useAuth();
  const { language, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<StudyStudioSubTab>(() =>
    isValidTab(initialSubTab) ? initialSubTab : 'sets'
  );
  const [sets, setSets] = useState<StudySet[]>(loadSets);
  const [activeSetId, setActiveSetId] = useState<string>(() => loadSets()[0]?.id || STARTER_SETS[0].id);
  const [podcastHandoff, setPodcastHandoff] = useState<{ title: string; text: string } | null>(null);
  const [arcadeHandoff, setArcadeHandoff] = useState<{ title: string; cards: ArcadeCard[] } | null>(null);

  useEffect(() => {
    if (isValidTab(initialSubTab) && initialSubTab !== activeTab) {
      setActiveTab(initialSubTab);
    }
  }, [initialSubTab]);

  const activeSet = useMemo(
    () => sets.find((s) => s.id === activeSetId) || sets[0],
    [sets, activeSetId]
  );

  const activeSetText = useMemo(() => {
    if (!activeSet) return '';
    return activeSet.items.map((item) => `## ${item.title}\n${item.content}`).join('\n\n');
  }, [activeSet]);

  const updateSets = (updater: (prev: StudySet[]) => StudySet[]) => {
    setSets((prev) => {
      const next = updater(prev);
      saveSets(next);
      return next;
    });
  };

  const selectTab = (tab: StudyStudioSubTab) => {
    setActiveTab(tab);
    onChangeSubTab?.(tab);
  };

  const handleCreateSet = (title: string, subject: string, description = ''): StudySet => {
    const now = new Date().toISOString();
    const created: StudySet = {
      id: `set_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      subject,
      description,
      items: [],
      cards: [],
      createdAt: now,
      updatedAt: now,
    };
    updateSets((prev) => [created, ...prev]);
    return created;
  };

  const handleDeleteSet = (id: string) => {
    updateSets((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) return prev;
      if (activeSetId === id) setActiveSetId(remaining[0].id);
      return remaining;
    });
  };

  const handleAddItem = (setId: string, item: StudySetItem) => {
    updateSets((prev) =>
      prev.map((s) =>
        s.id === setId
          ? { ...s, items: [item, ...s.items], updatedAt: new Date().toISOString() }
          : s
      )
    );
  };

  const handleRemoveItem = (setId: string, itemId: string) => {
    updateSets((prev) =>
      prev.map((s) =>
        s.id === setId
          ? { ...s, items: s.items.filter((i) => i.id !== itemId), updatedAt: new Date().toISOString() }
          : s
      )
    );
  };

  const handleSaveCardsToSet = (setId: string, cards: ArcadeCard[]) => {
    updateSets((prev) =>
      prev.map((s) =>
        s.id === setId ? { ...s, cards, updatedAt: new Date().toISOString() } : s
      )
    );
  };

  const handleLaunchTool = (target: StudioLaunchTarget, set: StudySet) => {
    setActiveSetId(set.id);
    const combined = set.items.map((item) => `## ${item.title}\n${item.content}`).join('\n\n');
    if (target === 'podcast') {
      setPodcastHandoff({ title: set.title, text: combined });
    }
    if (target === 'arcade' && set.cards.length >= 2) {
      setArcadeHandoff({ title: set.title, cards: set.cards });
    }
    selectTab(target);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10">
      {/* Header — clean airy editorial tone */}
      <header className="rounded-3xl bg-surface border border-line p-5 sm:p-7 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-medium text-brand-text">{t('studio.kicker', 'Study Studio')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('studio.subtitle', 'All-in-one course workspace in your language')}</span>
            <span aria-hidden="true">·</span>
            <span>{language.nativeName}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink text-balance leading-tight">
            {t('studio.heroTitle', 'Turn every file, video, and lecture into active mastery')}
          </h1>
          {activeSet && (
            <p className="text-xs text-ink-soft tabular-nums">
              {t('common.activeSet', 'Active Study Set')}: <span className="font-medium text-ink">{activeSet.title}</span>
              {' · '}
              {activeSet.items.length} source{activeSet.items.length === 1 ? '' : 's'}
              {' · '}
              {activeSet.cards.length} flashcards
            </p>
          )}
        </div>
        <LanguageSwitcher />
      </header>

      {/* Segmented Tool Navigation with sliding active pill */}
      <nav
        role="tablist"
        aria-label="Study Studio tools"
        className="flex items-center gap-1 p-1 rounded-2xl bg-subtle border border-line overflow-x-auto scrollbar-hide"
      >
        {TABS.map(({ id, labelKey, fallback, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => selectTab(id)}
              className={`relative min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-ink'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="studio-active-tab"
                  aria-hidden="true"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-surface shadow-sm"
                />
              )}
              <Icon className="relative z-10 w-4 h-4 shrink-0" />
              <span className="relative z-10">{t(labelKey, fallback)}</span>
            </button>
          );
        })}
      </nav>

      {/* Guest notice banner when not signed in */}
      {!isAuthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-tint border border-brand/20 px-4 py-3 text-xs text-ink">
          <span className="leading-relaxed">
            {t(
              'studio.guestBanner',
              'Study Sets, Flashcards, and Study Arcade work offline immediately. Sign in to run AI Audio Recap, Live Lecture transcription, Adaptive Quiz, Practice Tests, Essay Grading, Explainer Videos, and URL/YouTube import.'
            )}
          </span>
          {onOpenAuthModal && (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-action hover:bg-action-hover text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('topbar.signIn', 'Sign in')}
            </button>
          )}
        </div>
      )}

      {/* Active Tool Panel */}
      <motion.div
        key={activeTab}
        role="tabpanel"
        initial={{ opacity: 0, y: 10, scale: 0.994 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        {activeTab === 'sets' && (
          <StudySetsPanel
            sets={sets}
            activeSetId={activeSetId}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
            onSelectSet={setActiveSetId}
            onCreateSet={handleCreateSet}
            onDeleteSet={handleDeleteSet}
            onAddItem={handleAddItem}
            onRemoveItem={handleRemoveItem}
            onLaunchTool={handleLaunchTool}
          />
        )}

        {activeTab === 'workspace' && (
          <YouLearnWorkspacePanel
            studySet={activeSet}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
            onLaunchTab={(tab) => selectTab(tab)}
          />
        )}

        {activeTab === 'mindmap' && (
          <div className="rounded-2xl bg-surface border border-line p-5 sm:p-6">
            <MindMapCanvas
              studySet={activeSet}
              sourceText={activeSetText}
              isAuthenticated={isAuthenticated}
              onRequireAuth={onOpenAuthModal}
              onAskAboutNode={() => selectTab('workspace')}
            />
          </div>
        )}

        {activeTab === 'flashcards' && (
          <AestheticFlashcardsPanel
            deckTitle={activeSet?.title || 'Active Study Deck'}
            initialCards={activeSet?.cards}
            sourceText={activeSetText}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
            onSaveCards={(cards) => {
              if (activeSet) handleSaveCardsToSet(activeSet.id, cards);
            }}
            onSendToArcade={(title, cards) => {
              setArcadeHandoff({ title, cards });
              selectTab('arcade');
            }}
          />
        )}

        {activeTab === 'quiz' && (
          <AdaptiveQuizPanel
            initialTitle={activeSet?.title}
            initialText={activeSetText}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
          />
        )}

        {activeTab === 'exam' && (
          <PracticeExamPanel
            initialTitle={activeSet?.title}
            initialText={activeSetText}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
          />
        )}

        {activeTab === 'podcast' && (
          <AudioRecapPanel
            initialTitle={podcastHandoff?.title || activeSet?.title}
            initialText={podcastHandoff?.text || activeSetText}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
          />
        )}

        {activeTab === 'lecture' && (
          <LiveLecturePanel
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
            onSendToPodcast={(title, text) => {
              setPodcastHandoff({ title, text });
              selectTab('podcast');
            }}
            onSendToArcade={(title, cards) => {
              setArcadeHandoff({ title, cards });
              selectTab('arcade');
            }}
          />
        )}

        {activeTab === 'explainer' && (
          <ExplainerPlayerPanel
            initialTopic={activeSet?.title}
            initialContext={activeSetText}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
          />
        )}

        {activeTab === 'essay' && (
          <EssayGraderPanel
            initialText={activeSetText}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
          />
        )}

        {activeTab === 'arcade' && (
          <StudyArcadePanel
            incomingDeck={arcadeHandoff}
            initialTitle={activeSet?.title}
            initialNotes={activeSetText}
            isAuthenticated={isAuthenticated}
            onRequireAuth={onOpenAuthModal}
          />
        )}
      </motion.div>
    </div>
  );
};
