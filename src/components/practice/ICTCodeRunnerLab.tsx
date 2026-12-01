import React, { useState, useEffect } from 'react';
import {
  Play,
  Send,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Terminal,
  Code2,
  BookOpen,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import {
  ICT_CODING_PROBLEMS,
  ICTCodingProblem,
  ICTRunResult,
  runICTCodeInSandbox,
} from '../../data/ictCodingProblems';
import { useAuth } from '../../context/AuthContext';
import { AuthClient } from '../../services/authClient';
import { OfflineStorageManager } from '../../utils/offlineStorage';
import { buildApiHeaders } from '../../utils/csrf';

function solvedStorageKey(userId: string | null | undefined): string {
  return `learnco_ict_code_solved_v1:${userId || 'guest'}`;
}

function readSolvedIds(userId: string | null | undefined): string[] {
  try {
    const raw = localStorage.getItem(solvedStorageKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const ICTCodeRunnerLab: React.FC = () => {
  const { user, refreshUserData } = useAuth();
  const [selectedId, setSelectedId] = useState<string>(ICT_CODING_PROBLEMS[0].id);
  const [codeByProblem, setCodeByProblem] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const p of ICT_CODING_PROBLEMS) initial[p.id] = p.starterCode;
    return initial;
  });
  const [solvedIds, setSolvedIds] = useState<string[]>(() => readSolvedIds(user?.id));
  const [showReference, setShowReference] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [lastMode, setLastMode] = useState<'sample' | 'submit' | null>(null);
  const [runResult, setRunResult] = useState<ICTRunResult | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    setSolvedIds(readSolvedIds(user?.id));
  }, [user?.id]);

  const problem: ICTCodingProblem =
    ICT_CODING_PROBLEMS.find((p) => p.id === selectedId) || ICT_CODING_PROBLEMS[0];
  const currentCode = codeByProblem[problem.id] ?? problem.starterCode;

  const updateCode = (val: string) => {
    setCodeByProblem((prev) => ({ ...prev, [problem.id]: val }));
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = `${currentCode.substring(0, start)}  ${currentCode.substring(end)}`;
      updateCode(nextValue);
      window.requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const recordCompletion = async (prob: ICTCodingProblem, durationMs: number) => {
    const nextSolved = Array.from(new Set([...solvedIds, prob.id]));
    setSolvedIds(nextSolved);
    try {
      localStorage.setItem(solvedStorageKey(user?.id), JSON.stringify(nextSolved));
    } catch {
      // ignore storage errors
    }

    const sessionId = AuthClient.getSessionId();
    const attemptId = `ict-code-${prob.id}-${Date.now()}`;
    const seconds = Math.max(1, Math.round(durationMs / 1000) || 10);

    if (!sessionId || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      if (user?.id) {
        OfflineStorageManager.saveOfflineAttempt({
          id: attemptId,
          userId: user.id,
          questionId: prob.id,
          subjectId: 'cs',
          topic: prob.topic,
          userAnswer: 'PASSED_ALL_TESTS',
          isCorrect: true,
          timeSpentSeconds: seconds,
        });
        setSyncMessage('All tests passed. Saved locally to offline sync queue.');
      }
      return;
    }

    try {
      const res = await fetch('/api/practice/submit-attempt', {
        method: 'POST',
        credentials: 'include',
        headers: buildApiHeaders(),
        body: JSON.stringify({
          attemptId,
          questionId: prob.id,
          subjectId: 'cs',
          topicId: prob.topic,
          selectedAnswer: 'PASSED_ALL_TESTS',
          isCorrect: true,
          timeSpentSeconds: seconds,
        }),
      });
      if (res.ok) {
        setSyncMessage('All sample & hidden tests passed. Progress synced to your account.');
        await refreshUserData();
      }
    } catch {
      if (user?.id) {
        OfflineStorageManager.saveOfflineAttempt({
          id: attemptId,
          userId: user.id,
          questionId: prob.id,
          subjectId: 'cs',
          topic: prob.topic,
          userAnswer: 'PASSED_ALL_TESTS',
          isCorrect: true,
          timeSpentSeconds: seconds,
        });
        setSyncMessage('All tests passed. Queued locally for sync.');
      }
    }
  };

  const executeTests = async (mode: 'sample' | 'submit') => {
    setIsRunning(true);
    setLastMode(mode);
    setSyncMessage(null);
    const cases =
      mode === 'sample'
        ? problem.sampleCases
        : [...problem.sampleCases, ...problem.hiddenCases];
    try {
      const res = await runICTCodeInSandbox(currentCode, cases, 2000);
      setRunResult(res);
      if (mode === 'submit' && res.success) {
        await recordCompletion(problem, res.totalDurationMs);
      }
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Problem Switcher */}
      <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] p-5 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#6C5CE7] dark:text-[#CCFF00]">
              ICT Algorithmic Sandbox &middot; Isolated Web Worker Execution
            </div>
            <h2 className="text-xl font-black text-[#191536] dark:text-white tracking-tight font-display">
              International Coding Test (ICT) Code Runner
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] tabular-nums">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>
              Solved {solvedIds.length} / {ICT_CODING_PROBLEMS.length} Problems
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {ICT_CODING_PROBLEMS.map((p) => {
            const active = p.id === problem.id;
            const solved = solvedIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setRunResult(null);
                  setLastMode(null);
                  setSyncMessage(null);
                  setShowReference(false);
                }}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border-2 text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'border-[#4737C9] dark:border-[#99BF00] bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
                    : 'border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] text-[#191536] dark:text-[#E2E0F0] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
                }`}
              >
                {solved && (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-emerald-200 dark:text-[#09090B]' : 'text-emerald-500'}`}
                  />
                )}
                <span>{p.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Specification */}
        <div className="lg:col-span-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] p-5 sm:p-6 space-y-4 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38] pb-3">
            <div>
              <h3 className="text-base font-black text-[#191536] dark:text-white font-display">{problem.title}</h3>
              <div className="text-xs font-medium text-[#5F5A88] dark:text-[#9494A3] mt-0.5 tabular-nums">
                {problem.difficulty} &middot; {problem.topic} &middot; ~{problem.estimatedMinutes} min
              </div>
            </div>
          </div>

          <p className="text-sm text-[#191536] dark:text-[#E2E0F0] leading-relaxed">{problem.statement}</p>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
              <div className="font-bold text-[#191536] dark:text-white mb-1">Input &amp; Output</div>
              <div className="font-mono text-[#48436E] dark:text-[#B8B8C6]">{problem.inputFormat}</div>
              <div className="text-[#48436E] dark:text-[#B8B8C6] mt-1">{problem.outputFormat}</div>
            </div>

            <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
              <div className="font-bold text-[#191536] dark:text-white mb-1">Constraints</div>
              <ul className="list-disc list-inside space-y-0.5 text-[#48436E] dark:text-[#B8B8C6] font-mono">
                {problem.constraints.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3]">
              Sample Cases
            </div>
            {problem.sampleCases.map((sc) => (
              <div
                key={sc.id}
                className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] font-mono text-[11px] text-[#191536] dark:text-[#E2E0F0] space-y-1 overflow-x-auto"
              >
                <div>
                  <span className="font-bold text-[#5F5A88] dark:text-[#9494A3]">Input:</span> {JSON.stringify(sc.input)}
                </div>
                <div>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">Expected:</span>{' '}
                  {JSON.stringify(sc.expected)}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38]">
            <button
              type="button"
              onClick={() => setShowReference((prev) => !prev)}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold text-[#6C5CE7] dark:text-[#CCFF00] hover:bg-[#ECE8FF] dark:hover:bg-[#18181F] flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>{showReference ? 'Hide Reference Approach & Complexity' : 'Show Complexity & Reference Solution'}</span>
            </button>

            {showReference && (
              <div className="mt-3 p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2">
                <div className="text-xs font-bold text-[#191536] dark:text-white">
                  Target Complexity: <span className="font-mono">{problem.timeComplexity}</span> time &middot;{' '}
                  <span className="font-mono">{problem.spaceComplexity}</span> space
                </div>
                <pre className="text-[11px] font-mono text-[#191536] dark:text-[#E2E0F0] overflow-x-auto leading-relaxed">
                  {problem.referenceSolution}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Right: Code Editor & Test Runner */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] overflow-hidden shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
            <div className="px-4 py-3 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-wrap items-center justify-between gap-2 bg-[#F7F5FF] dark:bg-[#18181F]">
              <div className="flex items-center gap-2 text-xs font-bold text-[#191536] dark:text-white">
                <Code2 className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                <span>JavaScript (ES2022) &middot; Offline Sandbox</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  updateCode(problem.starterCode);
                  setRunResult(null);
                  setSyncMessage(null);
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#ECE8FF] dark:hover:bg-[#23232D] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Starter</span>
              </button>
            </div>

            <textarea
              aria-label="ICT JavaScript solution editor"
              spellCheck={false}
              value={currentCode}
              onChange={(e) => updateCode(e.target.value)}
              onKeyDown={handleEditorKeyDown}
              className="w-full h-72 sm:h-80 p-4 bg-[#09090B] text-slate-100 font-mono text-xs sm:text-sm leading-relaxed focus:outline-none resize-y"
            />

            <div className="px-4 py-3 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] flex flex-wrap items-center justify-between gap-3 bg-[#F7F5FF] dark:bg-[#18181F]">
              <div className="text-[11px] font-medium text-[#5F5A88] dark:text-[#9494A3] flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>2.0s execution limit per run &middot; Tab inserts 2 spaces</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void executeTests('sample')}
                  className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#FFFFFF] dark:bg-[#111114] hover:bg-[#ECE8FF] dark:hover:bg-[#23232D] text-[#191536] dark:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:bg-[#E2E0F0] dark:disabled:bg-[#1E1E26]"
                >
                  <Play className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  <span>{isRunning && lastMode === 'sample' ? 'Running...' : 'Run Sample Tests'}</span>
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void executeTests('submit')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:bg-[#9494A3]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isRunning && lastMode === 'submit' ? 'Evaluating...' : 'Submit All Tests'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Results & Stdout Panel */}
          {runResult && (
            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] p-5 space-y-4 shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {runResult.success ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-500" />
                  )}
                  <span className="text-sm font-black text-[#191536] dark:text-white tabular-nums">
                    {runResult.compileError
                      ? 'Execution Error'
                      : `${runResult.passedCount} / ${runResult.totalCount} Tests Passed`}
                  </span>
                </div>
                <span className="text-xs font-mono text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                  {runResult.totalDurationMs} ms total
                </span>
              </div>

              {syncMessage && (
                <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {syncMessage}
                </div>
              )}

              {runResult.compileError && (
                <div className="p-3 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833] text-xs font-mono text-rose-700 dark:text-rose-300">
                  {runResult.compileError}
                </div>
              )}

              {runResult.caseResults.length > 0 && (
                <div className="space-y-2">
                  {runResult.caseResults.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-[#191536] dark:text-white">
                          {c.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-500" />
                          )}
                          <span>{c.label}</span>
                        </div>
                        <span className="font-mono text-[#5F5A88] dark:text-[#9494A3] tabular-nums">{c.durationMs} ms</span>
                      </div>
                      {!c.passed && (
                        <div className="font-mono text-[11px] text-[#48436E] dark:text-[#B8B8C6] pl-6">
                          {c.error ? (
                            <span className="text-rose-600 dark:text-rose-400 font-bold">Error: {c.error}</span>
                          ) : c.isHidden ? (
                            <span>Hidden test case output did not match expected answer.</span>
                          ) : (
                            <>
                              <div>Expected: {c.expected}</div>
                              <div>Actual: {c.actual}</div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {runResult.logs.length > 0 && (
                <div className="p-3 rounded-xl bg-[#09090B] border-2 border-[#2C2C38] text-slate-200 font-mono text-[11px] space-y-1">
                  <div className="flex items-center gap-1.5 text-[#9494A3] font-sans font-bold text-xs mb-1">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Console Output</span>
                  </div>
                  {runResult.logs.map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
