import React, { useState } from 'react';
import { NotesContent } from '../../types/creator';
import { BookOpen, FunctionSquare, Layers, Eye, Sparkles } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { FormattedMathText, cleanLatexToNormalText } from '../common/FormattedMathText';
import { latexToPlainText } from '../../utils/textSanitizer';

interface NotesViewerProps {
  notes: NotesContent;
  title?: string;
  defaultReaderMode?: 'normal' | 'typeset';
}

export const NotesViewer: React.FC<NotesViewerProps> = ({
  notes,
  title,
  defaultReaderMode = 'normal',
}) => {
  const [readerMode, setReaderMode] = useState<'normal' | 'typeset'>(defaultReaderMode);

  if (!notes) {
    return <div className="p-8 text-center text-ink-muted text-sm">No lecture notes found.</div>;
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
        <div className="p-3 rounded-xl bg-tint border border-tint-strong text-xs sm:text-sm font-semibold text-ink text-center font-sans shadow-2xs">
          <span className="text-caption font-bold text-brand-text block uppercase tracking-wider mb-0.5">
            Equation (Reader Format)
          </span>
          {cleanLatexToNormalText(formula)}
        </div>
      );
    }

    return (
      <div className="p-3 rounded-xl bg-subtle border border-line text-xs sm:text-sm text-center">
        <FormattedMathText text={`$$${formula.replace(/^\$\$|\$\$/g, '')}$$`} />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Title & Reader Mode Toggle Bar */}
      <div className="space-y-3 border-b border-line pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge variant="primary" size="sm">
              STRUCTURED LECTURE COMPENDIUM
            </Badge>
          </div>

          {/* Reader Mode Format Toggle */}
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

        <h2 className="text-xl sm:text-2xl font-black text-ink">
          {notes.title || title || 'Analytical Lecture Notes'}
        </h2>
        {notes.overview && (
          <div className="text-xs sm:text-sm text-ink-soft leading-relaxed font-medium">
            {renderMathContent(notes.overview)}
          </div>
        )}
      </div>

      {/* Sections */}
      {notes.sections && notes.sections.length > 0 && (
        <div className="space-y-6">
          {notes.sections.map((section, idx) => (
            <div
              key={idx}
              className="p-5 sm:p-6 rounded-2xl border border-line bg-surface space-y-4 elev-1"
            >
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-tint text-brand-text font-bold text-xs flex items-center justify-center tabular-nums">
                  {idx + 1}
                </span>
                <span>{renderMathContent(section.heading)}</span>
              </h3>

              <div className="text-xs sm:text-sm text-ink-soft leading-relaxed space-y-3 font-normal">
                {section.markdownContent.split('\n\n').map((para, pIdx) => (
                  <div key={pIdx}>{renderMathContent(para)}</div>
                ))}
              </div>

              {section.formulas && section.formulas.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-line">
                  <span className="text-caption font-bold uppercase tracking-wider text-ink-muted">
                    Governing Equations ({readerMode === 'normal' ? 'Reader Format' : 'LaTeX Typeset'})
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {section.formulas.map((f, fIdx) => (
                      <React.Fragment key={fIdx}>
                        {renderFormulaBlock(f)}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Step-by-Step Derivations */}
      {notes.keyDerivations && notes.keyDerivations.length > 0 && (
        <div className="space-y-4 pt-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-soft flex items-center gap-2">
            <FunctionSquare className="w-4 h-4 text-brand-text" />
            <span>Formal Mathematical Derivations</span>
          </h4>

          <div className="space-y-4">
            {notes.keyDerivations.map((d, idx) => (
              <div
                key={idx}
                className="p-5 rounded-xl border border-tint-strong bg-tint space-y-3"
              >
                <h5 className="text-xs sm:text-sm font-bold text-ink">
                  {renderMathContent(d.name)}
                </h5>
                <ol className="space-y-2 text-xs text-ink-soft font-medium list-decimal list-inside">
                  {d.steps.map((step, sIdx) => (
                    <li key={sIdx} className="leading-relaxed pl-1">
                      {renderMathContent(step)}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
