import React, { useState } from 'react';
import { SummaryContent } from '../../types/creator';
import {
  FileText,
  AlertTriangle,
  CheckCircle2,
  ListChecks,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Eye,
  FunctionSquare,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { FormattedMathText, cleanLatexToNormalText } from '../common/FormattedMathText';
import { latexToPlainText } from '../../utils/textSanitizer';

interface SummaryViewerProps {
  summary: SummaryContent;
  title?: string;
  defaultReaderMode?: 'normal' | 'typeset';
}

export const SummaryViewer: React.FC<SummaryViewerProps> = ({
  summary,
  title,
  defaultReaderMode = 'normal',
}) => {
  const [expandedTheorems, setExpandedTheorems] = useState<Record<number, boolean>>({
    0: true,
  });
  const [readerMode, setReaderMode] = useState<'normal' | 'typeset'>(defaultReaderMode);

  if (!summary) {
    return <div className="p-8 text-center text-ink-muted text-sm">No summary content found.</div>;
  }

  const toggleTheorem = (idx: number) => {
    setExpandedTheorems((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const renderMathContent = (content: string) => {
    if (readerMode === 'normal') {
      return latexToPlainText(content);
    }
    return <FormattedMathText text={content} />;
  };

  const renderFormulaBlock = (formula: string) => {
    if (readerMode === 'normal') {
      return (
        <div className="p-3 rounded-xl bg-tint dark:bg-subtle border border-tint-strong dark:border-line text-xs font-semibold text-ink dark:text-white text-center font-sans">
          <span className="text-caption font-bold text-brand-text block uppercase tracking-wider mb-0.5">
            Equation (Reader Mode)
          </span>
          {cleanLatexToNormalText(formula)}
        </div>
      );
    }

    return (
      <div className="p-3 rounded-xl bg-subtle border border-line text-xs text-center">
        <FormattedMathText text={`$$${formula.replace(/^\$\$|\$\$/g, '')}$$`} />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Mode Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <Badge variant="primary" size="sm">
          EXECUTIVE CONCEPTUAL SYNTHESIS
        </Badge>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-subtle border border-line text-xs font-bold select-none">
          <button
            onClick={() => setReaderMode('normal')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer min-h-[36px] whitespace-nowrap ${
              readerMode === 'normal'
                ? 'bg-action text-white dark:text-white'
                : 'text-ink-soft hover:text-ink dark:hover:text-white'
            }`}
            title="Normal Reader Mode: Human-readable plain text without raw LaTeX syntax"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Normal Reader Mode</span>
          </button>
          <button
            onClick={() => setReaderMode('typeset')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer min-h-[36px] whitespace-nowrap ${
              readerMode === 'typeset'
                ? 'bg-action text-white dark:text-white'
                : 'text-ink-soft hover:text-ink dark:hover:text-white'
            }`}
            title="Typeset Mode: Formatted TeX typography"
          >
            <FunctionSquare className="w-3.5 h-3.5" />
            <span>LaTeX Typeset</span>
          </button>
        </div>
      </div>

      {/* Executive Summary Card */}
      <div className="p-6 rounded-2xl border border-tint-strong dark:border-line bg-tint dark:bg-subtle elev-1 space-y-3">
        <div className="flex items-center gap-2 text-brand-text">
          <Sparkles className="w-4 h-4" />
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Executive Synthesis &amp; Core Principles
          </h3>
        </div>
        <div className="text-sm text-ink dark:text-[#E2E0F0] leading-relaxed space-y-3">
          {summary.executiveSummary.split('\n\n').map((paragraph, idx) => (
            <div key={idx}>{renderMathContent(paragraph)}</div>
          ))}
        </div>
      </div>

      {/* Theorems and Principles Accordion */}
      {summary.theoremsAndPrinciples && summary.theoremsAndPrinciples.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted tabular-nums">
              Foundational Theorems &amp; Governing Laws ({summary.theoremsAndPrinciples.length})
            </h4>
          </div>

          <div className="space-y-3">
            {summary.theoremsAndPrinciples.map((theorem, idx) => {
              const isExpanded = !!expandedTheorems[idx];
              return (
                <div
                  key={idx}
                  className="p-4 rounded-2xl border border-line bg-surface transition-colors space-y-3"
                >
                  <div
                    onClick={() => toggleTheorem(idx)}
                    className="flex items-center justify-between cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-tint dark:bg-hover text-brand-text font-bold text-xs flex items-center justify-center tabular-nums">
                        {idx + 1}
                      </span>
                      <h5 className="text-sm font-bold text-ink dark:text-white">
                        {renderMathContent(theorem.name)}
                      </h5>
                    </div>
                    <button className="text-ink-muted">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="space-y-3 pt-3 text-xs text-ink-soft border-t border-line">
                      <div className="leading-relaxed font-medium text-ink dark:text-white">{renderMathContent(theorem.statement)}</div>

                      {theorem.formula && renderFormulaBlock(theorem.formula)}

                      {theorem.significance && (
                        <div className="text-caption text-ink-muted">
                          <strong className="text-ink dark:text-white">Pedagogical Significance:</strong> {renderMathContent(theorem.significance)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Common Misconceptions & Corrections Grid */}
      {summary.misconceptions && summary.misconceptions.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Diagnostic Pitfalls &amp; Ground-Truth Corrections
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.misconceptions.map((m, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-line bg-surface space-y-3"
              >
                <div className="flex items-start gap-2 text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-caption font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Frequent Misconception
                    </span>
                    <div className="text-xs font-semibold text-ink dark:text-white mt-0.5">
                      {renderMathContent(m.misconception)}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-emerald-600 dark:text-emerald-400 border-t border-line pt-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-caption font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      First-Principles Correction
                    </span>
                    <div className="text-xs text-ink-soft mt-0.5 leading-relaxed">
                      {renderMathContent(m.correction)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actionable Takeaways */}
      {summary.actionableTakeaways && summary.actionableTakeaways.length > 0 && (
        <div className="p-4 rounded-2xl bg-subtle border border-line space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink dark:text-white">
            <ListChecks className="w-4 h-4 text-brand-text" />
            <span>Mastery Next Steps</span>
          </div>
          <ul className="space-y-1.5 text-xs text-ink-soft">
            {summary.actionableTakeaways.map((takeaway, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-brand-text font-bold">•</span>
                <span>{renderMathContent(takeaway)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
