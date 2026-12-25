import React, { useState } from 'react';
import { MindMapContent, MindMapNode } from '../../types/creator';
import {
  Network,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Info,
  Maximize2,
  FolderTree,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { latexToPlainText } from '../../utils/textSanitizer';

interface MindMapViewerProps {
  mindmap: MindMapContent;
  title?: string;
}

export const MindMapViewer: React.FC<MindMapViewerProps> = ({ mindmap, title }) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>({});

  if (!mindmap || !mindmap.nodes || mindmap.nodes.length === 0) {
    return (
      <div className="p-8 text-center text-ink-muted text-sm">
        No mind map nodes found.
      </div>
    );
  }

  // Find all root nodes (parentId is null/undefined, 'root', or references a missing parent)
  const nodeIds = new Set(mindmap.nodes.map((n) => n.id));
  const rootNodes = mindmap.nodes.filter(
    (n) => !n.parentId || n.parentId === 'root' || !nodeIds.has(n.parentId)
  );
  const effectiveRoots = rootNodes.length > 0 ? rootNodes : [mindmap.nodes[0]];
  const rootNode = effectiveRoots[0];

  const selectedNode = mindmap.nodes.find((n) => n.id === selectedNodeId) || rootNode;

  // Build children map
  const childrenMap: Record<string, MindMapNode[]> = {};
  mindmap.nodes.forEach((node) => {
    if (node.parentId && node.parentId !== node.id && nodeIds.has(node.parentId)) {
      if (!childrenMap[node.parentId]) childrenMap[node.parentId] = [];
      childrenMap[node.parentId].push(node);
    }
  });

  const toggleCollapse = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedNodes((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const renderTreeBranch = (node: MindMapNode, depth = 0, ancestors = new Set<string>()) => {
    if (ancestors.has(node.id) || depth > 20) return null;
    const nextAncestors = new Set(ancestors);
    nextAncestors.add(node.id);
    const children = (childrenMap[node.id] || []).filter((child) => !nextAncestors.has(child.id));
    const hasChildren = children.length > 0;
    const isCollapsed = collapsedNodes[node.id];
    const isSelected = (selectedNodeId || rootNode.id) === node.id;

    return (
      <div key={node.id} className="relative space-y-2">
        <div
          onClick={() => setSelectedNodeId(node.id)}
          className={`group flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
            isSelected
              ? 'bg-tint border-brand text-ink shadow-xs'
              : 'bg-surface border-line hover:border-brand/60'
          }`}
          style={{ marginLeft: `${depth * 20}px` }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {hasChildren ? (
              <button
                onClick={(e) => toggleCollapse(node.id, e)}
                className="p-1 rounded-md hover:bg-subtle text-ink-muted"
              >
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span className="w-5 h-5 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-brand" />
              </span>
            )}

            <div className="truncate">
              <span className="text-xs sm:text-sm font-bold text-ink">
                {latexToPlainText(node.label)}
              </span>
              {node.formula && (
                <span className="ml-2 text-caption font-semibold text-brand-text bg-tint px-2 py-0.5 rounded-full border border-tint-strong">
                  {latexToPlainText(node.formula)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {node.category && (
              <Badge variant="default" size="sm">
                {node.category}
              </Badge>
            )}
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div className="space-y-2 border-l-2 border-line ml-4 pl-1">
            {children.map((child) => renderTreeBranch(child, depth + 1, nextAncestors))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Knowledge Tree Column */}
      <div className="lg:col-span-2 space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-brand-text" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-soft">
              Hierarchical Invariant Map ({mindmap.nodes.length} Nodes)
            </h4>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCollapsedNodes({})}
            className="text-xs"
          >
            Expand All
          </Button>
        </div>

        <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
          {effectiveRoots.map((root) => renderTreeBranch(root))}
        </div>
      </div>

      {/* Selected Node Detail Inspector */}
      <div className="space-y-4">
        <div className="border-b border-line pb-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-soft">
            Node Diagnostic Inspector
          </h4>
        </div>

        {selectedNode ? (
          <div className="p-5 rounded-2xl border border-line bg-surface space-y-4 elev-1">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-caption font-bold uppercase tracking-wider text-brand-text">
                  {selectedNode.category || 'Core Pillar'}
                </span>
                <Badge variant="primary" size="sm">
                  Active Focus
                </Badge>
              </div>
              <h3 className="text-base font-bold text-ink">
                {latexToPlainText(selectedNode.label)}
              </h3>
            </div>

            {selectedNode.description && (
              <div className="text-xs text-ink-soft leading-relaxed bg-subtle p-3 rounded-2xl border border-line">
                {latexToPlainText(selectedNode.description)}
              </div>
            )}

            {selectedNode.formula && (
              <div className="p-3.5 rounded-2xl bg-tint border border-tint-strong space-y-1">
                <span className="text-caption font-bold text-brand-text uppercase tracking-wider">
                  Mathematical Invariant
                </span>
                <p className="text-xs sm:text-sm font-bold text-ink">
                  {latexToPlainText(selectedNode.formula)}
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-line">
              <span className="text-caption text-ink-muted tabular-nums">
                {childrenMap[selectedNode.id]?.length || 0} direct dependent concepts
              </span>
            </div>
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-ink-muted border border-dashed border-line rounded-xl">
            Select any node on the left to inspect its invariants and derivations.
          </div>
        )}
      </div>
    </div>
  );
};
