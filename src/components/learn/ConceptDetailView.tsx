import React, { useState } from 'react';
import { ConceptDetail, SubjectId } from '../../types/curriculum';
import { InteractiveWidgets } from './InteractiveWidgets';
import { FormattedMathText } from '../common/FormattedMathText';
import { Button } from '../ui/Button';
import {
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Activity,
  Layers,
  Sparkles,
  ArrowRight,
  Clock,
  Award,
  ChevronRight,
  HelpCircle,
  XCircle,
  Download,
  Printer,
} from 'lucide-react';
import { conceptToMarkdown, printCleanConceptPdf } from '../../utils/pdfExport';

interface ConceptDetailViewProps {
  concept: ConceptDetail;
  chapterTitle?: string;
  topicTitle?: string;
  subjectName?: string;
  onStartPractice: (conceptId: string, subjectId: SubjectId, topicTitle?: string) => void;
  onNavigateConcept: (conceptId: string) => void;
  onBack: () => void;
}

export const ConceptDetailView: React.FC<ConceptDetailViewProps> = ({
  concept,
  chapterTitle,
  topicTitle,
  subjectName,
  onStartPractice,
  onNavigateConcept,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'theory' | 'examples' | 'pitfalls' | 'simulator' | 'graph'>('theory');
  const [selectedMiniAnswer, setSelectedMiniAnswer] = useState<number | null>(null);
  const [showMiniExplanation, setShowMiniExplanation] = useState<boolean>(false);
  const [revealedSolutionSteps, setRevealedSolutionSteps] = useState<Record<string, boolean>>({});

  const toggleSolution = (exampleId: string) => {
    setRevealedSolutionSteps((prev) => ({ ...prev, [exampleId]: !prev[exampleId] }));
  };

  const isMiniCorrect =
    selectedMiniAnswer !== null &&
    concept.miniCheckQuestion &&
    selectedMiniAnswer === concept.miniCheckQuestion.correctIndex;

  const handleDownloadMarkdown = () => {
    const md = conceptToMarkdown(concept, { subjectName, chapterTitle, topicTitle });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${concept.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="concept-topbar">
        <div className="concept-crumbs">
          <button type="button" onClick={onBack}>Curriculum</button>
          <ChevronRight size={13} />
          <span>{subjectName || 'STEM'}</span>
          {chapterTitle && <><ChevronRight size={13} /><span>{chapterTitle}</span></>}
          {topicTitle && <><ChevronRight size={13} /><span className="is-current">{topicTitle}</span></>}
        </div>
        <div className="concept-actions">
          <button type="button" onClick={handleDownloadMarkdown} title="Download as Markdown"><Download size={15} /><span>Export</span></button>
          <button type="button" onClick={() => printCleanConceptPdf(concept, { subjectName, chapterTitle, topicTitle })} title="Print or save as PDF"><Printer size={15} /><span>Print</span></button>
          <Button size="sm" onClick={() => onStartPractice(concept.id, concept.subjectId, topicTitle)} leftIcon={<Zap size={15} />}>Practice</Button>
        </div>
      </div>

      <header className="concept-head">
        <div className="concept-tags">
          <span className="concept-tag is-primary">{subjectName || concept.subjectId}</span>
          <span className="concept-tag capitalize">{concept.difficulty.replace(/_/g, ' ')}</span>
          <span className="concept-tag"><Clock size={12} /> {concept.estimatedMinutes} min</span>
          <span className="concept-tag"><Award size={12} /> +{concept.xpReward} XP</span>
        </div>
        <h1><FormattedMathText text={concept.title} inline /></h1>
        <p><FormattedMathText text={concept.summary} inline /></p>
      </header>

      <div className="concept-tabs" role="tablist" aria-label="Lesson sections">
        {[
          { id: 'theory' as const, label: 'Theory', icon: <BookOpen size={15} /> },
          ...(concept.workedExamples?.length ? [{ id: 'examples' as const, label: `Examples (${concept.workedExamples.length})`, icon: <CheckCircle2 size={15} /> }] : []),
          ...(concept.commonPitfalls?.length ? [{ id: 'pitfalls' as const, label: `Pitfalls (${concept.commonPitfalls.length})`, icon: <AlertTriangle size={15} /> }] : []),
          ...(concept.interactiveWidget ? [{ id: 'simulator' as const, label: 'Simulator', icon: <Activity size={15} /> }] : []),
          { id: 'graph' as const, label: 'Prerequisites', icon: <Layers size={15} /> },
        ].map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)}>
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="space-y-6">
        {/* 1. THEORY TAB */}
        {activeTab === 'theory' && (
          <div className="space-y-6">
            {/* Formal Definition */}
            <div className="p-5 rounded-xl bg-surface border border-line elev-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-text mb-2 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                Formal Mathematical / Scientific Definition
              </h3>
              <div className="text-sm text-ink leading-relaxed">
                <FormattedMathText text={concept.formalDefinition} />
              </div>
            </div>

            {/* First Principles Intuition */}
            <div className="p-5 rounded-xl bg-subtle border border-line">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                First-Principles Intuition
              </h3>
              <div className="text-sm text-ink dark:text-[#E2E0F0] leading-relaxed">
                <FormattedMathText text={concept.intuitiveExplanation} />
              </div>
            </div>

            {/* Key Formulas */}
            {concept.keyFormulas && concept.keyFormulas.length > 0 && (
              <div className="p-5 rounded-xl bg-surface border border-line elev-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-soft mb-3">
                  Key Governing Invariants & Formulas
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {concept.keyFormulas.map((f, i) => (
                    <div key={i} className="p-3.5 rounded-xl bg-subtle border border-line">
                      <div className="text-xs font-bold text-brand-text mb-1">{f.label}</div>
                      <div className="text-sm font-medium text-ink mb-1.5 overflow-x-auto py-1">
                        <FormattedMathText text={f.latex.startsWith('$') ? f.latex : `$${f.latex}$`} />
                      </div>
                      <div className="text-xs text-ink-soft">
                        <FormattedMathText text={f.explanation} inline />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Key Observations */}
            {concept.keyObservations && concept.keyObservations.length > 0 && (
              <div className="p-5 rounded-xl bg-surface border border-line elev-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-3">
                  Critical Observations & Pro Tips
                </h3>
                <ul className="space-y-2">
                  {concept.keyObservations.map((obs, i) => (
                    <li key={i} className="text-xs sm:text-sm text-ink dark:text-[#E2E0F0] flex items-start gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">•</span>
                      <div className="flex-1">
                        <FormattedMathText text={obs} inline />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Mini Diagnostic Check */}
            {concept.miniCheckQuestion && (
              <div className="p-5 rounded-xl bg-tint dark:bg-subtle border border-tint-strong dark:border-line">
                <div className="flex items-center gap-2 mb-3">
                  <HelpCircle className="w-4 h-4 text-brand-text" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-brand-text">
                    Quick Diagnostic Check
                  </h4>
                </div>

                <div className="text-sm font-bold text-ink mb-3">
                  <FormattedMathText text={concept.miniCheckQuestion.prompt} />
                </div>

                <div className="space-y-2 mb-4">
                  {concept.miniCheckQuestion.options.map((opt, idx) => {
                    const isSelected = selectedMiniAnswer === idx;
                    const isCorrect = idx === concept.miniCheckQuestion!.correctIndex;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setSelectedMiniAnswer(idx);
                          setShowMiniExplanation(true);
                        }}
                        className={`w-full text-left p-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          showMiniExplanation && isCorrect
                            ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54] text-emerald-800 dark:text-emerald-300'
                            : showMiniExplanation && isSelected && !isCorrect
                            ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300'
                            : isSelected
                            ? 'bg-surface dark:bg-hover border-brand text-ink'
                            : 'bg-surface border-line text-ink-soft dark:text-[#E2E0F0] hover:border-brand'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <FormattedMathText text={opt} inline />
                          {showMiniExplanation && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                          {showMiniExplanation && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {showMiniExplanation && (
                  <div
                    className={`p-3 rounded-xl text-xs leading-relaxed border ${
                      isMiniCorrect
                        ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-300 border-[#34B88A] dark:border-[#1E6F54]'
                        : 'bg-[#FFE0E2] dark:bg-[#361116] text-rose-800 dark:text-rose-300 border-[#E86D72] dark:border-[#8F2833]'
                    }`}
                  >
                    <span className="font-bold">{isMiniCorrect ? 'Correct! ' : 'Incorrect. '}</span>
                    <FormattedMathText text={concept.miniCheckQuestion.explanation} inline />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 2. WORKED EXAMPLES TAB */}
        {activeTab === 'examples' && (
          <div className="space-y-4">
            {concept.workedExamples.map((ex, index) => {
              const isRevealed = revealedSolutionSteps[ex.id] || false;
              return (
                <div key={ex.id} className="p-5 rounded-xl bg-surface border border-line elev-1 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-brand-text tabular-nums">
                      Worked Example {index + 1}: {ex.title}
                    </span>
                    <span className="text-caption px-2.5 py-0.5 rounded-lg bg-subtle border border-line text-ink-soft font-bold capitalize">
                      {ex.difficulty}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-ink p-3.5 rounded-xl bg-subtle border border-line">
                    <FormattedMathText text={ex.problemStatement} />
                  </div>

                  <div>
                    <button
                      onClick={() => toggleSolution(ex.id)}
                      className="text-xs text-brand-text hover:underline font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {isRevealed ? 'Hide Step-by-Step Solution' : 'Reveal Step-by-Step Solution'}
                    </button>
                  </div>

                  {isRevealed && (
                    <div className="space-y-3 pt-2 border-t border-line">
                      <div className="space-y-1.5">
                        {ex.stepByStepSolution.map((step, sIdx) => (
                          <div key={sIdx} className="text-xs text-ink dark:text-[#E2E0F0] flex items-start gap-2">
                            <span className="font-mono text-brand-text font-bold shrink-0 tabular-nums">{sIdx + 1}.</span>
                            <div className="flex-1">
                              <FormattedMathText text={step} inline />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-xs">
                        <span className="font-bold text-emerald-800 dark:text-emerald-300">Final Answer: </span>
                        <span className="text-emerald-900 dark:text-emerald-200 font-bold">
                          <FormattedMathText text={ex.finalAnswer} inline />
                        </span>
                      </div>

                      <div className="text-xs text-ink-soft italic">
                        <span className="font-bold text-ink">Key Takeaway: </span>
                        <FormattedMathText text={ex.keyTakeaway} inline />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 3. COMMON PITFALLS TAB */}
        {activeTab === 'pitfalls' && (
          <div className="space-y-4">
            {concept.commonPitfalls.map((pit, idx) => (
              <div key={pit.id || idx} className="p-5 rounded-xl bg-surface border border-[#E86D72] dark:border-[#8F2833] elev-1 space-y-3">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-sm">
                  <AlertTriangle className="w-4 h-4" />
                  <h4 className="tabular-nums">Trap #{idx + 1}: {pit.trapTitle}</h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] text-rose-900 dark:text-rose-200">
                    <span className="font-bold uppercase tracking-wider block text-caption text-rose-700 dark:text-rose-300 mb-1">
                      Flawed Reasoning (The Trap)
                    </span>
                    <FormattedMathText text={pit.flawedReasoning} inline />
                  </div>

                  <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-emerald-900 dark:text-emerald-200">
                    <span className="font-bold uppercase tracking-wider block text-caption text-emerald-700 dark:text-emerald-300 mb-1">
                      Correct Invariant Understanding
                    </span>
                    <FormattedMathText text={pit.correctConcept} inline />
                  </div>
                </div>

                {pit.counterExample && (
                  <div className="p-3 rounded-xl bg-subtle border border-line text-xs font-mono text-ink dark:text-[#E2E0F0]">
                    <span className="font-bold text-ink-muted uppercase text-caption block mb-0.5">Counterexample:</span>
                    <FormattedMathText text={pit.counterExample} inline />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 4. SIMULATOR TAB */}
        {activeTab === 'simulator' && concept.interactiveWidget && (
          <div>
            <InteractiveWidgets type={concept.interactiveWidget} />
          </div>
        )}

        {/* 5. PREREQUISITES & GRAPH TAB */}
        {activeTab === 'graph' && (
          <div className="space-y-5">
            <div className="p-5 rounded-xl bg-surface border border-line elev-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-soft mb-3">
                Prerequisites (Master Before Studying This)
              </h3>
              {concept.prerequisites && concept.prerequisites.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {concept.prerequisites.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onNavigateConcept(p.id)}
                      className="p-3 text-left rounded-xl bg-subtle border border-line hover:border-brand transition-colors flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-bold text-ink">{p.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-ink-soft">This is a foundational concept with direct first-principles axioms.</p>
              )}
            </div>

            <div className="p-5 rounded-xl bg-surface border border-line elev-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-soft mb-3">
                Related Next Concepts in Curriculum
              </h3>
              {concept.relatedConcepts && concept.relatedConcepts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {concept.relatedConcepts.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => onNavigateConcept(r.id)}
                      className="p-3 text-left rounded-xl bg-tint dark:bg-hover border border-tint-strong dark:border-line hover:border-brand transition-colors flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-bold text-ink">{r.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-brand-text shrink-0" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-ink-soft">Proceed to practice to reinforce understanding!</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Ready to Practice Sticky Trigger */}
      <div className="p-4 rounded-xl bg-tint dark:bg-subtle border border-tint-strong dark:border-line flex flex-wrap items-center justify-between gap-3 elev-1">
        <div>
          <div className="text-sm font-bold text-ink flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-500" />
            <span>Ready to test your concept retention?</span>
          </div>
          <div className="text-xs text-ink-soft tabular-nums">
            Launch a calibrated 5-question problem ladder (+5 XP per correct answer)
          </div>
        </div>

        <button
          onClick={() => onStartPractice(concept.id, concept.subjectId, topicTitle)}
          className="px-5 py-2.5 bg-action hover:bg-action-hover text-white border border-action rounded-xl text-xs font-bold elev-1 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Zap className="w-4 h-4 fill-current" />
          <span>Launch 5-Question Ladder</span>
        </button>
      </div>
    </div>
  );
};
