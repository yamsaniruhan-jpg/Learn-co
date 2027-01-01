import React, { useMemo, useState } from 'react';
import {
  Loader2,
  MessageSquare,
  Minus,
  Network,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type { MindMapData, MindMapNode, StudySet } from '../../types/studyStudio';

interface MindMapCanvasProps {
  studySet?: StudySet | null;
  sourceText: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
  onAskAboutNode?: (topic: string) => void;
  compact?: boolean;
}

function buildLocalPreviewMap(studySet?: StudySet | null): MindMapData | null {
  if (!studySet) return null;
  const nodes: MindMapNode[] = [
    {
      id: 'root',
      label: studySet.title.slice(0, 42),
      detail: studySet.description || `${studySet.subject} study space with ${studySet.items.length} source(s) and ${studySet.cards.length} flashcard(s).`,
      level: 0,
    },
  ];

  // Add real sources as level-1 branches (max 3)
  studySet.items.slice(0, 3).forEach((item, idx) => {
    const branchId = `src_${idx}`;
    nodes.push({
      id: branchId,
      label: item.title.slice(0, 36),
      detail: item.content.slice(0, 140),
      level: 1,
      parentId: 'root',
    });
  });

  // Add real flashcards grouped as concept branches/leaves
  if (studySet.cards.length > 0) {
    const cardsBranchId = 'branch_cards';
    nodes.push({
      id: cardsBranchId,
      label: 'Key Concepts',
      detail: `${studySet.cards.length} core concepts saved in this space.`,
      level: 1,
      parentId: 'root',
    });
    studySet.cards.slice(0, 6).forEach((card, idx) => {
      nodes.push({
        id: `leaf_${idx}`,
        label: card.term.slice(0, 32),
        detail: card.definition.slice(0, 140),
        level: 2,
        parentId: idx < 3 && studySet.items.length > 0 ? 'src_0' : cardsBranchId,
      });
    });
  }

  return nodes.length >= 2 ? { title: studySet.title, nodes } : null;
}

interface PositionedNode extends MindMapNode {
  x: number;
  y: number;
}

function layoutMindMap(nodes: MindMapNode[]): {
  placed: PositionedNode[];
  edges: Array<{ from: PositionedNode; to: PositionedNode }>;
  width: number;
  height: number;
} {
  const root = nodes.find((n) => n.level === 0) || nodes[0];
  if (!root) return { placed: [], edges: [], width: 920, height: 520 };

  const branches = nodes.filter((n) => n.level === 1 && n.id !== root.id);
  const leavesByParent = new Map<string, MindMapNode[]>();
  for (const n of nodes) {
    if (n.level === 2 && n.parentId) {
      const list = leavesByParent.get(n.parentId) || [];
      list.push(n);
      leavesByParent.set(n.parentId, list);
    }
  }

  // Compute vertical slots so leaf clusters never collide
  const colX = { root: 130, branch: 430, leaf: 740 };
  const rowGap = 76;
  const placed: PositionedNode[] = [];
  const map = new Map<string, PositionedNode>();

  let cursorY = 64;
  const branchCenters: number[] = [];

  for (const branch of branches) {
    const kids = leavesByParent.get(branch.id) || [];
    const span = Math.max(1, kids.length);
    const startY = cursorY;
    const endY = startY + (span - 1) * rowGap;
    const branchY = (startY + endY) / 2;
    branchCenters.push(branchY);

    const bNode: PositionedNode = { ...branch, x: colX.branch, y: branchY };
    placed.push(bNode);
    map.set(bNode.id, bNode);

    kids.forEach((leaf, idx) => {
      const lNode: PositionedNode = { ...leaf, x: colX.leaf, y: startY + idx * rowGap };
      placed.push(lNode);
      map.set(lNode.id, lNode);
    });

    cursorY = endY + rowGap + 24;
  }

  const rootY =
    branchCenters.length > 0
      ? (Math.min(...branchCenters) + Math.max(...branchCenters)) / 2
      : 220;
  const rNode: PositionedNode = { ...root, x: colX.root, y: rootY };
  placed.unshift(rNode);
  map.set(rNode.id, rNode);

  const edges: Array<{ from: PositionedNode; to: PositionedNode }> = [];
  for (const node of placed) {
    if (node.parentId && map.has(node.parentId)) {
      edges.push({ from: map.get(node.parentId)!, to: node });
    } else if (node.id !== rNode.id && node.level === 1) {
      edges.push({ from: rNode, to: node });
    }
  }

  return {
    placed,
    edges,
    width: 920,
    height: Math.max(360, cursorY + 20),
  };
}

export const MindMapCanvas: React.FC<MindMapCanvasProps> = ({
  studySet,
  sourceText,
  isAuthenticated,
  onRequireAuth,
  onAskAboutNode,
  compact = false,
}) => {
  const { language, t } = useLanguage();
  const [aiMap, setAiMap] = useState<MindMapData | null>(null);
  const [selectedId, setSelectedId] = useState<string>('root');
  const [zoom, setZoom] = useState<number>(compact ? 0.85 : 1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewMap = useMemo(() => buildLocalPreviewMap(studySet), [studySet]);
  const activeMap = aiMap || previewMap;
  const layout = useMemo(
    () => (activeMap ? layoutMindMap(activeMap.nodes) : null),
    [activeMap]
  );

  const selectedNode = useMemo(
    () => activeMap?.nodes.find((n) => n.id === selectedId) || activeMap?.nodes[0] || null,
    [activeMap, selectedId]
  );

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    const text = sourceText.trim();
    if (text.length < 30) {
      setError('Add notes or sources to your active Space first to build an AI concept map.');
      return;
    }
    setError(null);
    setIsGenerating(true);
    try {
      const res = await StudyStudioClient.generateMindMap({
        title: studySet?.title || 'Concept Map',
        content: text,
        language: language.name,
      });
      setAiMap(res.mindMap);
      setSelectedId('root');
    } catch (err: any) {
      setError(err?.message || 'Could not generate mind map.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs text-ink-muted tabular-nums">
            {activeMap ? `${activeMap.nodes.length} nodes` : 'Empty canvas'}
            {' · '}
            {aiMap ? `AI concept map (${language.nativeName})` : 'Live structure preview'}
          </div>
          <h3 className={compact ? 'text-sm font-semibold text-ink' : 'text-lg font-semibold text-ink'}>
            {activeMap?.title || t('studio.tab.mindmap', 'Mind Map')}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-line bg-subtle p-0.5">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}
              className="w-7 h-7 rounded-md hover:bg-surface text-ink flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono text-ink-soft px-1.5 tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
              className="w-7 h-7 rounded-md hover:bg-surface text-ink flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset zoom"
              onClick={() => setZoom(compact ? 0.85 : 1)}
              className="w-7 h-7 rounded-md hover:bg-surface text-ink flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Mapping...
              </>
            ) : (
              <>
                <Network className="w-3.5 h-3.5" />
                {aiMap ? 'Regenerate AI Map' : 'Generate AI Mind Map'}
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {!layout ? (
        <div className="rounded-2xl bg-surface border border-line p-10 text-center space-y-2">
          <Network className="w-8 h-8 text-brand-text mx-auto" />
          <p className="text-sm font-medium text-ink">No concepts to map yet</p>
          <p className="text-xs text-ink-soft max-w-sm mx-auto">
            Add notes, files, or a YouTube link to your active Space to visualize how every concept connects.
          </p>
        </div>
      ) : (
        <div className={compact ? 'space-y-3' : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'}>
          {/* Interactive Graph Viewport */}
          <div
            className={`${compact ? 'h-[360px]' : 'lg:col-span-8 h-[480px]'} rounded-2xl border border-line bg-canvas/70 overflow-auto p-3`}
          >
            <svg
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              style={{
                width: `${layout.width * zoom}px`,
                height: `${layout.height * zoom}px`,
                minWidth: compact ? '560px' : '640px',
              }}
              role="img"
              aria-label={`Mind map for ${activeMap?.title}`}
              className="block"
            >
              {/* Curved branch connectors */}
              <g fill="none" stroke="var(--line-strong)" strokeWidth="1.75">
                {layout.edges.map((edge, idx) => {
                  const x1 = edge.from.x + 86;
                  const y1 = edge.from.y;
                  const x2 = edge.to.x - 86;
                  const y2 = edge.to.y;
                  const cx = (x1 + x2) / 2;
                  return (
                    <path
                      key={idx}
                      d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                    />
                  );
                })}
              </g>

              {/* Clickable nodes */}
              {layout.placed.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                const w = node.level === 0 ? 180 : 172;
                const h = node.level === 0 ? 54 : 46;
                const fill =
                  node.level === 0
                    ? 'var(--action)'
                    : isSelected
                      ? 'var(--tint)'
                      : 'var(--surface)';
                const stroke =
                  node.level === 0
                    ? 'var(--action)'
                    : isSelected
                      ? 'var(--brand)'
                      : 'var(--line-strong)';
                const textFill = node.level === 0 ? '#FFFFFF' : 'var(--ink)';

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x - w / 2}, ${node.y - h / 2})`}
                    onClick={() => setSelectedId(node.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(node.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <rect
                      width={w}
                      height={h}
                      rx={12}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? 2 : 1.25}
                    />
                    <text
                      x={w / 2}
                      y={h / 2 + 4}
                      textAnchor="middle"
                      fill={textFill}
                      fontSize={node.level === 0 ? 12.5 : 11.5}
                      fontWeight={node.level === 2 ? 500 : 600}
                    >
                      {node.label.length > 22 ? `${node.label.slice(0, 21)}…` : node.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Node Detail Inspector */}
          <aside className={`${compact ? '' : 'lg:col-span-4'} rounded-2xl bg-surface border border-line p-4 space-y-3`}>
            {selectedNode && (
              <>
                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-brand-text">
                    {selectedNode.level === 0
                      ? 'Core topic'
                      : selectedNode.level === 1
                        ? 'Major branch'
                        : 'Supporting concept'}
                  </div>
                  <h4 className="text-base font-semibold text-ink">{selectedNode.label}</h4>
                </div>
                <p className="text-xs text-ink-soft leading-relaxed">
                  {selectedNode.detail || 'Select a node on the graph to explore how it links to the rest of your Space.'}
                </p>
                {onAskAboutNode && (
                  <button
                    type="button"
                    onClick={() => onAskAboutNode(`Explain "${selectedNode.label}" and how it connects to ${activeMap?.title || 'this topic'}.`)}
                    className="w-full min-h-[38px] px-3.5 py-2 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-ink flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Ask Tutor about this
                  </button>
                )}
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
