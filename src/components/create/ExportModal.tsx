import React, { useState } from 'react';
import { CreatorResource } from '../../types/creator';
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

export const ExportModal: React.FC<ExportModalProps> = ({
  resource,
  isOpen,
  onClose,
}) => {
  const [format, setFormat] = useState<'normal' | 'markdown' | 'json'>('normal');
  const [copied, setCopied] = useState<boolean>(false);
  const [savedLocally, setSavedLocally] = useState<boolean>(false);

  if (!isOpen) return null;

  const normalText = resourceToPlainText(resource);

  const generateMarkdown = (): string => {
    let md = `# ${toCleanDocumentText(resource.title)}\n\n`;
    md += `**Subject**: ${resource.subjectId.toUpperCase()} | **Difficulty**: ${resource.difficulty} | **Version**: v${resource.version}\n\n---\n\n`;

    if (resource.resourceType === 'slides' && resource.content.slides) {
      resource.content.slides.forEach((s: any, idx: number) => {
        md += `## Slide ${idx + 1}: ${toCleanDocumentText(s.title)}\n\n`;
        if (s.subtitle) md += `*${toCleanDocumentText(s.subtitle)}*\n\n`;
        if (s.bullets) {
          s.bullets.forEach((b: string) => {
            md += `* ${toCleanDocumentText(b)}\n`;
          });
          md += `\n`;
        }
        if (s.calloutFormula) md += `> Formula: ${toCleanDocumentText(s.calloutFormula)}\n\n`;
        if (s.speakerNotes) md += `**Speaker Notes**: ${toCleanDocumentText(s.speakerNotes)}\n\n`;
        md += `---\n\n`;
      });
    } else if (resource.resourceType === 'flashcards' && resource.content.flashcards) {
      md += `## Flashcard Deck (${resource.content.flashcards.length} Cards)\n\n`;
      resource.content.flashcards.forEach((fc: any, idx: number) => {
        md += `### Card ${idx + 1}: ${toCleanDocumentText(fc.front)}\n\n`;
        md += `**Answer**: ${toCleanDocumentText(fc.back)}\n\n`;
        if (fc.formula) md += `Formula: ${toCleanDocumentText(fc.formula)}\n\n`;
      });
    } else if (resource.resourceType === 'quiz' && resource.content.quiz) {
      md += `## Diagnostic Quiz\n\n`;
      resource.content.quiz.forEach((q: any, idx: number) => {
        md += `### Question ${idx + 1}: ${toCleanDocumentText(q.question)}\n\n`;
        q.options.forEach((opt: string, oIdx: number) => {
          md += `* [${oIdx === q.correctIndex ? 'x' : ' '}] ${String.fromCharCode(65 + oIdx)}. ${toCleanDocumentText(opt)}\n`;
        });
        md += `\n**Explanation**: ${toCleanDocumentText(q.explanation)}\n\n`;
      });
    } else if (resource.resourceType === 'summary' && resource.content.summary) {
      md += `## Executive Summary\n\n${toCleanDocumentText(resource.content.summary.executiveSummary)}\n\n`;
    } else {
      md += normalText;
    }

    return md;
  };

  const exportText =
    format === 'normal'
      ? normalText
      : format === 'markdown'
      ? generateMarkdown()
      : JSON.stringify(resource, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(exportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleDownload = () => {
    const ext = format === 'normal' ? 'txt' : format === 'markdown' ? 'md' : 'json';
    const filename = `${resource.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}.${ext}`;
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
    URL.revokeObjectURL(url);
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
      setTimeout(() => setSavedLocally(false), 2500);
    } catch (_) {}
  };

  const handlePrint = () => {
    printCleanResourcePdf(resource);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#16132A] dark:bg-[#050507] animate-in fade-in duration-150">
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 sm:p-6 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F]">
          <div className="flex items-center gap-3">
            <img src="/logo-mark.png" alt="LearnCo" className="w-9 h-9 rounded-xl object-cover border-2 border-[#A99DF5] dark:border-[#2C2C38] shrink-0" />
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#6C5CE7] dark:text-[#CCFF00]">
                Save &amp; Export Clean Study File
              </span>
              <h2 className="text-base sm:text-lg font-black text-[#191536] dark:text-white font-display">
                {toCleanDocumentText(resource.title)}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white hover:bg-[#ECE8FF] dark:hover:bg-[#2C2C38] rounded-xl transition-colors cursor-pointer"
            aria-label="Close export modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Format Selector (Default: Normal Text) */}
        <div className="p-4 sm:p-5 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            <button
              onClick={() => setFormat('normal')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                format === 'normal'
                  ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                  : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
              }`}
            >
              Normal Text
            </button>
            <button
              onClick={() => setFormat('markdown')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                format === 'markdown'
                  ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                  : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
              }`}
            >
              Markdown
            </button>
            <button
              onClick={() => setFormat('json')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                format === 'json'
                  ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                  : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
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

        {/* Clean Readable Preview Canvas */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-[#F7F5FF] dark:bg-[#09090B] text-xs sm:text-sm text-[#191536] dark:text-[#E2E0F0] leading-relaxed whitespace-pre-wrap select-text">
          {exportText}
        </div>

        {/* Action Footer */}
        <div className="p-4 sm:p-5 bg-[#FFFFFF] dark:bg-[#111114] border-t-2 border-[#ECE8FF] dark:border-[#2C2C38] flex flex-wrap items-center justify-between gap-3">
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
