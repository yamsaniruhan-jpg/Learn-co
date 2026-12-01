import React, { useState } from 'react';
import { ConceptDetail, SubjectId } from '../../types/curriculum';
import { InteractiveWidgets } from './InteractiveWidgets';
import { FormattedMathText } from '../common/FormattedMathText';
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
      {/* Breadcrumb & Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5F5A88] dark:text-[#9494A3]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button onClick={onBack} className="hover:text-[#4737C9] dark:hover:text-[#CCFF00] font-bold cursor-pointer">
            Curriculum
          </button>
          <ChevronRight className="w-3.5 h-3.5" />
          <span>{subjectName || 'STEM'}</span>
          {chapterTitle && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="truncate max-w-[160px]">{chapterTitle}</span>
            </>
          )}
          {topicTitle && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="truncate max-w-[160px] text-[#191536] dark:text-[#FFFFFF] font-bold">{topicTitle}</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            title="Download clean Markdown study sheet"
            className="px-3 py-2 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
            <span>Export .md</span>
          </button>
          <button
            type="button"
            onClick={() => printCleanConceptPdf(concept, { subjectName, chapterTitle, topicTitle })}
            title="Print or Save Clean Study Sheet PDF"
            className="px-3 py-2 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] text-[#191536] dark:text-[#FFFFFF] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Print / PDF</span>
          </button>
          <button
            type="button"
            onClick={() => onStartPractice(concept.id, concept.subjectId, topicTitle)}
            className="px-4 py-2 bg-[#6C5CE7] dark:bg-[#CCFF00] hover:bg-[#5B4BD5] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] rounded-xl text-xs font-bold shadow-[0_3px_0_#4737C9] dark:shadow-[0_3px_0_#99BF00] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>Practice This Concept (5 Questions)</span>
          </button>
        </div>
      </div>

      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-[#191536] dark:bg-[#111114] border-2 border-[#4737C9] dark:border-[#2C2C38] text-white shadow-[0_3px_0_#4737C9] dark:shadow-[0_3px_0_#202028]">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] uppercase tracking-wider">
            {concept.subjectId.toUpperCase()} Core Concept
          </span>
          <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-[#2A2454] dark:bg-[#1E1E26] text-[#E2E0F0] border-2 border-[#48436E] dark:border-[#2C2C38] capitalize">
            {concept.difficulty.replace('_', ' ')}
          </span>
          <div className="flex items-center gap-1 text-[#E2E0F0] text-xs ml-auto tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#B8B8C6]" />
            <span>{concept.estimatedMinutes} mins read</span>
            <span className="mx-1">•</span>
            <Award className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-amber-300 font-bold">+{concept.xpReward} XP</span>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight mb-2 text-white">
          <FormattedMathText text={concept.title} inline />
        </h1>
        <div className="text-[#E2E0F0] text-sm max-w-3xl leading-relaxed">
          <FormattedMathText text={concept.summary} inline />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab('theory')}
          className={`px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'theory'
              ? 'border-[#6C5CE7] text-[#4737C9] dark:text-[#CCFF00] dark:border-[#CCFF00]'
              : 'border-transparent text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Theory & Invariants</span>
        </button>

        {concept.workedExamples && concept.workedExamples.length > 0 && (
          <button
            onClick={() => setActiveTab('examples')}
            className={`px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              activeTab === 'examples'
                ? 'border-[#6C5CE7] text-[#4737C9] dark:text-[#CCFF00] dark:border-[#CCFF00]'
                : 'border-transparent text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Worked Examples ({concept.workedExamples.length})</span>
          </button>
        )}

        {concept.commonPitfalls && concept.commonPitfalls.length > 0 && (
          <button
            onClick={() => setActiveTab('pitfalls')}
            className={`px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              activeTab === 'pitfalls'
                ? 'border-[#6C5CE7] text-[#4737C9] dark:text-[#CCFF00] dark:border-[#CCFF00]'
                : 'border-transparent text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Common Pitfalls ({concept.commonPitfalls.length})</span>
          </button>
        )}

        {concept.interactiveWidget && (
          <button
            onClick={() => setActiveTab('simulator')}
            className={`px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'simulator'
                ? 'border-[#6C5CE7] text-[#4737C9] dark:text-[#CCFF00] dark:border-[#CCFF00]'
                : 'border-transparent text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Interactive Simulator</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('graph')}
          className={`px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'graph'
              ? 'border-[#6C5CE7] text-[#4737C9] dark:text-[#CCFF00] dark:border-[#CCFF00]'
              : 'border-transparent text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Prerequisites & Graph</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="space-y-6">
        {/* 1. THEORY TAB */}
        {activeTab === 'theory' && (
          <div className="space-y-6">
            {/* Formal Definition */}
            <div className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#4737C9] dark:text-[#CCFF00] mb-2 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                Formal Mathematical / Scientific Definition
              </h3>
              <div className="text-sm text-[#191536] dark:text-[#E2E0F0] leading-relaxed font-serif">
                <FormattedMathText text={concept.formalDefinition} />
              </div>
            </div>

            {/* First Principles Intuition */}
            <div className="p-5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                First-Principles Intuition
              </h3>
              <div className="text-sm text-[#191536] dark:text-[#E2E0F0] leading-relaxed">
                <FormattedMathText text={concept.intuitiveExplanation} />
              </div>
            </div>

            {/* Key Formulas */}
            {concept.keyFormulas && concept.keyFormulas.length > 0 && (
              <div className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6] mb-3">
                  Key Governing Invariants & Formulas
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {concept.keyFormulas.map((f, i) => (
                    <div key={i} className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                      <div className="text-xs font-bold text-[#4737C9] dark:text-[#CCFF00] mb-1">{f.label}</div>
                      <div className="text-sm font-medium text-[#191536] dark:text-[#FFFFFF] mb-1.5 overflow-x-auto py-1">
                        <FormattedMathText text={f.latex.startsWith('$') ? f.latex : `$${f.latex}$`} />
                      </div>
                      <div className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                        <FormattedMathText text={f.explanation} inline />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Key Observations */}
            {concept.keyObservations && concept.keyObservations.length > 0 && (
              <div className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-3">
                  Critical Observations & Pro Tips
                </h3>
                <ul className="space-y-2">
                  {concept.keyObservations.map((obs, i) => (
                    <li key={i} className="text-xs sm:text-sm text-[#191536] dark:text-[#E2E0F0] flex items-start gap-2">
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
              <div className="p-5 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] border-2 border-[#A99DF5] dark:border-[#2C2C38]">
                <div className="flex items-center gap-2 mb-3">
                  <HelpCircle className="w-4 h-4 text-[#4737C9] dark:text-[#CCFF00]" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#4737C9] dark:text-[#CCFF00]">
                    Quick Diagnostic Check
                  </h4>
                </div>

                <div className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] mb-3">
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
                        className={`w-full text-left p-3 rounded-xl text-xs font-bold border-2 transition-colors cursor-pointer ${
                          showMiniExplanation && isCorrect
                            ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54] text-emerald-800 dark:text-emerald-300'
                            : showMiniExplanation && isSelected && !isCorrect
                            ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300'
                            : isSelected
                            ? 'bg-[#FFFFFF] dark:bg-[#1E1E26] border-[#6C5CE7] dark:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#E2E0F0] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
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
                    className={`p-3 rounded-xl text-xs leading-relaxed border-2 ${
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
                <div key={ex.id} className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#4737C9] dark:text-[#CCFF00] tabular-nums">
                      Worked Example {index + 1}: {ex.title}
                    </span>
                    <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] font-bold capitalize">
                      {ex.difficulty}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                    <FormattedMathText text={ex.problemStatement} />
                  </div>

                  <div>
                    <button
                      onClick={() => toggleSolution(ex.id)}
                      className="text-xs text-[#4737C9] dark:text-[#CCFF00] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {isRevealed ? 'Hide Step-by-Step Solution' : 'Reveal Step-by-Step Solution'}
                    </button>
                  </div>

                  {isRevealed && (
                    <div className="space-y-3 pt-2 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                      <div className="space-y-1.5">
                        {ex.stepByStepSolution.map((step, sIdx) => (
                          <div key={sIdx} className="text-xs text-[#191536] dark:text-[#E2E0F0] flex items-start gap-2">
                            <span className="font-mono text-[#4737C9] dark:text-[#CCFF00] font-bold shrink-0 tabular-nums">{sIdx + 1}.</span>
                            <div className="flex-1">
                              <FormattedMathText text={step} inline />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] text-xs">
                        <span className="font-bold text-emerald-800 dark:text-emerald-300">Final Answer: </span>
                        <span className="text-emerald-900 dark:text-emerald-200 font-bold">
                          <FormattedMathText text={ex.finalAnswer} inline />
                        </span>
                      </div>

                      <div className="text-xs text-[#48436E] dark:text-[#B8B8C6] italic">
                        <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">Key Takeaway: </span>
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
              <div key={pit.id || idx} className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#E86D72] dark:border-[#8F2833] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-3">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-sm">
                  <AlertTriangle className="w-4 h-4" />
                  <h4 className="tabular-nums">Trap #{idx + 1}: {pit.trapTitle}</h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-900 dark:text-rose-200">
                    <span className="font-bold uppercase tracking-wider block text-[10px] text-rose-700 dark:text-rose-300 mb-1">
                      Flawed Reasoning (The Trap)
                    </span>
                    <FormattedMathText text={pit.flawedReasoning} inline />
                  </div>

                  <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] text-emerald-900 dark:text-emerald-200">
                    <span className="font-bold uppercase tracking-wider block text-[10px] text-emerald-700 dark:text-emerald-300 mb-1">
                      Correct Invariant Understanding
                    </span>
                    <FormattedMathText text={pit.correctConcept} inline />
                  </div>
                </div>

                {pit.counterExample && (
                  <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-mono text-[#191536] dark:text-[#E2E0F0]">
                    <span className="font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase text-[10px] block mb-0.5">Counterexample:</span>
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
            <div className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6] mb-3">
                Prerequisites (Master Before Studying This)
              </h3>
              {concept.prerequisites && concept.prerequisites.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {concept.prerequisites.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onNavigateConcept(p.id)}
                      className="p-3 text-left rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] transition-colors flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">{p.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#5F5A88] dark:text-[#9494A3] shrink-0" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">This is a foundational concept with direct first-principles axioms.</p>
              )}
            </div>

            <div className="p-5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6] mb-3">
                Related Next Concepts in Curriculum
              </h3>
              {concept.relatedConcepts && concept.relatedConcepts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {concept.relatedConcepts.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => onNavigateConcept(r.id)}
                      className="p-3 text-left rounded-xl bg-[#ECE8FF] dark:bg-[#1E1E26] border-2 border-[#A99DF5] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] transition-colors flex items-center justify-between text-xs cursor-pointer"
                    >
                      <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">{r.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#4737C9] dark:text-[#CCFF00] shrink-0" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">Proceed to practice to reinforce understanding!</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Ready to Practice Sticky Trigger */}
      <div className="p-4 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] border-2 border-[#A99DF5] dark:border-[#2C2C38] flex flex-wrap items-center justify-between gap-3 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
        <div>
          <div className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-500" />
            <span>Ready to test your concept retention?</span>
          </div>
          <div className="text-xs text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
            Launch a calibrated 5-question problem ladder (+5 XP per correct answer)
          </div>
        </div>

        <button
          onClick={() => onStartPractice(concept.id, concept.subjectId, topicTitle)}
          className="px-5 py-2.5 bg-[#6C5CE7] dark:bg-[#CCFF00] hover:bg-[#5B4BD5] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] rounded-xl text-xs font-bold shadow-[0_3px_0_#4737C9] dark:shadow-[0_3px_0_#99BF00] flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Zap className="w-4 h-4 fill-current" />
          <span>Launch 5-Question Ladder</span>
        </button>
      </div>
    </div>
  );
};
