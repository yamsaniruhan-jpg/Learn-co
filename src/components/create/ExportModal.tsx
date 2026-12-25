import React, { useState, useId } from 'react';
import { CreatorResource } from '../../types/creator';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import {
  X,
  Download,
  Copy,
  CheckCircle2,
  Printer,
  Bookmark,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { resourceToPlainText, toCleanDocumentText } from '../../utils/textSanitizer';
import { printCleanResourcePdf } from '../../utils/pdfExport';

interface ExportModalProps {
  resource: CreatorResource;
  isOpen: boolean;
  onClose: () => void;
}

export function resourceToMarkdown(resource: CreatorResource): string {
  let md = `# ${toCleanDocumentText(resource.title)}\n\n`;
  md += `**Subject**: ${resource.subjectId.toUpperCase()} | **Difficulty**: ${resource.difficulty} | **Version**: v${resource.version} | **Visibility**: ${resource.isPublic ? 'Public' : 'Private'}\n\n---\n\n`;

  const c = resource.content || {};

  if (resource.resourceType === 'slides' && Array.isArray(c.slides)) {
    c.slides.forEach((s: any, idx: number) => {
      md += `## Slide ${s.slideNumber || idx + 1}: ${toCleanDocumentText(s.title)}\n\n`;
      if (s.subtitle) md += `*${toCleanDocumentText(s.subtitle)}*\n\n`;
      if (Array.isArray(s.bullets) && s.bullets.length > 0) {
        s.bullets.forEach((b: string) => {
          md += `* ${toCleanDocumentText(b)}\n`;
        });
        md += `\n`;
      }
      if (s.calloutFormula) md += `> Formula: ${toCleanDocumentText(s.calloutFormula)}\n\n`;
      if (s.speakerNotes) md += `**Speaker Notes**: ${toCleanDocumentText(s.speakerNotes)}\n\n`;
      md += `---\n\n`;
    });
  } else if (resource.resourceType === 'flashcards' && Array.isArray(c.flashcards)) {
    md += `## Flashcard Deck (${c.flashcards.length} Cards)\n\n`;
    c.flashcards.forEach((fc: any, idx: number) => {
      md += `### Card ${idx + 1}: ${toCleanDocumentText(fc.front)}\n\n`;
      md += `**Answer**: ${toCleanDocumentText(fc.back)}\n\n`;
      if (fc.formula) md += `Formula: ${toCleanDocumentText(fc.formula)}\n\n`;
      if (fc.hint) md += `*Hint*: ${toCleanDocumentText(fc.hint)}\n\n`;
    });
  } else if (resource.resourceType === 'quiz' && Array.isArray(c.quiz)) {
    md += `## Diagnostic Quiz (${c.quiz.length} Questions)\n\n`;
    c.quiz.forEach((q: any, idx: number) => {
      md += `### Question ${idx + 1}: ${toCleanDocumentText(q.question)}\n\n`;
      (q.options || []).forEach((opt: string, oIdx: number) => {
        md += `* [${oIdx === q.correctIndex ? 'x' : ' '}] ${String.fromCharCode(65 + oIdx)}. ${toCleanDocumentText(opt)}\n`;
      });
      md += `\n**Explanation**: ${toCleanDocumentText(q.explanation)}\n\n`;
    });
  } else if (resource.resourceType === 'summary' && c.summary) {
    md += `## Executive Summary\n\n${toCleanDocumentText(c.summary.executiveSummary)}\n\n`;
    if (Array.isArray(c.summary.theoremsAndPrinciples) && c.summary.theoremsAndPrinciples.length > 0) {
      md += `### Key Theorems & Principles\n\n`;
      c.summary.theoremsAndPrinciples.forEach((t: any) => {
        md += `#### ${toCleanDocumentText(t.name)}\n\n${toCleanDocumentText(t.statement)}\n\n`;
        if (t.formula) md += `> Formula: ${toCleanDocumentText(t.formula)}\n\n`;
        if (t.significance) md += `*Significance*: ${toCleanDocumentText(t.significance)}\n\n`;
      });
    }
    if (Array.isArray(c.summary.misconceptions) && c.summary.misconceptions.length > 0) {
      md += `### Common Misconceptions & Corrections\n\n`;
      c.summary.misconceptions.forEach((m: any) => {
        md += `* **Misconception**: ${toCleanDocumentText(m.misconception || m.myth)}\n  * **Correction**: ${toCleanDocumentText(m.correction || m.truth)}\n`;
      });
      md += `\n`;
    }
    if (Array.isArray(c.summary.actionableTakeaways) && c.summary.actionableTakeaways.length > 0) {
      md += `### Actionable Takeaways\n\n`;
      c.summary.actionableTakeaways.forEach((step: string) => {
        md += `* ${toCleanDocumentText(step)}\n`;
      });
      md += `\n`;
    }
  } else if (resource.resourceType === 'notes' && c.notes) {
    if (c.notes.overview) {
      md += `## Overview\n\n${toCleanDocumentText(c.notes.overview)}\n\n`;
    }
    if (Array.isArray(c.notes.sections) && c.notes.sections.length > 0) {
      c.notes.sections.forEach((sec: any, idx: number) => {
        md += `## ${idx + 1}. ${toCleanDocumentText(sec.heading)}\n\n${toCleanDocumentText(sec.markdownContent || sec.content || '')}\n\n`;
        if (Array.isArray(sec.formulas) && sec.formulas.length > 0) {
          sec.formulas.forEach((f: string) => {
            md += `> Formula: ${toCleanDocumentText(f)}\n\n`;
          });
        }
      });
    }
    if (Array.isArray(c.notes.keyDerivations) && c.notes.keyDerivations.length > 0) {
      md += `## Key Derivations\n\n`;
      c.notes.keyDerivations.forEach((d: any) => {
        md += `### ${toCleanDocumentText(d.name)}\n\n`;
        (d.steps || []).forEach((step: string, sIdx: number) => {
          md += `${sIdx + 1}. ${toCleanDocumentText(step)}\n`;
        });
        md += `\n`;
      });
    }
  } else if (resource.resourceType === 'worksheet' && c.worksheet) {
    md += `## ${toCleanDocumentText(c.worksheet.title || resource.title)}\n\n*Instructions: ${toCleanDocumentText(c.worksheet.instructions || '')}*\n\n`;
    (c.worksheet.problems || []).forEach((p: any, idx: number) => {
      md += `### Problem ${p.problemNumber || idx + 1} (${p.rubricScore || 10} pts)\n\n${toCleanDocumentText(p.problemStatement || p.prompt || '')}\n\n`;
      if (Array.isArray(p.solutionSteps) && p.solutionSteps.length > 0) {
        md += `**Solution Steps**:\n`;
        p.solutionSteps.forEach((s: string, sIdx: number) => {
          md += `${sIdx + 1}. ${toCleanDocumentText(s)}\n`;
        });
        md += `\n`;
      }
      if (p.finalAnswer || p.solution) {
        md += `**Final Answer**: ${toCleanDocumentText(p.finalAnswer || p.solution)}\n\n`;
      }
    });
  } else if (resource.resourceType === 'mindmap' && c.mindmap) {
    md += `## Mind Map: ${toCleanDocumentText(c.mindmap.rootTopic || resource.title)}\n\n`;
    (c.mindmap.nodes || []).forEach((node: any) => {
      md += `* **${toCleanDocumentText(node.label)}**${node.category ? ` *(${toCleanDocumentText(node.category)})*` : ''}${node.description || node.summary ? ` — ${toCleanDocumentText(node.description || node.summary)}` : ''}\n`;
    });
    md += `\n`;
  } else if (resource.resourceType === 'key_concepts' && Array.isArray(c.keyConcepts)) {
    md += `## Key Concepts & Invariants (${c.keyConcepts.length})\n\n`;
    c.keyConcepts.forEach((kc: any, idx: number) => {
      md += `### ${idx + 1}. ${toCleanDocumentText(kc.concept || kc.term)}\n\n`;
      md += `* **Definition**: ${toCleanDocumentText(kc.definition)}\n`;
      if (kc.invariant || kc.formulaOrLaw) md += `* **Invariant**: ${toCleanDocumentText(kc.invariant || kc.formulaOrLaw)}\n`;
      if (kc.formula) md += `* **Formula**: ${toCleanDocumentText(kc.formula)}\n`;
      if (kc.example) md += `* **Example**: ${toCleanDocumentText(kc.example)}\n`;
      md += `\n`;
    });
  } else {
    md += resourceToPlainText(resource);
  }

  return md;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  resource,
  isOpen,
  onClose,
}) => {
  const [format, setFormat] = useState<'normal' | 'markdown' | 'json'>('normal');
  const [copied, setCopied] = useState<boolean>(false);
  const [savedLocally, setSavedLocally] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const titleId = useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const normalText = resourceToPlainText(resource);

  const exportText =
    format === 'normal'
      ? normalText
      : format === 'markdown'
      ? resourceToMarkdown(resource)
      : JSON.stringify(resource, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      setStatusNotice(null);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatusNotice('Clipboard access is unavailable in this browser context. Use Download instead.');
    }
  };

  const handleDownload = () => {
    const ext = format === 'normal' ? 'txt' : format === 'markdown' ? 'md' : 'json';
    const slug = (resource.title || 'study_resource')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 80);
    const filename = `${slug || 'study_resource'}.${ext}`;
    const mimeType =
      format === 'normal'
        ? 'text/plain;charset=utf-8'
        : format === 'markdown'
        ? 'text/markdown;charset=utf-8'
        : 'application/json';

    const blob = new Blob([exportText], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 250);
  };

  const handleSaveNormally = () => {
    try {
      const savedKey = `learnco_saved_resource_${resource.id}`;
      localStorage.setItem(
        savedKey,
        JSON.stringify({
          id: resource.id,
          title: resource.title,
          resourceType: resource.resourceType,
          savedAt: new Date().toISOString(),
          textContent: normalText,
        })
      );
      setSavedLocally(true);
      setStatusNotice(null);
      setTimeout(() => setSavedLocally(false), 2500);
    } catch {
      setStatusNotice('Local browser storage is full or disabled.');
    }
  };

  const handlePrint = () => {
    const ok = printCleanResourcePdf(resource);
    if (!ok) {
      setStatusNotice('Could not open the PDF print dialog. Download as Markdown or Text instead.');
    } else {
      setStatusNotice(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-scrim animate-in fade-in duration-150"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="w-full max-w-2xl max-h-[88vh] bg-surface rounded-2xl border border-line elev-3 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 sm:p-6 border-b border-line bg-subtle">
          <div className="flex items-center gap-3">
            <img src="/logo-mark.png" alt="LearnCo" className="w-9 h-9 rounded-xl object-cover border border-tint-strong dark:border-line shrink-0" />
            <div>
              <span className="text-caption font-black uppercase tracking-wider text-brand-text">
                Save &amp; Export Clean Study File
              </span>
              <h2 id={titleId} className="text-base sm:text-lg font-black text-ink dark:text-white font-display">
                {toCleanDocumentText(resource.title)}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 text-ink-soft hover:text-ink dark:hover:text-white hover:bg-tint dark:hover:bg-[#2A2A36] rounded-xl transition-colors cursor-pointer"
            aria-label="Close export modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Format Selector (Default: Normal Text) */}
        <div className="p-4 sm:p-5 border-b border-line bg-surface flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-subtle border border-line">
            <button
              onClick={() => setFormat('normal')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                format === 'normal'
                  ? 'bg-action text-white dark:text-white'
                  : 'text-ink-soft hover:text-ink dark:hover:text-white'
              }`}
            >
              Normal Text
            </button>
            <button
              onClick={() => setFormat('markdown')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                format === 'markdown'
                  ? 'bg-action text-white dark:text-white'
                  : 'text-ink-soft hover:text-ink dark:hover:text-white'
              }`}
            >
              Markdown
            </button>
            <button
              onClick={() => setFormat('json')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                format === 'json'
                  ? 'bg-action text-white dark:text-white'
                  : 'text-ink-soft hover:text-ink dark:hover:text-white'
              }`}
            >
              JSON
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveNormally}
            leftIcon={savedLocally ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Bookmark className="w-3.5 h-3.5 text-amber-500" />}
            className="text-xs rounded-xl"
          >
            {savedLocally ? 'Saved to App' : 'Bookmark'}
          </Button>
        </div>

        {statusNotice && (
          <div className="px-5 py-2.5 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-medium">
            {statusNotice}
          </div>
        )}

        {/* Clean Readable Preview Canvas */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-subtle dark:bg-canvas text-xs sm:text-sm text-ink dark:text-[#E2E0F0] leading-relaxed whitespace-pre-wrap select-text">
          {exportText}
        </div>

        {/* Action Footer */}
        <div className="p-4 sm:p-5 bg-surface border-t border-line flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="text-xs rounded-xl font-bold"
          >
            Save / Print Clean PDF
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopy}
              leftIcon={copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              className="text-xs font-bold rounded-xl"
            >
              {copied ? 'Copied!' : 'Copy'}
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleDownload}
              leftIcon={<Download className="w-3.5 h-3.5" />}
              className="text-xs font-bold rounded-xl"
            >
              {format === 'normal' ? 'Download (.txt)' : `Download (.${format === 'markdown' ? 'md' : 'json'})`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
