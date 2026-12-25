import React, { useState, useEffect, useId } from 'react';
import { CreatorResource } from '../../types/creator';
import { SubjectId, DifficultyLevel } from '../../types';
import { X, Save, AlertCircle, Lock, Globe } from 'lucide-react';
import { Button } from '../ui/Button';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface ResourceEditorModalProps {
  resource: CreatorResource;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updates: {
    title: string;
    tags: string[];
    subjectId: SubjectId;
    difficulty: DifficultyLevel;
    isPublic: boolean;
    content: any;
    changelog: string;
  }) => Promise<void>;
}

export const ResourceEditorModal: React.FC<ResourceEditorModalProps> = ({
  resource,
  isOpen,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState<string>(resource.title);
  const [tagsString, setTagsString] = useState<string>(
    resource.tags ? resource.tags.join(', ') : ''
  );
  const [subjectId, setSubjectId] = useState<SubjectId>(resource.subjectId);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(resource.difficulty);
  const [isPublic, setIsPublic] = useState<boolean>(Boolean(resource.isPublic));
  const [rawJson, setRawJson] = useState<string>(
    JSON.stringify(resource.content, null, 2)
  );
  const [changelog, setChangelog] = useState<string>('Refined theorem explanations');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    setTitle(resource.title);
    setTagsString(resource.tags ? resource.tags.join(', ') : '');
    setSubjectId(resource.subjectId);
    setDifficulty(resource.difficulty);
    setIsPublic(Boolean(resource.isPublic));
    setRawJson(JSON.stringify(resource.content, null, 2));
    setJsonError(null);
  }, [resource.id, resource.version]);

  const titleId = useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (isSaving) return;
    try {
      const parsedContent = JSON.parse(rawJson);
      if (!parsedContent || typeof parsedContent !== 'object' || Array.isArray(parsedContent)) {
        setJsonError('Resource content must be a JSON object.');
        return;
      }
      setJsonError(null);
      setIsSaving(true);

      const parsedTags = tagsString
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      await onSave({
        title: title.trim() || resource.title,
        tags: parsedTags,
        subjectId,
        difficulty,
        isPublic,
        content: parsedContent,
        changelog: changelog.trim() || `Updated to version ${resource.version + 1}`,
      });

      onClose();
    } catch (err: any) {
      setJsonError(err.message || 'Invalid JSON syntax in resource content editor.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim animate-in fade-in duration-150"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="w-full max-w-3xl max-h-[90vh] bg-surface rounded-2xl border border-line elev-3 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-line bg-subtle">
          <div>
            <span className="text-caption font-bold uppercase tracking-wider text-brand-text tabular-nums">
              Version {resource.version} Editor
            </span>
            <h2 id={titleId} className="text-base font-bold text-ink dark:text-white font-display">
              Edit Artifact Content &amp; Metadata
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close artifact editor"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-1.5 rounded-lg hover:bg-tint dark:hover:bg-[#2A2A36] text-ink-muted cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-bold text-ink dark:text-white">
                Artifact Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-line bg-subtle text-ink dark:text-white font-medium focus:border-brand outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-ink dark:text-white">
                Comma-separated Tags
              </label>
              <input
                type="text"
                value={tagsString}
                onChange={(e) => setTagsString(e.target.value)}
                placeholder="calculus, derivatives, optimization"
                className="w-full p-2.5 rounded-xl border border-line bg-subtle text-ink dark:text-white font-medium focus:border-brand outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-ink dark:text-white">
                Subject
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value as SubjectId)}
                className="w-full p-2.5 rounded-xl border border-line bg-subtle text-ink dark:text-white font-semibold focus:border-brand outline-none"
              >
                <option value="math">Mathematics</option>
                <option value="physics">Physics</option>
                <option value="cs">Computer Science</option>
                <option value="chemistry">Chemistry</option>
                <option value="biology">Biology</option>
                <option value="english">English</option>
                <option value="data_science">Data Science</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-ink dark:text-white">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full p-2.5 rounded-xl border border-line bg-subtle text-ink dark:text-white font-semibold focus:border-brand outline-none"
              >
                <option value="easy">Easy</option>
                <option value="easy_medium">Easy–Medium</option>
                <option value="medium">Medium</option>
                <option value="medium_hard">Medium–Hard</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-line bg-subtle flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {isPublic ? (
                <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-ink-soft shrink-0" />
              )}
              <div>
                <p className="font-bold text-ink dark:text-white">
                  {isPublic ? 'Public Study Artifact' : 'Private to Your Library'}
                </p>
                <p className="text-caption text-ink-soft">
                  {isPublic
                    ? 'Marked shareable in public study showcases.'
                    : 'Only visible to your signed-in account.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isPublic}
              aria-label="Resource visibility"
              onClick={() => setIsPublic((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                isPublic
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-surface text-ink border-line hover:border-brand'
              }`}
            >
              {isPublic ? 'Public' : 'Private'}
            </button>
          </div>

          {/* JSON Content Editor */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="font-bold text-ink dark:text-white">
                Raw Structured Content (JSON Schema)
              </label>
              <span className="text-caption text-ink-muted font-mono">
                type: {resource.resourceType}
              </span>
            </div>
            <textarea
              rows={12}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setJsonError(null);
              }}
              className="w-full p-3 font-mono text-xs rounded-xl border border-line bg-canvas text-white focus:outline-none focus:border-brand"
            />
            {jsonError && (
              <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{jsonError}</span>
              </div>
            )}
          </div>

          {/* Version Changelog note */}
          <div className="space-y-1">
            <label className="font-bold text-ink dark:text-white">
              Version Changelog Summary
            </label>
            <input
              type="text"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="e.g. Corrected sign error in Theorem 2 derivation"
              className="w-full p-2.5 rounded-xl border border-line bg-subtle text-ink dark:text-white focus:border-brand outline-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-line bg-subtle">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Cancel
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            leftIcon={<Save className="w-3.5 h-3.5" />}
            className="text-xs"
          >
            {isSaving ? 'Saving Version...' : 'Save New Version'}
          </Button>
        </div>
      </div>
    </div>
  );
};
