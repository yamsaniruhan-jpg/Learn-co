import React, { useState, useEffect } from 'react';
import {
  History,
  CheckCircle2,
  XCircle,
  Clock,
  Zap,
  Filter,
  Search,
  ChevronDown,
  ChevronUp,
  BookmarkPlus,
  RefreshCw,
} from 'lucide-react';
import { FormattedMathText } from '../common/FormattedMathText';

interface AttemptRecord {
  id: string;
  questionId: string;
  subjectId: string;
  topicId: string;
  difficulty: string;
  selectedAnswer: any;
  correctAnswer: any;
  isCorrect: boolean;
  solvingTimeSeconds: number;
  hintsRevealedCount: number;
  submittedAt: string;
  questionText?: string;
  explanation?: string;
  stepByStepSolution?: string[];
}

export const PracticeHistoryView: React.FC = () => {
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchHistory = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/practice/history', {
        credentials: 'include',
      });
      const data = await res.json();
      if (data.attempts) {
        setAttempts(data.attempts);
      }
    } catch (err) {
      console.error('Failed to fetch history:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const filteredAttempts = attempts.filter((a) => {
    if (filterSubject !== 'all' && a.subjectId !== filterSubject) return false;
    if (filterStatus === 'correct' && !a.isCorrect) return false;
    if (filterStatus === 'incorrect' && a.isCorrect) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTopic = a.topicId?.toLowerCase().includes(q);
      const matchText = a.questionText?.toLowerCase().includes(q);
      return matchTopic || matchText;
    }
    return true;
  });

  const totalAttempts = attempts.length;
  const correctAttempts = attempts.filter((a) => a.isCorrect).length;
  const overallAccuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header & Quick Summary Banner */}
      <div className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl p-6 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#191536] dark:text-white flex items-center gap-2 font-display">
            <History className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
            <span>Practice Session History & Attempt Logs</span>
          </h2>
          <p className="text-xs text-[#5F5A88] dark:text-[#9494A3] mt-1">
            Authoritative immutable record of all STEM question attempts, time per problem, and accuracy.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-center">
            <div className="text-[10px] uppercase font-bold text-[#5F5A88] dark:text-[#9494A3]">Total Solved</div>
            <div className="text-base font-mono font-bold text-[#191536] dark:text-white tabular-nums">{totalAttempts}</div>
          </div>

          <div className="px-4 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-center">
            <div className="text-[10px] uppercase font-bold text-[#5F5A88] dark:text-[#9494A3]">Lifetime Accuracy</div>
            <div className="text-base font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">{overallAccuracy}%</div>
          </div>

          <button
            onClick={fetchHistory}
            className="p-2.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white hover:bg-[#ECE8FF] dark:hover:bg-[#18181F] transition-colors cursor-pointer"
            title="Refresh history"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-[#FFFFFF] dark:bg-[#111114] p-4 rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#5F5A88] dark:text-[#9494A3] shrink-0" />
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="text-xs font-bold bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl px-2.5 py-1.5 text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] cursor-pointer"
          >
            <option value="all">All Subjects</option>
            <option value="math">Mathematics</option>
            <option value="cs">Computer Science & AI</option>
            <option value="physics">Physics</option>
            <option value="chemistry">Chemistry</option>
            <option value="biology">Biology</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs font-bold bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl px-2.5 py-1.5 text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] cursor-pointer"
          >
            <option value="all">All Attempts</option>
            <option value="correct">Correct Only</option>
            <option value="incorrect">Incorrect Only</option>
          </select>
        </div>

        <div className="relative flex-1 max-w-sm sm:ml-auto">
          <Search className="w-4 h-4 text-[#5F5A88] dark:text-[#9494A3] absolute left-3 top-1/2 transform -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by topic or question text..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-1.5 bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl text-[#191536] dark:text-white placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
          />
        </div>
      </div>

      {/* Attempts List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="p-8 text-center bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#5F5A88] dark:text-[#9494A3] text-xs font-medium">
            Loading practice attempts...
          </div>
        ) : filteredAttempts.length > 0 ? (
          filteredAttempts.map((attempt) => {
            const isExp = expandedId === attempt.id;
            return (
              <div
                key={attempt.id}
                className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl p-4 space-y-3 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-1.5 rounded-lg border ${
                        attempt.isCorrect
                          ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-700 dark:text-emerald-300 border-[#34B88A] dark:border-[#1E6F54]'
                          : 'bg-[#FFE0E2] dark:bg-[#361116] text-rose-700 dark:text-rose-300 border-[#E86D72] dark:border-[#8F2833]'
                      }`}
                    >
                      {attempt.isCorrect ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#191536] dark:text-white">
                          {attempt.topicId || 'Practice Problem'}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] uppercase text-[#48436E] dark:text-[#B8B8C6]">
                          {attempt.subjectId}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] capitalize text-[#48436E] dark:text-[#B8B8C6]">
                          {attempt.difficulty?.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[#5F5A88] dark:text-[#9494A3] flex items-center gap-2 mt-0.5 tabular-nums">
                        <Clock className="w-3 h-3" />
                        <span>{attempt.solvingTimeSeconds}s</span>
                        <span>•</span>
                        <span>{new Date(attempt.submittedAt).toLocaleDateString()}</span>
                        {attempt.hintsRevealedCount > 0 && (
                          <>
                            <span>•</span>
                            <span>{attempt.hintsRevealedCount} hint(s)</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-black tabular-nums ${
                        attempt.isCorrect ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {attempt.isCorrect ? '+5 XP' : '0 XP'}
                    </span>

                    <button
                      onClick={() => setExpandedId(isExp ? null : attempt.id)}
                      className="p-1.5 text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white rounded-lg hover:bg-[#ECE8FF] dark:hover:bg-[#18181F] cursor-pointer"
                    >
                      {isExp ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Question Statement */}
                {attempt.questionText && (
                  <div className="text-xs text-[#191536] dark:text-[#E2E0F0] font-serif line-clamp-2">
                    <FormattedMathText text={attempt.questionText} />
                  </div>
                )}

                {/* Expanded Details */}
                {isExp && (
                  <div className="pt-3 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38] space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                        <span className="text-[10px] font-bold uppercase text-[#5F5A88] dark:text-[#9494A3] block mb-0.5">Your Response</span>
                        <div className="font-bold text-[#191536] dark:text-white font-serif">
                          <FormattedMathText text={attempt.selectedAnswer?.toString() || 'None'} inline />
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                        <span className="text-[10px] font-bold uppercase text-[#5F5A88] dark:text-[#9494A3] block mb-0.5">Correct Answer</span>
                        <div className="font-bold text-emerald-700 dark:text-emerald-300 font-serif">
                          <FormattedMathText text={attempt.correctAnswer?.toString() || '—'} inline />
                        </div>
                      </div>
                    </div>

                    {attempt.explanation && (
                      <div className="p-3 rounded-xl bg-[#ECE8FF] dark:bg-[#1E193A] border-2 border-[#A99DF5] dark:border-[#5547B8] text-[#191536] dark:text-[#E2E0F0] space-y-1">
                        <span className="font-bold text-[#4737C9] dark:text-[#A99DF5] block mb-1">Explanation:</span>
                        <FormattedMathText text={attempt.explanation} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="p-8 text-center bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#5F5A88] dark:text-[#9494A3] text-xs font-medium">
            No practice attempts found for the selected filters.
          </div>
        )}
      </div>
    </div>
  );
};
