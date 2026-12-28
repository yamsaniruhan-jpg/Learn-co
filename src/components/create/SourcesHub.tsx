import React, { useState } from 'react';
import { CreatorSource } from '../../types/creator';
import {
  FileText,
  UploadCloud,
  Globe,
  Trash2,
  Sparkles,
  Search,
  Plus,
  Bookmark,
  Check,
  CheckSquare,
  Square,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { generateBibTeX, CitationItem } from '../../utils/citationUtils';

interface SourcesHubProps {
  sources: CreatorSource[];
  onSynthesizeFromSource: (source: CreatorSource) => void;
  onSynthesizeFromMultipleSources?: (sources: CreatorSource[]) => void;
  onDeleteSource: (sourceId: string) => void;
  onCreateNewSource: () => void;
}

export const SourcesHub: React.FC<SourcesHubProps> = ({
  sources,
  onSynthesizeFromSource,
  onSynthesizeFromMultipleSources,
  onDeleteSource,
  onCreateNewSource,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const filteredSources = sources.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      s.title.toLowerCase().includes(q) ||
      s.extractedText.toLowerCase().includes(q) ||
      (s.fileName && s.fileName.toLowerCase().includes(q)) ||
      (s.url && s.url.toLowerCase().includes(q))
    );
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  };

  const selectedSources = sources.filter((s) => selectedIds.includes(s.id));

  const getSourceIcon = (type: string) => {
    switch (type) {
      case 'pdf':
        return <UploadCloud className="w-4 h-4 text-rose-500" />;
      case 'url':
        return <Globe className="w-4 h-4 text-blue-500" />;
      case 'text':
      default:
        return <FileText className="w-4 h-4 text-brand" />;
    }
  };

  const handleCopyBibtex = async (source: CreatorSource) => {
    const item: CitationItem = {
      id: source.id,
      itemType: source.sourceType === 'url' ? 'report' : 'bookSection',
      title: source.title,
      authors: ['LearnCo Academic Creator Archive'],
      publicationYear: new Date(source.createdAt).getFullYear() || 2024,
      abstractNote: source.extractedText.slice(0, 200),
      tags: ['CreatorSource', source.sourceType],
    };
    const bib = generateBibTeX(item);
    try {
      await navigator.clipboard.writeText(bib);
      setCopiedId(source.id);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div className="space-y-6">
      {/* Search and Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 rounded-2xl bg-surface border border-line elev-1">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ingested source documents, PDFs or lecture notes..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-subtle text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedSources.length >= 2 && onSynthesizeFromMultipleSources && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onSynthesizeFromMultipleSources(selectedSources)}
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              className="text-xs font-bold"
            >
              Synthesize {selectedSources.length} Selected
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={onCreateNewSource}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            className="text-xs"
          >
            Ingest New Document
          </Button>
        </div>
      </div>

      {/* Grid of Sources */}
      {filteredSources.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-line-strong bg-surface space-y-3">
          <FileText className="w-10 h-10 text-ink-muted mx-auto" />
          <h3 className="text-base font-bold text-ink">
            No Ingested Sources Found
          </h3>
          <p className="text-xs text-ink-soft max-w-sm mx-auto">
            Upload PDFs, paste lecture notes, or import references into your personal STEM knowledge hub.
          </p>
          <Button
            variant="primary"
            size="sm"
            onClick={onCreateNewSource}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            className="text-xs"
          >
            Ingest First Source
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSources.map((source) => {
            const isSelected = selectedIds.includes(source.id);
            return (
              <div
                key={source.id}
                className={`p-5 rounded-2xl border bg-surface hover:border-brand transition-all flex flex-col justify-between space-y-4 elev-1 ${
                  isSelected ? 'border-brand ring-1 ring-brand' : 'border-line'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {onSynthesizeFromMultipleSources && (
                        <button
                          type="button"
                          onClick={() => toggleSelect(source.id)}
                          aria-label={`Select ${source.title} for multi-source synthesis`}
                          aria-pressed={isSelected}
                          className="text-ink-muted hover:text-brand-text cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-brand-text" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      <span className="p-2 rounded-xl bg-subtle">
                        {getSourceIcon(source.sourceType)}
                      </span>
                      <span className="text-caption font-bold uppercase tracking-wider text-ink-muted">
                        {source.sourceType.toUpperCase()} SOURCE
                      </span>
                    </div>
                    <Badge variant="default" size="sm">
                      {source.wordCount} {source.wordCount === 1 ? 'word' : 'words'}
                    </Badge>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-ink line-clamp-2">
                    {source.title}
                  </h3>

                  <p className="text-xs text-ink-soft line-clamp-3 bg-subtle p-2.5 rounded-lg font-mono text-caption">
                    {source.extractedText}
                  </p>
                </div>

                {/* Source Footer Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-line gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onSynthesizeFromSource(source)}
                    leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                    className="text-xs"
                  >
                    Synthesize
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleCopyBibtex(source)}
                      className="p-1.5 rounded-md hover:bg-tint text-ink-muted hover:text-brand-text transition-colors"
                      title="Copy BibTeX Citation"
                    >
                      {copiedId === source.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      onClick={() => onDeleteSource(source.id)}
                      className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950 text-ink-muted hover:text-rose-500 transition-colors"
                      title="Remove Source"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
