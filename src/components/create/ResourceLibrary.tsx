import React, { useState } from 'react';
import { CreatorResource, CreatorResourceType } from '../../types/creator';
import { SubjectId } from '../../types';
import {
  Search,
  Filter,
  Layers,
  HelpCircle,
  FileText,
  Presentation,
  ClipboardList,
  BrainCircuit,
  Key,
  Trash2,
  Edit3,
  Download,
  Send,
  Eye,
  Plus,
  Clock,
  Sparkles,
  Lock,
  Globe,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface ResourceLibraryProps {
  resources: CreatorResource[];
  onSelectResource: (resource: CreatorResource) => void;
  onEditResource: (resource: CreatorResource) => void;
  onDeleteResource: (resourceId: string) => void;
  onExportResource: (resource: CreatorResource) => void;
  onAddToPractice: (resource: CreatorResource) => void;
  onCreateNew: () => void;
}

export const ResourceLibrary: React.FC<ResourceLibraryProps> = ({
  resources,
  onSelectResource,
  onEditResource,
  onDeleteResource,
  onExportResource,
  onAddToPractice,
  onCreateNew,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');

  const filteredResources = resources.filter((r) => {
    if (selectedType !== 'all' && r.resourceType !== selectedType) return false;
    if (selectedSubject !== 'all' && r.subjectId !== selectedSubject) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchTitle = r.title.toLowerCase().includes(q);
      const matchTags = r.tags.some((t) => t.toLowerCase().includes(q));
      if (!matchTitle && !matchTags) return false;
    }
    return true;
  });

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

  const getResourceSummaryCount = (r: CreatorResource) => {
    if (r.resourceType === 'flashcards' && r.content.flashcards) {
      return `${r.content.flashcards.length} Cards`;
    }
    if (r.resourceType === 'quiz' && r.content.quiz) {
      return `${r.content.quiz.length} Questions`;
    }
    if (r.resourceType === 'slides' && r.content.slides) {
      return `${r.content.slides.length} Slides`;
    }
    if (r.resourceType === 'worksheet' && r.content.worksheet) {
      return `${r.content.worksheet.problems?.length || 0} Problems`;
    }
    if (r.resourceType === 'mindmap' && r.content.mindmap) {
      return `${r.content.mindmap.nodes?.length || 0} Nodes`;
    }
    if (r.resourceType === 'key_concepts' && r.content.keyConcepts) {
      return `${r.content.keyConcepts.length} Concepts`;
    }
    return '1 Document';
  };

  return (
    <div className="space-y-6">
      {/* Top Filter and Search Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-line space-y-4 elev-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by artifact title, concept, or tags..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-subtle text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Subject Filter */}
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="px-3 py-2 rounded-xl border border-line bg-subtle text-xs font-semibold text-ink-soft focus:outline-none"
            >
              <option value="all">All Subjects</option>
              <option value="math">Mathematics</option>
              <option value="physics">Physics</option>
              <option value="cs">Computer Science</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
              <option value="english">English</option>
              <option value="data_science">Data Science</option>
            </select>

            <Button
              variant="primary"
              size="sm"
              onClick={onCreateNew}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              className="text-xs"
            >
              Synthesize New
            </Button>
          </div>
        </div>

        {/* Type Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: 'all', label: 'All Artifacts' },
            { id: 'flashcards', label: 'Flashcards' },
            { id: 'quiz', label: 'Quizzes' },
            { id: 'summary', label: 'Summaries' },
            { id: 'notes', label: 'Lecture Notes' },
            { id: 'slides', label: 'Slides' },
            { id: 'worksheet', label: 'Worksheets' },
            { id: 'mindmap', label: 'Mind Maps' },
            { id: 'key_concepts', label: 'Key Concepts' },
          ].map((type) => (
            <button
              key={type.id}
              onClick={() => setSelectedType(type.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold shrink-0 whitespace-nowrap transition-all ${
                selectedType === type.id
                  ? 'bg-action text-white'
                  : 'bg-subtle text-ink-soft hover:bg-hover hover:text-ink'
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>
      </div>

      {/* Resources Grid */}
      {filteredResources.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-line-strong bg-surface space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-tint text-brand-text flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-ink">
            No Artifacts Found
          </h3>
          <p className="text-xs text-ink-soft max-w-sm mx-auto">
            No synthesized resources match your search criteria. Ingest a document or lecture notes to create your first interactive artifact.
          </p>
          <Button
            variant="primary"
            size="sm"
            onClick={onCreateNew}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            className="text-xs"
          >
            Create First Artifact
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredResources.map((res) => (
            <div
              key={res.id}
              onClick={() => onSelectResource(res)}
              className="p-5 rounded-2xl border border-line bg-surface hover:border-brand transition-all cursor-pointer flex flex-col justify-between space-y-4 group elev-1 hover:elev-2"
            >
              {/* Header inside Card */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-subtle">
                      {getResourceTypeIcon(res.resourceType)}
                    </span>
                    <span className="text-caption font-bold uppercase tracking-wider text-brand-text">
                      {res.resourceType.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge variant="default" size="sm">
                      {res.subjectId.toUpperCase()}
                    </Badge>
                    <Badge
                      variant={res.difficulty === 'hard' ? 'error' : 'default'}
                      size="sm"
                    >
                      {res.difficulty}
                    </Badge>
                  </div>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-ink group-hover:text-brand-text transition-colors line-clamp-2">
                  {res.title}
                </h3>
              </div>

              {/* Tags & Count */}
              <div className="space-y-2 pt-2 border-t border-line">
                <div className="flex items-center justify-between text-xs text-ink-soft">
                  <span className="font-semibold tabular-nums">{getResourceSummaryCount(res)}</span>
                  <span className="inline-flex items-center gap-1.5 text-caption text-ink-muted tabular-nums">
                    <span className="inline-flex items-center gap-0.5">
                      {res.isPublic ? <Globe className="w-3 h-3 text-emerald-500" /> : <Lock className="w-3 h-3" />}
                      <span>{res.isPublic ? 'Public' : 'Private'}</span>
                    </span>
                    <span>· v{res.version}</span>
                  </span>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  {res.tags?.slice(0, 3).map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-md bg-subtle text-ink-soft text-caption"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Action Toolbar on Card */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center justify-between pt-2 border-t border-line"
              >
                <button
                  onClick={() => onSelectResource(res)}
                  className="text-xs font-bold text-brand-text hover:underline flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Open</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onAddToPractice(res)}
                    className="p-1.5 rounded-md hover:bg-subtle text-ink-muted hover:text-brand-text"
                    title="Send to Practice Arena"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onExportResource(res)}
                    className="p-1.5 rounded-md hover:bg-subtle text-ink-muted hover:text-brand-text"
                    title="Export Markdown/JSON"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onEditResource(res)}
                    className="p-1.5 rounded-md hover:bg-subtle text-ink-muted hover:text-brand-text"
                    title="Edit content"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => onDeleteResource(res.id)}
                    className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950 text-ink-muted hover:text-rose-500"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
