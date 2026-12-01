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
    return <div className="p-8 text-center text-slate-400 text-sm">No summary content found.</div>;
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
        <div className="p-3 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] border-2 border-[#A99DF5] dark:border-[#2C2C38] text-xs font-semibold text-[#191536] dark:text-white text-center font-sans">
          <span className="text-[10px] font-bold text-[#6C5CE7] dark:text-[#CCFF00] block uppercase tracking-wider mb-0.5">
            Equation (Reader Mode)
          </span>
          {cleanLatexToNormalText(formula)}
        </div>
      );
    }

    return (
      <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs text-center">
        <FormattedMathText text={`$$${formula.replace(/^\$\$|\$\$/g, '')}$$`} />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Mode Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] pb-3">
        <Badge variant="primary" size="sm">
          EXECUTIVE CONCEPTUAL SYNTHESIS
        </Badge>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-bold select-none">
          <button
            onClick={() => setReaderMode('normal')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer min-h-[36px] whitespace-nowrap ${
              readerMode === 'normal'
                ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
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
                ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
            }`}
            title="Typeset Mode: Formatted TeX typography"
          >
            <FunctionSquare className="w-3.5 h-3.5" />
            <span>LaTeX Typeset</span>
          </button>
        </div>
      </div>

      {/* Executive Summary Card */}
      <div className="p-6 rounded-2xl border-2 border-[#A99DF5] dark:border-[#2C2C38] bg-[#ECE8FF] dark:bg-[#18181F] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-3">
        <div className="flex items-center gap-2 text-[#6C5CE7] dark:text-[#CCFF00]">
          <Sparkles className="w-4 h-4" />
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Executive Synthesis &amp; Core Principles
          </h3>
        </div>
        <div className="text-sm text-[#191536] dark:text-[#E2E0F0] leading-relaxed space-y-3">
          {summary.executiveSummary.split('\n\n').map((paragraph, idx) => (
            <div key={idx}>{renderMathContent(paragraph)}</div>
          ))}
        </div>
      </div>

      {/* Theorems and Principles Accordion */}
      {summary.theoremsAndPrinciples && summary.theoremsAndPrinciples.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
              Foundational Theorems &amp; Governing Laws ({summary.theoremsAndPrinciples.length})
            </h4>
          </div>

          <div className="space-y-3">
            {summary.theoremsAndPrinciples.map((theorem, idx) => {
              const isExpanded = !!expandedTheorems[idx];
              return (
                <div
                  key={idx}
                  className="p-4 rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] transition-colors space-y-3"
                >
                  <div
                    onClick={() => toggleTheorem(idx)}
                    className="flex items-center justify-between cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-[#ECE8FF] dark:bg-[#1E1E26] text-[#6C5CE7] dark:text-[#CCFF00] font-bold text-xs flex items-center justify-center tabular-nums">
                        {idx + 1}
                      </span>
                      <h5 className="text-sm font-bold text-[#191536] dark:text-white">
                        {renderMathContent(theorem.name)}
                      </h5>
                    </div>
                    <button className="text-[#5F5A88] dark:text-[#9494A3]">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="space-y-3 pt-3 text-xs text-[#48436E] dark:text-[#B8B8C6] border-t-2 border-[#ECE8FF] dark:border-[#2C2C38]">
                      <div className="leading-relaxed font-medium text-[#191536] dark:text-white">{renderMathContent(theorem.statement)}</div>

                      {theorem.formula && renderFormulaBlock(theorem.formula)}

                      {theorem.significance && (
                        <div className="text-[11px] text-[#5F5A88] dark:text-[#9494A3]">
                          <strong className="text-[#191536] dark:text-white">Pedagogical Significance:</strong> {renderMathContent(theorem.significance)}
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
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3]">
            Diagnostic Pitfalls &amp; Ground-Truth Corrections
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.misconceptions.map((m, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] space-y-3"
              >
                <div className="flex items-start gap-2 text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Frequent Misconception
                    </span>
                    <div className="text-xs font-semibold text-[#191536] dark:text-white mt-0.5">
                      {renderMathContent(m.misconception)}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-emerald-600 dark:text-emerald-400 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38] pt-3">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      First-Principles Correction
                    </span>
                    <div className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-0.5 leading-relaxed">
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
        <div className="p-4 rounded-2xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#191536] dark:text-white">
            <ListChecks className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
            <span>Mastery Next Steps</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#48436E] dark:text-[#B8B8C6]">
            {summary.actionableTakeaways.map((takeaway, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#6C5CE7] dark:text-[#CCFF00] font-bold">•</span>
                <span>{renderMathContent(takeaway)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
