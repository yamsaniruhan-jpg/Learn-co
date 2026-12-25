import React, { useState } from 'react';
import {
  Vote,
  FileCheck2,
  ScanLine,
  Upload,
  Sparkles,
  CheckCircle2,
  BookOpen,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import { AchieversClient } from '../../services/achieversClient';
import type { AchieversGlobalState, AchieversProfileState } from '../../types/achievers';

interface GlobalTestScannerTabProps {
  profile: AchieversProfileState;
  globalState: AchieversGlobalState;
  busy: boolean;
  onUpdateBoth: (p: AchieversProfileState, g: AchieversGlobalState) => void;
  onProfileUpdate: (p: AchieversProfileState) => void;
  onGlobalUpdate: (g: AchieversGlobalState) => void;
  onError: (msg: string) => void;
}

const FORMULA_CHEAT_SHEETS = [
  {
    subject: 'Physics (Kinematics & Mechanics)',
    items: [
      'v = v₀ + a·t   |   Δx = v₀t + ½ a t²   |   v² = v₀² + 2aΔx',
      'Projectile Range R = (v₀² sin 2θ) / g   |   Time of Flight = 2 v₀ sin θ / g',
      'Work W = F·d·cos θ   |   Kinetic Energy KE = ½ m v²   |   Momentum p = m v',
    ],
  },
  {
    subject: 'Calculus (Derivatives & Integrals)',
    items: [
      'd/dx [f(g(x))] = f′(g(x)) · g′(x)   |   ∫ u dv = u v − ∫ v du',
      'd/dx [sin x] = cos x   |   d/dx [ln x] = 1/x   |   d/dx [eˣ] = eˣ',
      'Gradient Vector ∇f(x, y) = ⟨∂f/∂x, ∂f/∂y⟩ points toward steepest ascent',
    ],
  },
  {
    subject: 'Chemistry (Thermo & Stoichiometry)',
    items: [
      'Ideal Gas: PV = nRT (R = 0.0821 L·atm / mol·K)   |   pH = −log₁₀[H⁺]',
      'Gibbs Free Energy: ΔG = ΔH − TΔS (spontaneous when ΔG < 0)',
      'Molarity M = moles solute / Liters solution   |   M₁V₁ = M₂V₂',
    ],
  },
];

export const GlobalTestScannerTab: React.FC<GlobalTestScannerTabProps> = ({
  profile,
  globalState,
  busy,
  onUpdateBoth,
  onProfileUpdate,
  onGlobalUpdate,
  onError,
}) => {
  const [subView, setSubView] = useState<'ballot' | 'custom' | 'scanner' | 'mistakes' | 'formulas'>('ballot');

  // Weekly ballot & exam
  const [proposedTopic, setProposedTopic] = useState('');
  const [customExamTopic, setCustomExamTopic] = useState('');
  const [weeklyAnswers, setWeeklyAnswers] = useState<Record<string, number>>({});
  const [weeklyResult, setWeeklyResult] = useState<{ score: number; total: number; xpGain: number; goldGain: number } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  // Custom 5-MCQ Topic Test
  const [customTopic, setCustomTopic] = useState('Kinematics & Vector Projections');
  const [customDiff, setCustomDiff] = useState('Olympiad / AP');
  const [customQs, setCustomQs] = useState<any[]>([]);
  const [customTestId, setCustomTestId] = useState<string | null>(null);
  const [customAnswers, setCustomAnswers] = useState<Record<number, number>>({});
  const [customGraded, setCustomGraded] = useState<{ correct: number; total: number } | null>(null);
  const [customReview, setCustomReview] = useState<
    Record<string, { selectedIndex: number; correctIndex: number; isCorrect: boolean; explanation: string }>
  >({});
  const [mistakeFilter, setMistakeFilter] = useState<'unresolved' | 'all'>('unresolved');

  // Textbook Scanner
  const [scanSubject, setScanSubject] = useState('Physics');
  const [scanNoteText, setScanNoteText] = useState('');
  const [scanImageBase64, setScanImageBase64] = useState<string | undefined>(undefined);
  const [scanResult, setScanResult] = useState<{ summary: string; keyEquations: string[]; flashcards: Array<{ front: string; back: string }> } | null>(null);

  const handleVote = async (topicId: string) => {
    try {
      const res = await AchieversClient.voteTopic(topicId);
      onUpdateBoth(res.profile, res.globalState);
    } catch (err: any) {
      onError(err?.message || 'Vote failed.');
    }
  };

  const handlePropose = async () => {
    if (!proposedTopic.trim()) return;
    try {
      const res = await AchieversClient.proposeTopic(proposedTopic.trim());
      onUpdateBoth(res.profile, res.globalState);
      setProposedTopic('');
    } catch (err: any) {
      onError(err?.message || 'Proposal failed.');
    }
  };

  const handleGenerateWeekly = async () => {
    setAiBusy(true);
    setWeeklyResult(null);
    setWeeklyAnswers({});
    try {
      const res = await AchieversClient.generateWeeklyExam(customExamTopic.trim() || undefined);
      onGlobalUpdate(res.globalState);
    } catch (err: any) {
      onError(err?.message || 'Failed to generate 30-Q Weekly Exam.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmitWeekly = async () => {
    setAiBusy(true);
    try {
      const res = await AchieversClient.submitWeeklyExam(weeklyAnswers);
      onUpdateBoth(res.profile, res.globalState);
      setWeeklyResult({ score: res.score, total: res.total, xpGain: res.xpGain, goldGain: res.goldGain });
    } catch (err: any) {
      onError(err?.message || 'Submission failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleGenerateCustomTest = async () => {
    setAiBusy(true);
    setCustomGraded(null);
    setCustomReview({});
    setCustomAnswers({});
    try {
      const res = await AchieversClient.generateCustomTest({ topic: customTopic, difficulty: customDiff });
      setCustomTestId(res.testId);
      setCustomQs(res.questions || []);
    } catch (err: any) {
      onError(err?.message || 'Custom test generation failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const gradeCustomTest = async () => {
    if (!customTestId || customQs.length === 0) return;
    setAiBusy(true);
    try {
      const answers: Record<string, number> = {};
      customQs.forEach((question, index) => {
        const selected = customAnswers[index];
        if (selected !== undefined) answers[question.id] = selected;
      });
      const res = await AchieversClient.submitCustomTest(customTestId, answers);
      setCustomGraded({ correct: res.score, total: res.total });
      if (Array.isArray(res.reviewBreakdown)) {
        const map: Record<string, { selectedIndex: number; correctIndex: number; isCorrect: boolean; explanation: string }> = {};
        res.reviewBreakdown.forEach((item) => {
          map[item.id] = {
            selectedIndex: item.selectedIndex,
            correctIndex: item.correctIndex,
            isCorrect: item.isCorrect,
            explanation: item.explanation,
          };
        });
        setCustomReview(map);
      }
      setCustomTestId(null);
      onProfileUpdate(res.profile);
    } catch (err: any) {
      onError(err?.message || 'Custom test grading failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleScan = async () => {
    if (!scanImageBase64 && !scanNoteText.trim()) {
      onError('Upload a textbook image or paste study notes first.');
      return;
    }
    setAiBusy(true);
    try {
      const res = await AchieversClient.scanTextbook({
        imageBase64: scanImageBase64,
        noteText: scanNoteText,
        subject: scanSubject,
      });
      setScanResult(res.scan);
      onProfileUpdate(res.profile);
    } catch (err: any) {
      onError(err?.message || 'Textbook scanner failed.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div role="tablist" aria-label="Weekly Ballot and Scanner tools" className="flex flex-wrap gap-2">
        {[
          { id: 'ballot' as const, label: 'Weekly Topic Ballot & 30-Q Exam', icon: Vote },
          { id: 'custom' as const, label: 'Custom 5-MCQ Topic Test', icon: FileCheck2 },
          { id: 'scanner' as const, label: 'Textbook Scanner (+20% Buff)', icon: ScanLine },
          { id: 'mistakes' as const, label: `Mistake Bank (${profile.mistakes.filter((m) => !m.resolved).length})`, icon: AlertTriangle },
          { id: 'formulas' as const, label: 'Formula Cheat Sheet', icon: BookOpen },
        ].map((t) => {
          const Icon = t.icon;
          const active = subView === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubView(t.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-2 cursor-pointer ${
                active
                  ? 'bg-action text-white border-action dark:text-white dark:border-action'
                  : 'bg-surface text-ink-soft border-line'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. WEEKLY BALLOT & 30-QUESTION GLOBAL TEST */}
      {subView === 'ballot' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-5 rounded-2xl bg-surface border border-line space-y-4">
            <h3 className="text-sm font-black text-ink flex items-center gap-2">
              <Vote className="w-4 h-4 text-brand-text" />
              Weekly Community Topic Ballot
            </h3>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Propose next week's exam topic..."
                value={proposedTopic}
                onChange={(e) => setProposedTopic(e.target.value)}
                className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
              />
              <button
                type="button"
                disabled={busy || !proposedTopic.trim()}
                onClick={() => void handlePropose()}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Propose
              </button>
            </div>

            <div className="space-y-2.5">
              {globalState.weeklyTopics.map((topic) => {
                const voted = topic.voterIds.includes(profile.userId);
                return (
                  <div
                    key={topic.id}
                    className="p-3 rounded-xl bg-subtle border border-line flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-ink truncate">{topic.title}</div>
                      <div className="text-caption text-ink-soft tabular-nums">
                        {topic.votes} votes · by {topic.proposedBy}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || voted}
                      onClick={() => void handleVote(topic.id)}
                      className={`min-h-[38px] px-3 py-1 rounded-lg border text-xs font-black cursor-pointer shrink-0 ${
                        voted
                          ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]'
                          : 'bg-action border-action text-white'
                      }`}
                    >
                      {voted ? 'Voted' : 'Vote'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 30-Q Exam Panel */}
          <div className="lg:col-span-7 p-5 rounded-2xl bg-surface border border-line space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-black text-ink">
                30-Question Global Cohort Exam
              </h3>
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => void handleGenerateWeekly()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                {aiBusy ? 'Generating 30 Qs...' : 'Generate 30-Q Weekly Exam'}
              </button>
            </div>

            <input
              type="text"
              placeholder="Optional custom topic override (defaults to winning ballot topic)..."
              value={customExamTopic}
              onChange={(e) => setCustomExamTopic(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
            />

            {weeklyResult && (
              <div className="p-4 rounded-xl bg-[#DDF7ED] dark:bg-[#113325] border border-[#2FA87A] text-xs font-black text-[#0E5E40] dark:text-[#6EE7B7]">
                Graded! Score: {weeklyResult.score}/{weeklyResult.total} · +{weeklyResult.xpGain} XP · +{weeklyResult.goldGain}g
              </div>
            )}

            {globalState.activeWeeklyExam ? (
              <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
                <div className="text-xs font-mono font-bold text-brand-text">
                  Active Exam Topic: {globalState.activeWeeklyExam.topic} ({globalState.activeWeeklyExam.questions.length} Qs)
                </div>
                {globalState.activeWeeklyExam.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-xl bg-subtle border border-line space-y-2"
                  >
                    <div className="text-xs font-black text-ink">
                      Q{idx + 1}. {q.prompt}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {q.options.map((opt, oi) => (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => setWeeklyAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-left text-xs font-bold cursor-pointer ${
                            weeklyAnswers[q.id] === oi
                              ? 'bg-action text-white border-action dark:text-white'
                              : 'bg-surface border-line'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void handleSubmitWeekly()}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#00B8A9] text-white text-xs font-black cursor-pointer"
                >
                  Submit Weekly Exam for Grading &amp; Weekly Scholar Badge
                </button>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-subtle border border-line text-xs text-ink-soft text-center">
                Generate the 30-question exam from the winning ballot topic to compete for cohort standings.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. CUSTOM 5-MCQ TOPIC TEST */}
      {subView === 'custom' && (
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
          <h3 className="text-sm font-black text-ink">Custom 5-MCQ Topic Test</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              className="sm:col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
              placeholder="Enter any STEM topic..."
            />
            <select
              value={customDiff}
              onChange={(e) => setCustomDiff(e.target.value)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
            >
              <option value="Foundations">Foundations</option>
              <option value="Olympiad / AP">Olympiad / AP</option>
              <option value="University Honors">University Honors</option>
            </select>
          </div>

          <button
            type="button"
            disabled={aiBusy}
            onClick={() => void handleGenerateCustomTest()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            {aiBusy ? 'Generating 5 MCQs...' : 'Generate 5-MCQ Test'}
          </button>

          {customGraded && (
            <div className="p-3.5 rounded-xl bg-[#DDF7ED] dark:bg-[#113325] border border-[#2FA87A] text-xs font-black text-[#0E5E40] dark:text-[#6EE7B7]">
              Result: {customGraded.correct}/{customGraded.total} Correct · Boss Strike Applied!
            </div>
          )}

          {customQs.length > 0 && (
            <div className="space-y-3">
              {customQs.map((q, idx) => {
                const rev = customReview[q.id];
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-subtle border border-line space-y-2"
                  >
                    <div className="text-xs font-black text-ink">
                      {idx + 1}. {q.prompt}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(q.options || []).map((opt: string, oi: number) => {
                        const selected = customAnswers[idx] === oi;
                        let style = selected
                          ? 'bg-action text-white border-action dark:text-white'
                          : 'bg-surface border-line text-ink';
                        if (customGraded && rev) {
                          if (oi === rev.correctIndex) {
                            style = 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]';
                          } else if (selected && !rev.isCorrect) {
                            style = 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E53935] text-[#9E1C24] dark:text-[#FCA5A5]';
                          }
                        }
                        return (
                          <button
                            key={oi}
                            type="button"
                            disabled={Boolean(customGraded)}
                            onClick={() => setCustomAnswers((prev) => ({ ...prev, [idx]: oi }))}
                            className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-left text-xs font-bold cursor-pointer ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {customGraded && (rev?.explanation || q.explanation) && (
                      <p className="text-caption font-semibold text-ink-soft pt-1">
                        Explanation: {rev?.explanation || q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                disabled={aiBusy || !customTestId}
                onClick={() => void gradeCustomTest()}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#00B8A9] text-white text-xs font-black cursor-pointer disabled:opacity-50"
              >
                Grade Test &amp; Strike Boss
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. TEXTBOOK SCANNER */}
      {subView === 'scanner' && (
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-ink">
                Textbook Page Scanner &amp; Insight Buff (+20% Boss Damage)
              </h3>
              <p className="text-xs text-ink-soft">
                Upload a textbook/notes image or paste paragraphs to extract key equations and auto-add Flashcards.
              </p>
            </div>
            {profile.insightBuffActive && (
              <span className="text-xs font-black px-3 py-1 rounded-lg bg-[#DDF7ED] dark:bg-[#113325] border border-[#2FA87A] text-[#0E5E40] dark:text-[#6EE7B7]">
                +20% INSIGHT BUFF ACTIVE
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={scanSubject}
              onChange={(e) => setScanSubject(e.target.value)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
            >
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Computer Science">Computer Science</option>
            </select>

            <label className="min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-extrabold cursor-pointer flex items-center gap-2">
              <Upload className="w-4 h-4 text-brand-text" />
              <span>{scanImageBase64 ? 'Image Loaded — Click to Replace' : 'Upload Textbook / Note Photo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setScanImageBase64(reader.result);
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>

          <textarea
            rows={4}
            value={scanNoteText}
            onChange={(e) => setScanNoteText(e.target.value)}
            placeholder="Or paste raw textbook notes, derivations, or theorem text here..."
            className="w-full p-3 rounded-xl bg-subtle border border-line text-xs font-medium"
          />

          <button
            type="button"
            disabled={aiBusy}
            onClick={() => void handleScan()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-2"
          >
            <ScanLine className="w-4 h-4" />
            {aiBusy ? 'Scanning Notes...' : 'Analyze Page, Add Flashcards & Activate Insight Buff'}
          </button>

          {scanResult && (
            <div className="p-4 rounded-xl bg-subtle border border-[#2FA87A] space-y-3 text-xs">
              <div className="font-black text-[#0E5E40] dark:text-[#6EE7B7]">Scan Complete!</div>
              <p className="text-ink leading-relaxed">{scanResult.summary}</p>
              {scanResult.keyEquations?.length > 0 && (
                <div className="space-y-1">
                  <div className="font-black uppercase text-caption text-brand-text">Key Equations:</div>
                  {scanResult.keyEquations.map((eq, i) => (
                    <div key={i} className="font-mono bg-surface px-2.5 py-1 rounded border border-line">
                      {eq}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. MISTAKE BANK */}
      {subView === 'mistakes' && (
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-ink">Exam Mistake Bank &amp; Remediation</h3>
            {profile.mistakes.length > 0 && (
              <div className="flex gap-1.5">
                {(['unresolved', 'all'] as const).map((mf) => (
                  <button
                    key={mf}
                    type="button"
                    aria-pressed={mistakeFilter === mf}
                    onClick={() => setMistakeFilter(mf)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg border text-caption font-black uppercase cursor-pointer ${
                      mistakeFilter === mf
                        ? 'bg-action border-action text-white'
                        : 'bg-subtle border-line text-ink-soft'
                    }`}
                  >
                    {mf === 'unresolved' ? 'Unresolved Only' : `All (${profile.mistakes.length})`}
                  </button>
                ))}
              </div>
            )}
          </div>
          {profile.mistakes.filter((m) => (mistakeFilter === 'unresolved' ? !m.resolved : true)).length === 0 ? (
            <div className="p-6 rounded-xl bg-subtle border border-line text-xs font-bold text-ink-soft text-center">
              Zero unresolved mistakes logged! Missed answers from your Weekly 30-Q Exams are automatically captured here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {profile.mistakes
                .filter((m) => (mistakeFilter === 'unresolved' ? !m.resolved : true))
                .map((m) => (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border space-y-2 ${
                      m.resolved
                        ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A]'
                        : 'bg-[#FFF0C7] dark:bg-[#2F2107] border-[#D97706]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-caption font-black uppercase text-brand-text">{m.topic}</span>
                        <div className="text-xs font-black text-ink">{m.question}</div>
                      </div>
                      {!m.resolved && (
                        <button
                          type="button"
                          onClick={async () => {
                            const updated = await AchieversClient.resolveMistake(m.id);
                            onProfileUpdate(updated);
                          }}
                          className="min-h-[36px] px-3 py-1 rounded-lg bg-[#00B8A9] text-white text-xs font-black cursor-pointer shrink-0 flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Mastered
                        </button>
                      )}
                    </div>
                    <div className="text-caption font-bold">
                      Your Answer: <span className="text-rose-600 dark:text-[#FCA5A5]">{m.selectedAnswer}</span> · Correct:{' '}
                      <span className="text-emerald-700 dark:text-[#6EE7B7]">{m.correctAnswer}</span>
                    </div>
                    <p className="text-caption text-ink-soft">{m.explanation}</p>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* 5. FORMULA CHEAT SHEET */}
      {subView === 'formulas' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FORMULA_CHEAT_SHEETS.map((sheet) => (
            <div
              key={sheet.subject}
              className="p-4 rounded-2xl bg-surface border border-line space-y-3"
            >
              <h4 className="text-xs font-black uppercase tracking-wider text-brand-text">
                {sheet.subject}
              </h4>
              <div className="space-y-2">
                {sheet.items.map((line, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-xl bg-subtle border border-line font-mono text-caption font-bold text-ink"
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
