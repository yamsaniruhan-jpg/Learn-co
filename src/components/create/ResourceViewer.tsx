import React, { useEffect, useState } from 'react';
import {
  CreatorResource,
  CreatorResourceVersion,
  CreatorResourceType,
} from '../../types/creator';
import {
  Sparkles,
  Layers,
  FileText,
  Sliders,
  HelpCircle,
  BrainCircuit,
  Presentation,
  Key,
  ClipboardList,
  Download,
  Send,
  Edit3,
  Trash2,
  Share2,
  Clock,
  Code2,
  CheckCircle2,
  RotateCcw,
  Eye,
  FunctionSquare,
  Lock,
  Globe,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { FlashcardDeckViewer } from './FlashcardDeckViewer';
import { QuizViewer } from './QuizViewer';
import { MindMapViewer } from './MindMapViewer';
import { SlideDeckViewer } from './SlideDeckViewer';
import { SummaryViewer } from './SummaryViewer';
import { NotesViewer } from './NotesViewer';
import { WorksheetViewer } from './WorksheetViewer';
import { KeyConceptsViewer } from './KeyConceptsViewer';

interface ResourceViewerProps {
  resource: CreatorResource;
  versions?: CreatorResourceVersion[];
  onEdit?: (resource: CreatorResource) => void;
  onDelete?: (resourceId: string) => void;
  onExport?: (resource: CreatorResource) => void;
  onAddToPractice?: (resource: CreatorResource) => void;
  onSelectVersion?: (version: CreatorResourceVersion) => void;
  onRestoreVersion?: (version: CreatorResourceVersion) => void;
  onTogglePrivacy?: (resource: CreatorResource, nextIsPublic: boolean) => void;
  isRestoringVersion?: boolean;
  isUpdatingPrivacy?: boolean;
}

export const ResourceViewer: React.FC<ResourceViewerProps> = ({
  resource,
  versions = [],
  onEdit,
  onDelete,
  onExport,
  onAddToPractice,
  onSelectVersion,
  onRestoreVersion,
  onTogglePrivacy,
  isRestoringVersion = false,
  isUpdatingPrivacy = false,
}) => {
  const [selectedVersionNumber, setSelectedVersionNumber] = useState(resource.version);
  useEffect(() => setSelectedVersionNumber(resource.version), [resource.id, resource.version]);
  const latestVersionNumber = versions.reduce((latest, version) => Math.max(latest, version.versionNumber), resource.version);
  const selectedVersion = versions.find((version) => version.versionNumber === selectedVersionNumber);
  const isPreviewingHistorical = Boolean(selectedVersion && selectedVersionNumber !== latestVersionNumber);
  const displayedContent = isPreviewingHistorical && selectedVersion ? selectedVersion.content : resource.content;
  const displayedResource: CreatorResource = isPreviewingHistorical && selectedVersion
    ? { ...resource, version: selectedVersion.versionNumber, content: selectedVersion.content }
    : resource;
  const [showRawJson, setShowRawJson] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copyError, setCopyError] = useState<string>('');
  const [readerMode, setReaderMode] = useState<'normal' | 'typeset'>('normal');

  const getResourceTypeIcon = (type: CreatorResourceType) => {
    switch (type) {
      case 'flashcards':
        return <Layers className="w-4 h-4 text-amber-500" />;
      case 'quiz':
        return <HelpCircle className="w-4 h-4 text-emerald-500" />;
      case 'summary':
        return <FileText className="w-4 h-4 text-blue-500" />;
      case 'notes':
        return <FileText className="w-4 h-4 text-brand" />;
      case 'slides':
        return <Presentation className="w-4 h-4 text-purple-500" />;
      case 'worksheet':
        return <ClipboardList className="w-4 h-4 text-rose-500" />;
      case 'mindmap':
        return <BrainCircuit className="w-4 h-4 text-cyan-500" />;
      case 'key_concepts':
      default:
        return <Key className="w-4 h-4 text-amber-600" />;
    }
  };

  const renderActiveViewer = () => {
    if (showRawJson) {
      return (
        <div className="p-4 rounded-xl bg-subtle text-ink border border-line text-xs font-mono overflow-x-auto max-h-[600px]">
          <pre>{JSON.stringify(displayedContent, null, 2)}</pre>
        </div>
      );
    }

    switch (resource.resourceType) {
      case 'flashcards':
        return <FlashcardDeckViewer flashcards={displayedContent.flashcards || []} title={resource.title} />;
      case 'quiz':
        return <QuizViewer quiz={displayedContent.quiz || []} title={resource.title} />;
      case 'mindmap':
        return (
          <MindMapViewer
            mindmap={displayedContent.mindmap || { rootTopic: resource.title, nodes: [] }}
            title={resource.title}
          />
        );
      case 'slides':
        return <SlideDeckViewer slides={displayedContent.slides || []} title={resource.title} />;
      case 'summary':
        return (
          <SummaryViewer
            summary={
              displayedContent.summary || {
                executiveSummary: 'No summary content',
                theoremsAndPrinciples: [],
                misconceptions: [],
                actionableTakeaways: [],
              }
            }
            title={resource.title}
            defaultReaderMode={readerMode}
          />
        );
      case 'notes':
        return (
          <NotesViewer
            notes={displayedContent.notes || { title: resource.title, overview: '', sections: [] }}
            title={resource.title}
            defaultReaderMode={readerMode}
          />
        );
      case 'worksheet':
        return (
          <WorksheetViewer
            worksheet={
              displayedContent.worksheet || {
                title: resource.title,
                instructions: '',
                difficulty: 'medium',
                problems: [],
              }
            }
            title={resource.title}
          />
        );
      case 'key_concepts':
      default:
        return <KeyConceptsViewer keyConcepts={displayedContent.keyConcepts || []} title={resource.title} defaultReaderMode={readerMode} />;
    }
  };

  const handleCopyShare = async () => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopyError('Could not copy the workspace link. Copy the address from your browser instead.');
    }
  };

  return (
    <div className="space-y-6">
      {copyError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{copyError}</p>}
      {resource.tags?.includes('template-generated') && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-[#2F2107] px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          AI synthesis was unavailable. This is a template-based draft, not an AI-verified resource; check it against your source before studying or sharing.
        </div>
      )}
      {/* Header & Meta Bar */}
      <div className="p-6 rounded-2xl bg-surface border border-line space-y-4 elev-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-subtle">
              {getResourceTypeIcon(resource.resourceType)}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-caption font-bold uppercase tracking-wider text-brand-text">
                  {resource.resourceType.replace(/_/g, ' ')}
                </span>
                <Badge variant="default" size="sm">
                  {resource.subjectId.toUpperCase()}
                </Badge>
                <Badge
                  variant={resource.difficulty === 'hard' ? 'error' : 'default'}
                  size="sm"
                >
                  {resource.difficulty}
                </Badge>
                <span className="text-xs text-ink-muted tabular-nums">
                  v{displayedResource.version}
                  {isPreviewingHistorical ? ` (previewing historical · latest v${latestVersionNumber})` : ''}
                </span>
                {onTogglePrivacy ? (
                  <button
                    type="button"
                    disabled={isUpdatingPrivacy}
                    onClick={() => onTogglePrivacy(resource, !resource.isPublic)}
                    aria-label={resource.isPublic ? 'Set resource to private' : 'Set resource to public'}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-caption font-bold border transition-colors cursor-pointer ${
                      resource.isPublic
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                        : 'bg-subtle text-ink-soft border-line hover:border-brand'
                    }`}
                  >
                    {resource.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    <span>{resource.isPublic ? 'Public' : 'Private'}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle text-ink-soft text-caption font-semibold">
                    {resource.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    <span>{resource.isPublic ? 'Public' : 'Private'}</span>
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-ink mt-1">
                {resource.title}
              </h1>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {onAddToPractice && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => onAddToPractice(displayedResource)}
                leftIcon={<Send className="w-3.5 h-3.5" />}
                className="text-xs"
              >
                Send to Practice Arena
              </Button>
            )}

            {onExport && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onExport(displayedResource)}
                leftIcon={<Download className="w-3.5 h-3.5" />}
                className="text-xs"
              >
                Export
              </Button>
            )}

            {onEdit && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onEdit(resource)}
                leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                className="text-xs"
              >
                Edit Content
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setReaderMode(readerMode === 'normal' ? 'typeset' : 'normal')}
              leftIcon={readerMode === 'normal' ? <Eye className="w-3.5 h-3.5 text-brand-text" /> : <FunctionSquare className="w-3.5 h-3.5" />}
              className="text-xs"
              title="Toggle between Normal Reader Mode (clean plain text) and LaTeX Typeset Mode"
            >
              {readerMode === 'normal' ? 'Reader Mode (Active)' : 'LaTeX Typeset'}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowRawJson(!showRawJson)}
              leftIcon={<Code2 className="w-3.5 h-3.5" />}
              className="text-xs"
              title="Toggle Raw JSON Schema"
            >
              {showRawJson ? 'Render View' : 'Schema JSON'}
            </Button>

            {onDelete && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDelete(resource.id)}
                leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                className="text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-[#361116]"
              >
                Delete
              </Button>
            )}
          </div>
        </div>

        {/* Version dropdown and Tags */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line text-xs text-ink-soft">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-ink-muted">Tags:</span>
            {resource.tags && resource.tags.length > 0 ? (
              resource.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md bg-subtle text-ink-soft text-caption"
                >
                  #{tag}
                </span>
              ))
            ) : (
              <span className="text-ink-muted italic">No tags</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {versions && versions.length > 1 && (
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-ink-muted" />
                <select
                  aria-label="Preview resource version"
                  value={selectedVersionNumber}
                  onChange={(e) => {
                    const verNum = Number(e.target.value);
                    const match = versions.find((v) => v.versionNumber === verNum);
                    setSelectedVersionNumber(verNum);
                    if (match && onSelectVersion) onSelectVersion(match);
                  }}
                  className="bg-subtle border border-line text-xs rounded-md px-2 py-1 text-ink font-semibold"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.versionNumber}>
                      Version {v.versionNumber} ({new Date(v.createdAt).toLocaleDateString()})
                    </option>
                  ))}
                </select>
                {onRestoreVersion && selectedVersion && selectedVersionNumber !== latestVersionNumber && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isRestoringVersion}
                    onClick={() => onRestoreVersion(selectedVersion)}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    className="text-xs"
                  >
                    {isRestoringVersion ? 'Restoring…' : 'Restore this version'}
                  </Button>
                )}
              </div>
            )}

            <button
              onClick={handleCopyShare}
              title="Copies the workspace address, not a shareable link to this resource"
              className="flex items-center gap-1 text-xs font-semibold text-brand-text hover:underline"
            >
              {copiedLink ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-500">Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Copy workspace link</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive Content Canvas */}
      <div className="p-6 rounded-2xl bg-surface border border-line elev-1">
        {renderActiveViewer()}
      </div>
    </div>
  );
};
