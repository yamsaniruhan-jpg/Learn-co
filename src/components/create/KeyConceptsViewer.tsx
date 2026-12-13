import React, { useState } from 'react';
import { KeyConceptItem } from '../../types/creator';
import { Key, Sparkles, BookOpenCheck, Eye, FunctionSquare } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { FormattedMathText, cleanLatexToNormalText } from '../common/FormattedMathText';
import { latexToPlainText } from '../../utils/textSanitizer';

interface KeyConceptsViewerProps {
  keyConcepts: KeyConceptItem[];
  title?: string;
  defaultReaderMode?: 'normal' | 'typeset';
}

export const KeyConceptsViewer: React.FC<KeyConceptsViewerProps> = ({
  keyConcepts,
  title,
  defaultReaderMode = 'normal',
}) => {
  const [readerMode, setReaderMode] = useState<'normal' | 'typeset'>(defaultReaderMode);

  if (!keyConcepts || keyConcepts.length === 0) {
    return <div className="p-8 text-center text-ink-muted text-sm">No key concepts found.</div>;
  }

  const renderMathContent = (content: string) => {
    if (readerMode === 'normal') {
      return latexToPlainText(content);
    }
    return <FormattedMathText text={content} />;
  };

  const renderFormulaBlock = (formula: string) => {
    if (readerMode === 'normal') {
      return (
        <div className="p-3 rounded-xl bg-tint border border-tint-strong text-xs font-semibold text-ink text-center font-sans">
          <span className="text-caption font-bold text-brand-text block uppercase tracking-wider mb-0.5">
            Formula (Normal Reader Mode)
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <Badge variant="primary" size="sm">
            {keyConcepts.length} KEY INVARIANTS & GLOSSARY
          </Badge>
        </div>

        {/* Mode Toggle */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-subtle border border-line text-xs font-bold select-none">
          <button
            onClick={() => setReaderMode('normal')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] whitespace-nowrap shrink-0 ${
              readerMode === 'normal'
                ? 'bg-action text-white shadow-xs'
                : 'text-ink-soft hover:text-ink'
            }`}
            title="Normal Reader Mode: Human-readable plain text without raw LaTeX syntax"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Normal Reader Mode</span>
          </button>
          <button
            onClick={() => setReaderMode('typeset')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] whitespace-nowrap shrink-0 ${
              readerMode === 'typeset'
                ? 'bg-action text-white shadow-xs'
                : 'text-ink-soft hover:text-ink'
            }`}
            title="Typeset Mode: Formatted TeX typography"
          >
            <FunctionSquare className="w-3.5 h-3.5" />
            <span>LaTeX Typeset</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {keyConcepts.map((item, idx) => (
          <div
            key={idx}
            className="p-5 rounded-2xl border border-line bg-surface space-y-3.5 elev-1"
          >
            <div className="flex items-center justify-between">
              <span className="text-caption font-bold uppercase tracking-wider text-brand-text bg-tint px-2 py-0.5 rounded-md tabular-nums">
                Invariant {idx + 1}
              </span>
            </div>

            <h3 className="text-base font-bold text-ink">
              {renderMathContent(item.concept)}
            </h3>

            <div className="text-xs text-ink-soft leading-relaxed">
              {renderMathContent(item.definition)}
            </div>

            {item.formula && renderFormulaBlock(item.formula)}

            <div className="space-y-2 pt-2 border-t border-line text-caption">
              {item.invariant && (
                <div className="text-ink bg-tint p-2.5 rounded-lg border border-tint-strong/40">
                  <strong className="text-brand-text">Conservation Rule:</strong> {renderMathContent(item.invariant)}
                </div>
              )}
              {item.example && (
                <div className="text-ink-muted">
                  <strong className="text-ink-soft">Example:</strong> {renderMathContent(item.example)}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
