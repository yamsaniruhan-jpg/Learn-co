import React, { useState } from 'react';
import { X, Copy, Check, Sparkles, BookOpen, Layers, ExternalLink, HelpCircle, ArrowRight } from 'lucide-react';
import katex from 'katex';
import { cleanLatexToNormalText } from './FormattedMathText';
import { useDialogA11y } from '../../hooks/useDialogA11y';

export interface FormulaInspectionData {
  latex: string;
  sourceContext?: string;
}

interface FormulaInspectorModalProps {
  formulaData: FormulaInspectionData | null;
  onClose: () => void;
  onAskCopilot?: (prompt: string) => void;
}

interface FormulaMetadata {
  name: string;
  domain: string;
  dimensionUnits?: string;
  invariantPrinciple: string;
  variableMap: Record<string, string>;
  keyTakeaway: string;
}

function analyzeFormula(latex: string): FormulaMetadata {
  const norm = latex.toLowerCase();

  if (norm.includes('e = mc') || norm.includes('e=mc')) {
    return {
      name: 'Mass-Energy Equivalence',
      domain: 'Special Relativity / Modern Physics',
      dimensionUnits: 'Joules (kg · m² · s⁻² | [M L² T⁻²])',
      invariantPrinciple: 'Invariance of the speed of light c in all inertial reference frames.',
      variableMap: {
        'E': 'Rest-mass energy of the stationary particle',
        'm': 'Rest mass (invariant inertial mass)',
        'c': 'Speed of light in vacuum (~2.998 × 10⁸ m/s)',
      },
      keyTakeaway: 'Mass and energy are interchangeable manifestations of the same invariant four-momentum norm.',
    };
  }

  if (norm.includes('f\'(c) = 0') || norm.includes('df/dx') || norm.includes('\\nabla')) {
    return {
      name: 'Stationary State / Extremum Condition',
      domain: 'Multivariable Calculus & Optimization',
      dimensionUnits: 'Rate of change ([Units of f] / [Units of x])',
      invariantPrinciple: 'First variation vanishes at local extrema: δJ(u; v) = 0.',
      variableMap: {
        'f(x)': 'Objective functional or potential energy scalar field',
        '∇f': 'Gradient operator pointing toward steepest ascent',
        'c': 'Stationary equilibrium coordinate point',
      },
      keyTakeaway: 'A vanishing derivative is a necessary condition for local optimality, but requires second-order Hessian checking for stability.',
    };
  }

  if (norm.includes('\\int') || norm.includes('integral')) {
    return {
      name: 'Integral Conservation Accumulator',
      domain: 'Calculus & Continuous Systems',
      dimensionUnits: 'Accumulated Measure ([f] · [x])',
      invariantPrinciple: 'Fundamental Theorem of Calculus & Noether conservation laws.',
      variableMap: {
        '∫': 'Continuous Riemann / Lebesgue integral summation',
        'f(x)': 'Density or rate function being accumulated over domain Ω',
        'dx': 'Infinitesimal differential volume/length element',
      },
      keyTakeaway: 'Integrals quantify global invariants (total energy, probability, charge) from local continuous densities.',
    };
  }

  if (norm.includes('\\lambda') || norm.includes('eigen')) {
    return {
      name: 'Eigenvalue Characteristic Spectrum',
      domain: 'Linear Algebra & Quantum Mechanics',
      dimensionUnits: 'Observable Operator Spectrum',
      invariantPrinciple: 'Directional invariance under linear transformation: T(v) = λv.',
      variableMap: {
        'λ': 'Scalar eigenvalue / characteristic root',
        'v': 'Eigenvector / stationary state mode',
        'T': 'Linear transformation or Hermitian operator',
      },
      keyTakeaway: 'Eigenvalues represent the fundamental frequencies, energy levels, or principal expansion axes invariant under coordinate rotations.',
    };
  }

  return {
    name: 'Mathematical Invariant Expression',
    domain: 'Formal STEM Symbolic Representation',
    dimensionUnits: 'Dimensionally Consistent Formulation',
    invariantPrinciple: 'Conservation, algebraic symmetry, or dimensional balance.',
    variableMap: {
      'Variables': 'Symbolic parameters defining the physical or mathematical state space',
    },
    keyTakeaway: 'Focus on quantities that remain invariant when parameters are varied or transformed.',
  };
}

