import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  GitBranch,
  Lock,
  Play,
  Shield,
  Sparkles,
  Swords,
  Unlock,
  X,
} from 'lucide-react';
import type { ConceptDetail, SubjectCurriculum, SubjectId } from '../../types/curriculum';
import type { ConceptMasteryEstimate } from '../../types/analytics';
import { useAuth } from '../../context/AuthContext';
import { LearningClient } from '../../services/learningClient';
import { AnalyticsClient } from '../../services/analyticsClient';
import { GamificationClient } from '../../services/gamificationClient';
import { AiToolsClient } from '../../services/aiToolsClient';
import { FormattedMathText } from '../common/FormattedMathText';
import { emitRewardToast } from '../common/LevelUpModal';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface KnowledgeTreeViewProps {
  onStartPractice?: (context: {
    subjectId: SubjectId;
    topicId?: string;
    conceptId?: string;
    title?: string;
  }) => void;
  onStartBossBattle?: (subjectId: SubjectId, chapterId: string, chapterTitle: string) => void;
}

interface TreeConceptNode {
  concept: ConceptDetail;
  chapterId: string;
  chapterTitle: string;
  chapterOrder: number;
  topicId: string;
  topicTitle: string;
  masteryScore: number;
  attemptsCount: number;
  status: 'locked' | 'unlocked' | 'in_progress' | 'mastered';
  unmetPrerequisites: string[];
}

