import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Calendar,
  ArrowRight,
  Bot,
  Search,
  Flame,
  Check,
  RotateCcw,
  FileDown,
  Eye,
  FunctionSquare,
} from 'lucide-react';
import { MistakeRecord } from '../../types/auth';
import { MistakeAnalyticsSummary } from '../../types/analytics';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { AnalyticsClient } from '../../services/analyticsClient';
import { FormattedMathText } from '../common/FormattedMathText';
import { latexToPlainText } from '../../utils/textSanitizer';
import { printCleanMistakeNotebookPdf } from '../../utils/pdfExport';

interface MistakeNotebookViewProps {
  summary: MistakeAnalyticsSummary;
  mistakes: MistakeRecord[];
  onNavigateTab?: (tab: string, context?: any) => void;
  onRefresh?: () => void;
}

export const MistakeNotebookView: React.FC<MistakeNotebookViewProps> = ({
  summary,
  mistakes,
  onNavigateTab,
  onRefresh,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [filterResolved, setFilterResolved] = useState<'all' | 'unresolved' | 'resolved'>('unresolved');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mathViewMode, setMathViewMode] = useState<'normal' | 'typeset'>('normal');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [scheduledIds, setScheduledIds] = useState<Record<string, boolean>>({});

  const remediationRate =
    summary.totalMistakes > 0
      ? Math.round((summary.resolvedCount / summary.totalMistakes) * 100)
      : 100;

  const handleToggleResolve = async (mistake: MistakeRecord) => {
    try {
      setUpdatingId(mistake.id);
      await AnalyticsClient.resolveMistake(mistake.id, !mistake.resolved);
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to toggle mistake resolve:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleScheduleRemediation = async (mistake: MistakeRecord) => {
    try {
      setUpdatingId(mistake.id);
      await AnalyticsClient.scheduleMistakeRemediation(
        mistake.id,
        new Date().toISOString().split('T')[0],
        '17:00'
      );
      setScheduledIds((prev) => ({ ...prev, [mistake.id]: true }));
      if (onRefresh) onRefresh();
    } catch (err) {
      console.error('Failed to schedule remediation:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredMistakes = mistakes.filter((m) => {
    const matchesSubject = selectedSubject === 'all' || m.subjectId === selectedSubject;
    const matchesResolved =
      filterResolved === 'all'
        ? true
        : filterResolved === 'resolved'
        ? m.resolved
        : !m.resolved;
    const matchesSearch =
      m.questionText.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.topicId || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.explanation || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSubject && matchesResolved && matchesSearch;
  });

  const preferNormal = mathViewMode === 'normal';

  return (
    <div className="space-y-6">
      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card variant="default" padding="md" className="space-y-1">
          <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider">
            Total Mistakes Tracked
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-[#191536] dark:text-white font-display tabular-nums">
              {summary.totalMistakes}
            </span>
            <span className="text-xs text-[#5F5A88] dark:text-[#9494A3]">across question sessions</span>
          </div>
        </Card>

        <Card variant="default" padding="md" className="space-y-1">
          <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider">
            Unresolved Misconceptions
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-600 dark:text-rose-400 font-display tabular-nums">
              {summary.unresolvedCount}
            </span>
            <span className="text-xs text-rose-600 dark:text-rose-400">requiring revision</span>
          </div>
        </Card>

        <Card variant="default" padding="md" className="space-y-1">
          <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider">
            Resolved & Mastered
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-display tabular-nums">
              {summary.resolvedCount}
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400">retried & verified</span>
          </div>
        </Card>

        <Card variant="default" padding="md" className="space-y-1">
          <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider">
            Remediation Rate
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-[#6C5CE7] dark:text-[#CCFF00] font-display tabular-nums">
              {remediationRate}%
            </span>
            <span className="text-xs text-[#5F5A88] dark:text-[#9494A3]">error conversion efficiency</span>
          </div>
        </Card>
      </div>

      {/* Repeated Mistake Clusters (if any) */}
      {summary.repeatedMistakeConcepts && summary.repeatedMistakeConcepts.length > 0 && (
        <Card variant="default" padding="md" className="space-y-3 bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15]">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
              Repeated Error Clusters Detected (High Cognitive Debt)
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {summary.repeatedMistakeConcepts.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#E6B84D] dark:border-[#996B15] flex items-center justify-between gap-2"
              >
                <div>
                  <span className="text-xs font-bold text-[#191536] dark:text-white block">
                    {latexToPlainText(item.conceptTitle)}
                  </span>
                  <span className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] uppercase tabular-nums">
                    {item.subjectId} • {item.mistakeCount} errors
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    if (onNavigateTab) {
                      onNavigateTab('practice', {
                        subjectId: item.subjectId,
                        conceptId: item.conceptId,
                        topicId: item.conceptTitle,
                      });
                    }
                  }}
                  className="text-xs py-1 px-3 rounded-xl shrink-0"
                >
                  Remediate
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Filter, Reader Format & PDF Export Bar */}
      <div className="flex flex-col gap-3 bg-[#FFFFFF] dark:bg-[#111114] p-4 rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 w-full md:w-80 px-3.5 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] focus-within:border-[#6C5CE7] dark:focus-within:border-[#CCFF00]">
            <Search className="w-4 h-4 text-[#5F5A88] dark:text-[#9494A3] shrink-0" />
            <input
              type="text"
              placeholder="Search mistakes, concepts, or formulas..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-xs text-[#191536] dark:text-white placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Readable Format Switch */}
            <div className="flex p-1 bg-[#F7F5FF] dark:bg-[#18181F] rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
              <button
                type="button"
                onClick={() => setMathViewMode('normal')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  mathViewMode === 'normal'
                    ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                    : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
                }`}
                title="Show clean, human-readable notation without LaTeX markup"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Normal Format</span>
              </button>
              <button
                type="button"
                onClick={() => setMathViewMode('typeset')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  mathViewMode === 'typeset'
                    ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                    : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
                }`}
                title="Render formatted mathematical symbols"
              >
                <FunctionSquare className="w-3.5 h-3.5" />
                <span>Typeset Math</span>
              </button>
            </div>

            {/* Clean PDF Export Button */}
            <Button
              size="sm"
              variant="outline"
              onClick={() => printCleanMistakeNotebookPdf(filteredMistakes)}
              leftIcon={<FileDown className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />}
              className="rounded-xl text-xs"
              title="Print or save a clean, normal-format PDF report of these mistakes"
            >
              Save / Print PDF
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38]">
          {/* Resolved filter toggle */}
          <div className="flex p-1 bg-[#F7F5FF] dark:bg-[#18181F] rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            {(['unresolved', 'resolved', 'all'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterResolved(mode)}
                className={`px-3.5 py-1 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  filterResolved === mode
                    ? 'bg-[#6C5CE7] text-white dark:bg-[#CCFF00] dark:text-[#09090B]'
                    : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Subject Filter */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {['all', 'math', 'cs', 'physics', 'chemistry', 'biology', 'english', 'data_science'].map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubject(sub)}
                className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap border ${
                  selectedSubject === sub
                    ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
                    : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38] hover:text-[#191536] dark:hover:text-white'
                }`}
              >
                {sub.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mistake Items List */}
      {filteredMistakes.length === 0 ? (
        <Card variant="default" padding="lg" className="text-center py-10">
          <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-[#0D2E23] text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            No Mistakes Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
            {filterResolved === 'unresolved'
              ? 'Great work! You have no unresolved mistake backlog matching this filter.'
              : 'No mistake records matching the selected criteria.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredMistakes.map((mistake) => {
            const isScheduled = scheduledIds[mistake.id];
            const isUpdating = updatingId === mistake.id;

            return (
              <Card
                key={mistake.id}
                variant="default"
                padding="md"
                className={`transition-all space-y-3.5 ${
                  mistake.resolved
                    ? 'border-2 border-[#34B88A] dark:border-[#1E6F54] bg-[#DDF7ED] dark:bg-[#0D2E23]'
                    : 'hover:border-rose-300 dark:hover:border-[#8F2833]'
                }`}
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={mistake.subjectId} size="sm">
                      {mistake.subjectId.toUpperCase()}
                    </Badge>
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {latexToPlainText(mistake.topicId)}
                    </span>
                    {mistake.resolved ? (
                      <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-[#DDF7ED] text-emerald-800 dark:bg-[#0D2E23] dark:text-emerald-300 border border-[#34B88A] dark:border-[#1E6F54] flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        RESOLVED
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-[#FFE0E2] text-rose-800 dark:bg-[#361116] dark:text-rose-300 border border-[#E86D72] dark:border-[#8F2833] flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        UNRESOLVED
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-medium text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                    Recorded {new Date(mistake.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {/* Question Statement */}
                <div className="bg-[#F7F5FF] dark:bg-[#18181F] p-3.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                  <span className="text-[10px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider block mb-1">
                    Problem Statement
                  </span>
                  <div className="text-xs sm:text-sm text-[#191536] dark:text-white leading-relaxed">
                    <FormattedMathText text={mistake.questionText} preferNormalText={preferNormal} />
                  </div>
                </div>

                {/* Answers Comparison */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Your Answer */}
                  <div className="p-3.5 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833]">
                    <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider block mb-1">
                      Your Answer (Trap / Misconception)
                    </span>
                    <div className="text-xs text-rose-950 dark:text-rose-100 font-semibold">
                      <FormattedMathText
                        text={String(mistake.userAnswer ?? 'Incorrect option chosen')}
                        inline
                        preferNormalText={preferNormal}
                      />
                    </div>
                  </div>

                  {/* Correct Invariant */}
                  <div className="p-3.5 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54]">
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider block mb-1">
                      Correct Invariant / Solution
                    </span>
                    <div className="text-xs text-emerald-950 dark:text-emerald-100 font-semibold">
                      <FormattedMathText
                        text={String(mistake.correctAnswer ?? '')}
                        inline
                        preferNormalText={preferNormal}
                      />
                    </div>
                  </div>
                </div>

                {/* Invariant Explanation */}
                {mistake.explanation && (
                  <div className="text-xs text-[#48436E] dark:text-[#B8B8C6] leading-relaxed bg-[#ECE8FF] dark:bg-[#18181F] p-3.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                    <span className="font-bold text-[#191536] dark:text-white block mb-1">
                      Derivation Invariant:{' '}
                    </span>
                    <FormattedMathText text={mistake.explanation} preferNormalText={preferNormal} />
                  </div>
                )}

                {/* Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant={mistake.resolved ? 'secondary' : 'primary'}
                      onClick={() => handleToggleResolve(mistake)}
                      disabled={isUpdating}
                      className="text-xs py-1 px-3.5 rounded-xl"
                    >
                      {mistake.resolved ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5 mr-1" />
                          Mark Unresolved
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5 mr-1" />
                          Mark Resolved
                        </>
                      )}
                    </Button>

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleScheduleRemediation(mistake)}
                      disabled={isScheduled || isUpdating}
                      className="text-xs py-1 px-3.5 rounded-xl"
                    >
                      <Calendar className="w-3.5 h-3.5 mr-1" />
                      {isScheduled ? 'Scheduled' : 'Schedule Review'}
                    </Button>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (onNavigateTab) {
                          onNavigateTab('practice', {
                            subjectId: mistake.subjectId,
                            conceptId: mistake.conceptId,
                            topicId: mistake.topicId,
                          });
                        }
                      }}
                      className="text-xs text-[#6C5CE7] dark:text-[#CCFF00] py-1 px-3 rounded-xl"
                    >
                      <span>Practice Similar</span>
                      <ArrowRight className="w-3 h-3 ml-1" />
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (onNavigateTab) {
                          onNavigateTab('copilot', {
                            prompt: `Help me understand my mistake on this problem:\n\n"${latexToPlainText(mistake.questionText)}"\n\nI answered: "${latexToPlainText(String(mistake.userAnswer ?? ''))}", but the correct answer is "${latexToPlainText(String(mistake.correctAnswer ?? ''))}". Please explain clearly step by step in normal readable notation and give me a Socratic hint.`,
                          });
                        }
                      }}
                      className="text-xs text-[#6C5CE7] dark:text-[#CCFF00] py-1 px-3 rounded-xl"
                    >
                      <Bot className="w-3.5 h-3.5 mr-1" />
                      Ask Copilot
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
