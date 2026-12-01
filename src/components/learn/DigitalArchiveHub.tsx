import React, { useState } from 'react';
import {
  DIGITAL_ARCHIVE_RESOURCES,
  ChapterArchiveResource,
  ArchiveChapterQuestion,
} from '../../data/digitalArchiveData';
import { SubjectId } from '../../types/curriculum';
import {
  BookOpen,
  Search,
  Sparkles,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Award,
  Zap,
  ChevronRight,
  Lightbulb,
  GraduationCap,
  Layers,
  Bookmark,
  Share2,
  Download,
  FileText,
} from 'lucide-react';
import { awardXp } from '../../utils/xpManager';
import { FormattedMathText } from '../common/FormattedMathText';
import { ZoteroCitationModal } from './ZoteroCitationModal';

interface DigitalArchiveHubProps {
  selectedSubject?: SubjectId;
  selectedChapterId?: string;
  onOpenPractice?: (subjectId: string, chapterId: string) => void;
  onAskCopilotToSynthesize?: (prompt: string) => void;
}

export const DigitalArchiveHub: React.FC<DigitalArchiveHubProps> = ({
  selectedSubject = 'math',
  selectedChapterId,
  onOpenPractice,
  onAskCopilotToSynthesize,
}) => {
  const [activeSubject, setActiveSubject] = useState<SubjectId | 'all'>(selectedSubject || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLevel, setActiveLevel] = useState<string>('all');
  const [selectedBook, setSelectedBook] = useState<ChapterArchiveResource | null>(null);

  // Citation & Zotero Modal State
  const [citationResource, setCitationResource] = useState<ChapterArchiveResource | null>(null);
  const [isCitationOpen, setIsCitationOpen] = useState(false);

  // Question solving state: map question id to chosen answer index
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showHints, setShowHints] = useState<Record<string, boolean>>({});
  const [solvedQuestions, setSolvedQuestions] = useState<Record<string, boolean>>({});
  const [recentXpEarned, setRecentXpEarned] = useState<number | null>(null);

  const filteredResources = DIGITAL_ARCHIVE_RESOURCES.filter((res) => {
    if (activeSubject !== 'all' && res.subjectId !== activeSubject) return false;
    if (selectedChapterId && res.chapterId !== selectedChapterId) return false;
    if (activeLevel !== 'all' && res.level !== activeLevel) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        res.bookTitle.toLowerCase().includes(q) ||
        res.authors.toLowerCase().includes(q) ||
        res.chapterTitle.toLowerCase().includes(q) ||
        res.keyTopicsCovered.some((k) => k.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleOpenCitation = (book: ChapterArchiveResource, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setCitationResource(book);
    setIsCitationOpen(true);
  };

  const handleOpenBatchCitation = () => {
    setCitationResource(filteredResources[0] || DIGITAL_ARCHIVE_RESOURCES[0]);
    setIsCitationOpen(true);
  };

  const handleSelectOption = (
    question: ArchiveChapterQuestion,
    optionIndex: number,
    book: ChapterArchiveResource
  ) => {
    if (solvedQuestions[question.id]) return;

    setAnswers((prev) => ({ ...prev, [question.id]: optionIndex }));

    if (optionIndex === question.correctAnswerIndex) {
      setSolvedQuestions((prev) => ({ ...prev, [question.id]: true }));
      awardXp(question.xpReward, `Solved question in ${book.chapterTitle}`);
      setRecentXpEarned(question.xpReward);
      setTimeout(() => setRecentXpEarned(null), 3500);
    }
  };

  const toggleHint = (questionId: string) => {
    setShowHints((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  return (
    <div className="bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] p-6 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-[#ECE8FF] dark:bg-[#1E1E26] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#6C5CE7] dark:text-[#CCFF00]">
              <BookOpen className="w-5 h-5" />
            </span>
            <h2 className="text-lg font-bold text-[#191536] dark:text-white font-display">
              Curated STEM Textbooks &amp; Interactive Chapter Library
            </h2>
          </div>
          <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
            Master authoritative chapters across Mathematics, Computer Science, Physics, Chemistry, and Biology. Explore key theorems, first-principle derivations, and solve calibrated chapter problem sets to earn XP.
          </p>
        </div>

        {/* Global Action & XP Banner */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleOpenBatchCitation}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#ECE8FF] dark:bg-[#18181F] text-[#4737C9] dark:text-[#CCFF00] border-2 border-[#A99DF5] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] transition-colors cursor-pointer"
          >
            <Bookmark className="w-4 h-4" />
            <span>Zotero &amp; Citations</span>
          </button>

          {recentXpEarned && (
            <div className="px-3.5 py-1.5 bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300 rounded-xl text-xs font-bold flex items-center gap-2 animate-bounce tabular-nums">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>+{recentXpEarned} XP Earned!</span>
            </div>
          )}
        </div>
      </div>

      {/* Filter controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        {/* Subject Filter */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', label: 'All Subjects' },
              { id: 'math', label: 'Mathematics' },
              { id: 'cs', label: 'Computer Science' },
              { id: 'physics', label: 'Physics' },
              { id: 'chemistry', label: 'Chemistry' },
              { id: 'biology', label: 'Biology' },
            ] as const
          ).map((sub) => (
            <button
              key={sub.id}
              onClick={() => setActiveSubject(sub.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                activeSubject === sub.id
                  ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
                  : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38] hover:text-[#191536] dark:hover:text-white'
              }`}
            >
              {sub.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#5F5A88] dark:text-[#9494A3] absolute left-3 top-1/2 transform -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search chapters, theorems, topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-8 pr-3 py-2 bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl text-[#191536] dark:text-white placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
          />
        </div>
      </div>

      {/* Textbook Chapters Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredResources.map((item) => {
          const solvedCount = item.interactiveQuestions.filter((q) => solvedQuestions[q.id]).length;
          const totalQ = item.interactiveQuestions.length;

          return (
            <div
              key={item.id}
              className="p-5 rounded-2xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] transition-colors flex flex-col justify-between space-y-4 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] uppercase font-bold font-mono px-2 py-0.5 rounded-md bg-[#ECE8FF] dark:bg-[#1E1E26] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#4737C9] dark:text-[#CCFF00]">
                    {item.subjectId.toUpperCase()} • {item.chapterTitle}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                      item.level === 'Beginner'
                        ? 'bg-[#DDF7ED] text-emerald-800 border-[#34B88A] dark:bg-[#0D2E23] dark:text-emerald-300 dark:border-[#1E6F54]'
                        : item.level === 'Intermediate'
                        ? 'bg-[#ECE8FF] text-[#4737C9] border-[#A99DF5] dark:bg-[#1E1E26] dark:text-[#CCFF00] dark:border-[#2C2C38]'
                        : item.level === 'Advanced'
                        ? 'bg-[#FFF0C7] text-amber-800 border-[#E6B84D] dark:bg-[#2F2107] dark:text-amber-300 dark:border-[#996B15]'
                        : 'bg-[#FFE0E2] text-rose-800 border-[#E86D72] dark:bg-[#361116] dark:text-rose-300 dark:border-[#8F2833]'
                    }`}
                  >
                    {item.level}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-[#191536] dark:text-white flex items-center gap-1.5 font-display">
                  <BookOpen className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0" />
                  <span>{item.bookTitle}</span>
                </h3>
                <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] mt-0.5">
                  by {item.authors} ({item.editionOrYear})
                </p>

                <p className="text-xs text-[#5F5A88] dark:text-[#9494A3] mt-2 leading-relaxed">
                  {item.description}
                </p>

                {/* Key topics badges */}
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {item.keyTopicsCovered.map((topic, tIdx) => (
                    <span
                      key={tIdx}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-[#ECE8FF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] font-semibold"
                    >
                      #{topic}
                    </span>
                  ))}
                </div>

                {/* Core Theorems Preview */}
                {item.coreTheorems && item.coreTheorems.length > 0 && (
                  <div className="mt-3 p-3 bg-[#FFFFFF] dark:bg-[#111114] rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1.5">
                    <div className="text-[11px] font-bold text-[#6C5CE7] dark:text-[#CCFF00] flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Key Theoretical Invariant:</span> {item.coreTheorems[0].name}
                    </div>
                    <div className="text-[11px] text-[#191536] dark:text-[#E2E0F0] font-serif">
                      <FormattedMathText text={item.coreTheorems[0].statement} inline />
                    </div>
                  </div>
                )}
              </div>

              {/* Action Controls & Chapter Questions */}
              <div className="pt-3 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                  <Award className="w-3.5 h-3.5 text-amber-500" />
                  <span>
                    {solvedCount}/{totalQ} Solved
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => handleOpenCitation(item, e)}
                    className="p-2 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] transition-colors cursor-pointer"
                    title="Save to Zotero / Copy BibTeX citation"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setSelectedBook(item)}
                    className="px-3.5 py-1.5 bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Read &amp; Solve (+XP)</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive In-Chapter Modal & Practice Solver */}
      {selectedBook && (
        <div className="fixed inset-0 z-50 bg-[#16132A] dark:bg-[#050507] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] p-6 space-y-6">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-md bg-[#ECE8FF] dark:bg-[#1E1E26] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#4737C9] dark:text-[#CCFF00] uppercase">
                    {selectedBook.subjectId} • {selectedBook.level}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {selectedBook.bookTitle}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {selectedBook.chapterTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  By {selectedBook.authors} ({selectedBook.editionOrYear})
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleOpenCitation(selectedBook)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-[#1E193A] text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-[#1E193A] rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Cite / Zotero</span>
                </button>
                <button
                  onClick={() => setSelectedBook(null)}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            {/* In-App Theory & Derivations */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                <Layers className="w-4 h-4 text-indigo-500" />
                <span>Chapter Conceptual Framework</span>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-[#0E0E12] rounded-xl border border-[#C8BFEB] dark:border-[#2C2C38] text-xs text-slate-700 dark:text-slate-300 space-y-2 whitespace-pre-line leading-relaxed">
                <FormattedMathText text={selectedBook.chapterSummaryMarkdown} />
              </div>

              {/* Core Theorems & Proofs */}
              {selectedBook.coreTheorems && selectedBook.coreTheorems.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Core Theoretical Theorems & Proof Invariants:
                  </h4>
                  {selectedBook.coreTheorems.map((theorem, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-[#ECE8FF] dark:bg-[#1E193A] rounded-xl border border-[#8C7DF2] dark:border-[#5547B8] space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                          {theorem.name}
                        </span>
                      </div>
                      <div className="text-xs text-slate-800 dark:text-slate-200 font-medium">
                        <FormattedMathText text={theorem.statement} />
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        <strong className="text-indigo-600 dark:text-indigo-400 font-semibold">
                          Intuition:
                        </strong>{' '}
                        <FormattedMathText text={theorem.intuition} inline />
                      </div>
                      {theorem.proofSnippet && (
                        <div className="text-[11px] p-2 rounded bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900 text-slate-700 dark:text-slate-300">
                          <FormattedMathText text={theorem.proofSnippet} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Interactive Chapter Questions */}
            <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span>Interactive Chapter Check Questions</span>
                </div>
                <span className="text-xs text-amber-600 dark:text-amber-400 font-bold">
                  Earn +25 to +35 XP per question
                </span>
              </div>

              <div className="space-y-4">
                {selectedBook.interactiveQuestions.map((q, qIdx) => {
                  const selectedOpt = answers[q.id];
                  const isSolved = solvedQuestions[q.id];
                  const isCorrect = selectedOpt === q.correctAnswerIndex;
                  const isWrong = selectedOpt !== undefined && !isCorrect;

                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 font-serif">
                          <span className="font-sans mr-1">{qIdx + 1}.</span>
                          <FormattedMathText text={q.questionText} inline />
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 shrink-0">
                          +{q.xpReward} XP
                        </span>
                      </div>

                      {/* Options */}
                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const isOptionSelected = selectedOpt === optIdx;
                          const isThisCorrect = optIdx === q.correctAnswerIndex;

                          let btnClasses =
                            'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-400';

                          if (selectedOpt !== undefined) {
                            if (isThisCorrect) {
                              btnClasses =
                                'bg-emerald-50 dark:bg-[#0D2E23] border-emerald-500 text-emerald-800 dark:text-emerald-200 font-semibold';
                            } else if (isOptionSelected && !isThisCorrect) {
                              btnClasses =
                                'bg-rose-50 dark:bg-[#361116] border-rose-500 text-rose-800 dark:text-rose-200 font-semibold';
                            }
                          }

                          return (
                            <button
                              key={optIdx}
                              onClick={() => handleSelectOption(q, optIdx, selectedBook)}
                              disabled={isSolved}
                              className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between transition-all cursor-pointer ${btnClasses}`}
                            >
                              <div className="font-serif">
                                <FormattedMathText text={opt} inline />
                              </div>
                              {selectedOpt !== undefined && isThisCorrect && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                              )}
                              {selectedOpt !== undefined && isOptionSelected && !isThisCorrect && (
                                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Hint & Explanation */}
                      <div className="flex items-center justify-between pt-2">
                        <button
                          onClick={() => toggleHint(q.id)}
                          className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <HelpCircle className="w-3 h-3" />
                          <span>{showHints[q.id] ? 'Hide Hint' : 'Need a Hint?'}</span>
                        </button>

                        {isSolved && (
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5" />
                            Correct! +{q.xpReward} XP Awarded
                          </span>
                        )}
                      </div>

                      {showHints[q.id] && (
                        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-[#2F2107] border border-amber-200 dark:border-[#996B15] text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <div>
                            <FormattedMathText text={q.hint} />
                          </div>
                        </div>
                      )}

                      {selectedOpt !== undefined && (
                        <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                          <strong className="text-slate-800 dark:text-slate-200 font-semibold block">
                            Explanation:
                          </strong>
                          <FormattedMathText text={q.explanation} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Zotero & Citation Modal */}
      {citationResource && (
        <ZoteroCitationModal
          resource={citationResource}
          isOpen={isCitationOpen}
          onClose={() => setIsCitationOpen(false)}
          onAskCopilotToSynthesize={onAskCopilotToSynthesize}
        />
      )}
    </div>
  );
};