export const KnowledgeTreeView: React.FC<KnowledgeTreeViewProps> = ({
  onStartPractice,
  onStartBossBattle,
}) => {
  const { isAuthenticated } = useAuth();
  const [subjects, setSubjects] = useState<SubjectCurriculum[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [masteryList, setMasteryList] = useState<ConceptMasteryEstimate[]>([]);
  const [defeatedBosses, setDefeatedBosses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<TreeConceptNode | null>(null);
  const closeSelectedNode = React.useCallback(() => setSelectedNode(null), []);
  const nodeDialogRef = useDialogA11y(Boolean(selectedNode), closeSelectedNode);
  const nodeTitleId = React.useId();

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const cur = await LearningClient.getCurriculum('all');
        if (active && Array.isArray(cur) && cur.length > 0) {
          setSubjects(cur);
        }
        if (isAuthenticated) {
          const [dash, gamSummary] = await Promise.all([
            AnalyticsClient.getDashboard().catch(() => null),
            GamificationClient.getSummary().catch(() => null),
          ]);
          if (active && dash?.masteryList) setMasteryList(dash.masteryList);
          if (active && gamSummary?.extras?.completedChapterBosses) {
            setDefeatedBosses(gamSummary.extras.completedChapterBosses);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const masteryMap = useMemo(() => {
    const map = new Map<string, ConceptMasteryEstimate>();
    for (const m of masteryList) {
      map.set(m.conceptId, m);
    }
    return map;
  }, [masteryList]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubject) || subjects[0],
    [subjects, selectedSubject]
  );

  const chapterGroups = useMemo(() => {
    if (!activeSubject) return [];

    // Flatten prior concepts in earlier chapters to gate downstream chapters cleanly
    const sortedChapters = [...activeSubject.chapters].sort((a, b) => a.sequenceOrder - b.sequenceOrder);
    const completedChapterIds = new Set<string>(defeatedBosses);

    return sortedChapters.map((chapter, chapIdx) => {
      const nodes: TreeConceptNode[] = [];
      const prevChapter = chapIdx > 0 ? sortedChapters[chapIdx - 1] : null;
      const prevChapterConcepts = prevChapter
        ? prevChapter.topics.flatMap((t) => t.subtopics.flatMap((st) => st.concepts))
        : [];
      const prevChapterAvgMastery =
        prevChapterConcepts.length > 0
          ? prevChapterConcepts.reduce(
              (sum, c) => sum + (masteryMap.get(c.id)?.masteryScore || 0),
              0
            ) / prevChapterConcepts.length
          : 100;

      for (const topic of chapter.topics) {
        for (const subtopic of topic.subtopics) {
          for (const concept of subtopic.concepts) {
            const m = masteryMap.get(concept.id);
            const score = m?.masteryScore || 0;
            const attemptsCount = m?.attemptsCount || 0;

            const unmetPrereqs: string[] = [];
            for (const prereq of concept.prerequisites || []) {
              const pm = masteryMap.get(prereq.id);
              if (!pm || pm.masteryScore < 50) {
                unmetPrereqs.push(prereq.title);
              }
            }

            // Chapter 1 entry nodes are always unlocked; later chapters unlock when either
            // explicit prerequisites meet >= 50% OR previous chapter reached >= 50% avg OR boss was defeated
            const chapterGateMet =
              chapIdx === 0 ||
              prevChapterAvgMastery >= 50 ||
              (prevChapter ? completedChapterIds.has(prevChapter.id) : false);

            if (!chapterGateMet && unmetPrereqs.length === 0 && prevChapter) {
              unmetPrereqs.push(`Chapter ${prevChapter.sequenceOrder}: ${prevChapter.title} (>= 50% mastery or Boss Victory)`);
            }

            let status: TreeConceptNode['status'];
            if (score >= 75) {
              status = 'mastered';
            } else if (attemptsCount > 0) {
              status = 'in_progress';
            } else if (unmetPrereqs.length === 0) {
              status = 'unlocked';
            } else {
              status = 'locked';
            }

            nodes.push({
              concept,
              chapterId: chapter.id,
              chapterTitle: chapter.title,
              chapterOrder: chapter.sequenceOrder,
              topicId: topic.id,
              topicTitle: topic.title,
              masteryScore: score,
              attemptsCount,
              status,
              unmetPrerequisites: unmetPrereqs,
            });
          }
        }
      }

      const unlockedCount = nodes.filter((n) => n.status !== 'locked').length;
      const masteredCount = nodes.filter((n) => n.status === 'mastered').length;

      return {
        chapter,
        nodes,
        unlockedCount,
        masteredCount,
        bossDefeated: completedChapterIds.has(chapter.id),
      };
    });
  }, [activeSubject, masteryMap, defeatedBosses]);

  const totals = useMemo(() => {
    const allNodes = chapterGroups.flatMap((g) => g.nodes);
    return {
      total: allNodes.length,
      unlocked: allNodes.filter((n) => n.status !== 'locked').length,
      mastered: allNodes.filter((n) => n.status === 'mastered').length,
    };
  }, [chapterGroups]);

  const handleSaveConceptFlashcard = async (node: TreeConceptNode) => {
    if (!isAuthenticated) {
      emitRewardToast({ title: 'Sign in required to save flashcards' });
      return;
    }
    try {
      await AiToolsClient.saveFlashcard({
        front: `Define & explain: ${node.concept.title}`,
        back: `${node.concept.formalDefinition}\n\nIntuition: ${node.concept.intuitiveExplanation}`,
        subjectId: selectedSubject,
        topicTitle: node.topicTitle,
        conceptId: node.concept.id,
        difficulty: 'intermediate',
      });
      emitRewardToast({
        title: 'Flashcard Saved',
        subtitle: `${node.concept.title} added to your Flashcard Arena.`,
      });
    } catch (err: any) {
      emitRewardToast({ title: err?.message || 'Failed to save flashcard' });
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 sm:p-6 elev-1 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
            <GitBranch className="w-4 h-4" />
            <span>Prerequisite Progression Tree</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-[var(--color-text-primary)]">
            Knowledge Tree
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] max-w-2xl">
            Master foundational nodes and defeat chapter-ending bosses to unlock advanced tiers across each subject curriculum.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-bold tabular-nums shrink-0">
          <div className="px-4 py-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] text-center">
            <div className="text-caption text-[var(--color-text-muted)] uppercase">Unlocked</div>
            <div className="text-lg font-black text-[var(--color-text-primary)]">
              {totals.unlocked} / {totals.total}
            </div>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] text-center">
            <div className="text-caption text-[var(--color-text-muted)] uppercase">Mastered</div>
            <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">
              {totals.mastered}
            </div>
          </div>
        </div>
      </div>

      {/* Subject Filter Bar */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {subjects.map((subj) => {
          const isActive = (activeSubject?.id || selectedSubject) === subj.id;
          return (
            <button
              key={subj.id}
              type="button"
              onClick={() => setSelectedSubject(subj.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                isActive
                  ? 'bg-[var(--color-accent)] border-[var(--color-accent)] text-white'
                  : 'bg-[var(--color-bg-surface)] border-[var(--color-border)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {subj.name}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[var(--color-bg-subtle)] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {chapterGroups.map(({ chapter, nodes, masteredCount, unlockedCount, bossDefeated }, idx) => (
            <div
              key={chapter.id}
              className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 space-y-4 elev-1"
            >
              {/* Chapter Tier Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)] tabular-nums">
                    Tier {idx + 1} · {unlockedCount}/{nodes.length} Unlocked · {masteredCount} Mastered
                  </div>
                  <h2 className="text-lg font-black text-[var(--color-text-primary)] font-display">
                    {chapter.title}
                  </h2>
                  <p className="text-xs text-[var(--color-text-secondary)]">{chapter.description}</p>
                </div>

                {onStartBossBattle && (
                  <button
                    type="button"
                    onClick={() => onStartBossBattle(selectedSubject, chapter.id, chapter.title)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer shrink-0 border ${
                      bossDefeated
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                    }`}
                  >
                    {bossDefeated ? <Shield className="w-4 h-4" /> : <Swords className="w-4 h-4" />}
                    <span>{bossDefeated ? 'Chapter Boss Defeated (Rematch)' : 'Chapter Boss Battle (+40 XP)'}</span>
                  </button>
                )}
              </div>

              {/* Concept Nodes Grid with Connector Hint */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {nodes.map((node) => {
                  const isLocked = node.status === 'locked';
                  const isMastered = node.status === 'mastered';
                  const isProgress = node.status === 'in_progress';

                  return (
                    <button
                      key={node.concept.id}
                      type="button"
                      onClick={() => setSelectedNode(node)}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                        isLocked
                          ? 'bg-[var(--color-bg-subtle)]/60 border-[var(--color-border)] opacity-75'
                          : isMastered
                          ? 'bg-emerald-500/5 border-emerald-500/40 hover:border-emerald-500'
                          : isProgress
                          ? 'bg-[var(--color-bg-surface)] border-[var(--color-accent)]/50 hover:border-[var(--color-accent)]'
                          : 'bg-[var(--color-bg-surface)] border-[var(--color-border)] hover:border-[var(--color-accent)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="text-caption font-bold text-[var(--color-text-muted)] truncate">
                            {node.topicTitle}
                          </div>
                          <h3 className="text-sm font-bold text-[var(--color-text-primary)] line-clamp-2">
                            {node.concept.title}
                          </h3>
                        </div>

                        <span className="shrink-0 mt-0.5">
                          {isLocked ? (
                            <Lock className="w-4 h-4 text-[var(--color-text-muted)]" />
                          ) : isMastered ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Unlock className="w-4 h-4 text-[var(--color-accent)]" />
                          )}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-caption font-semibold tabular-nums">
                          <span
                            className={
                              isLocked
                                ? 'text-[var(--color-text-muted)]'
                                : isMastered
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-[var(--color-accent)]'
                            }
                          >
                            {isLocked
                              ? 'Locked'
                              : isMastered
                              ? 'Mastered'
                              : isProgress
                              ? 'In Progress'
                              : 'Ready to Learn'}
                          </span>
                          <span className="font-mono text-[var(--color-text-secondary)]">
                            {node.masteryScore}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isMastered ? 'bg-emerald-500' : 'bg-[var(--color-accent)]'
                            }`}
                            style={{ width: `${Math.max(4, node.masteryScore)}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Node Inspector Modal */}
      {selectedNode && (
        <div
          className="fixed inset-0 z-[100] bg-scrim flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedNode(null);
          }}
        >
          <div
            ref={nodeDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={nodeTitleId}
            tabIndex={-1}
            className="w-full max-w-xl rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-6 elev-3 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
                  {selectedNode.chapterTitle} · {selectedNode.topicTitle}
                </div>
                <h2 id={nodeTitleId} className="text-xl font-black text-[var(--color-text-primary)] font-display">
                  {selectedNode.concept.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                aria-label="Close concept dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedNode.unmetPrerequisites.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Recommended Prerequisites Not Yet Mastered</span>
                </div>
                <p>Complete: {selectedNode.unmetPrerequisites.join(', ')}</p>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Formal Definition
              </div>
              <p className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                <FormattedMathText text={selectedNode.concept.formalDefinition} inline />
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--color-accent)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Intuitive Summary</span>
              </div>
              <p className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                <FormattedMathText text={selectedNode.concept.intuitiveExplanation} inline />
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => handleSaveConceptFlashcard(selectedNode)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-xs font-bold flex items-center gap-1.5 hover:bg-[var(--color-bg-subtle)] cursor-pointer"
              >
                <BookmarkPlus className="w-4 h-4 text-[var(--color-accent)]" />
                <span>Save Flashcard</span>
              </button>

              {onStartPractice && (
                <button
                  type="button"
                  onClick={() => {
                    const n = selectedNode;
                    setSelectedNode(null);
                    onStartPractice({
                      subjectId: selectedSubject,
                      topicId: n.topicId,
                      conceptId: n.concept.id,
                      title: `Knowledge Tree Drill: ${n.concept.title}`,
                    });
                  }}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Practice Concept</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