export const FormulaInspectorModal: React.FC<FormulaInspectorModalProps> = ({
  formulaData,
  onClose,
  onAskCopilot,
}) => {
  const [copiedLatex, setCopiedLatex] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const titleId = React.useId();
  const descriptionId = React.useId();
  const dialogRef = useDialogA11y(Boolean(formulaData), onClose);

  if (!formulaData) return null;

  const { latex } = formulaData;
  const normalText = cleanLatexToNormalText(latex);
  const meta = analyzeFormula(latex);

  let renderedHtml = '';
  try {
    renderedHtml = katex.renderToString(latex, {
      displayMode: true,
      throwOnError: false,
    });
  } catch {
    renderedHtml = `<span>${cleanLatexToNormalText(latex)}</span>`;
  }

  const handleCopyLatex = () => {
    navigator.clipboard.writeText(latex);
    setCopiedLatex(true);
    setTimeout(() => setCopiedLatex(false), 2000);
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(normalText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleConsultCopilot = () => {
    if (onAskCopilot) {
      onAskCopilot(`Can you explain the first principles, derivation, and boundary invariants for the equation: $${latex}$?`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16132A] dark:bg-[#050507] animate-in fade-in duration-150">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="relative w-full max-w-lg bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4.5 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between bg-[#F7F5FF] dark:bg-[#18181F]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#6C5CE7] dark:bg-[#CCFF00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id={titleId} className="text-sm font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5 font-display">
                <span>{meta.name}</span>
              </h3>
              <p id={descriptionId} className="text-[11px] text-[#6C5CE7] dark:text-[#CCFF00] font-bold">
                {meta.domain}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close formula inspector"
            className="min-h-[44px] min-w-[44px] p-1.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF] hover:bg-[#ECE8FF] dark:hover:bg-[#1E1E26] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Main Equation Visual Showcase */}
          <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-center space-y-2">
            <span className="text-[10px] font-bold text-[#48436E] dark:text-[#9494A3] uppercase tracking-wider block">
              Symbolic Equation
            </span>
            <div
              className="py-2 overflow-x-auto text-lg sm:text-xl text-[#191536] dark:text-[#FFFFFF] font-serif"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                onClick={handleCopyLatex}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[11px] font-semibold text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copiedLatex ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3 text-[#48436E] dark:text-[#9494A3]" />}
                <span>{copiedLatex ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
              </button>
              <button
                onClick={handleCopyText}
                className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[11px] font-semibold text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copiedText ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3 text-[#48436E] dark:text-[#9494A3]" />}
                <span>{copiedText ? 'Copied Plain Text' : 'Copy Normal Text'}</span>
              </button>
            </div>
          </div>

          {/* Core Invariant & Dimensional Analysis */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-3 rounded-xl bg-[#ECE8FF] dark:bg-[#1E193A] border-2 border-[#8C7DF2] dark:border-[#5547B8] space-y-1">
              <span className="text-[10px] font-bold text-[#4737C9] dark:text-[#A598FF] uppercase tracking-wider block">
                Governing Invariant
              </span>
              <p className="text-[11px] text-[#191536] dark:text-[#FFFFFF] leading-snug">
                {meta.invariantPrinciple}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#ECE8FF] dark:bg-[#1E193A] border-2 border-[#8C7DF2] dark:border-[#5547B8] space-y-1">
              <span className="text-[10px] font-bold text-[#4737C9] dark:text-[#A598FF] uppercase tracking-wider block">
                Dimensional Units
              </span>
              <p className="text-[11px] font-mono text-[#191536] dark:text-[#FFFFFF] leading-snug">
                {meta.dimensionUnits}
              </p>
            </div>
          </div>

          {/* Variable Breakdown */}
          <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2 text-xs">
            <span className="text-[10px] font-bold text-[#48436E] dark:text-[#9494A3] uppercase tracking-wider block">
              Parameter & Variable Decomposition
            </span>
            <div className="space-y-1.5">
              {Object.entries(meta.variableMap).map(([sym, def], i) => (
                <div key={i} className="flex items-start gap-2 text-[11px]">
                  <span className="px-1.5 py-0.5 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] font-mono font-bold text-[#6C5CE7] dark:text-[#CCFF00] shrink-0">
                    {sym}
                  </span>
                  <span className="text-[#48436E] dark:text-[#B8B8C6]">{def}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Key Pedagogical Takeaway */}
          <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] text-xs space-y-1">
            <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">
              First-Principles Takeaway
            </span>
            <p className="text-[11px] text-[#191536] dark:text-[#FFFFFF]">
              {meta.keyTakeaway}
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between bg-[#F7F5FF] dark:bg-[#18181F]">
          <button
            onClick={onClose}
            className="min-h-[44px] px-3.5 py-1.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-semibold text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#ECE8FF] dark:hover:bg-[#1E1E26] transition-colors cursor-pointer"
          >
            Close
          </button>

          {onAskCopilot && (
            <button
              onClick={handleConsultCopilot}
              className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] border-2 border-[#4737C9] text-white dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] dark:border-[#99BF00] dark:text-[#09090B] text-xs font-bold flex items-center gap-1.5 shadow-[0_2px_0_#4737C9] dark:shadow-[0_2px_0_#99BF00] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask Copilot About Invariant</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
