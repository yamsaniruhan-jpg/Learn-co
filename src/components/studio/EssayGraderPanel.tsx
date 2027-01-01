import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Plus,
  Trash2,
  AlertTriangle,
  MessageSquareText,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { StudyStudioClient } from '../../services/studyStudioClient';
import type { EssayEvaluation, RubricCriterion } from '../../types/studyStudio';

interface EssayGraderPanelProps {
  initialText?: string;
  initialPrompt?: string;
  isAuthenticated: boolean;
  onRequireAuth?: () => void;
}

const RUBRIC_PRESETS: Record<string, RubricCriterion[]> = {
  'Academic Essay': [
    { id: 'c1', name: 'Thesis & Focus', weight: 25, description: 'Clear central claim maintained throughout.' },
    { id: 'c2', name: 'Evidence & Analysis', weight: 25, description: 'Specific evidence paired with original analysis.' },
    { id: 'c3', name: 'Structure & Flow', weight: 20, description: 'Logical paragraph progression and transitions.' },
    { id: 'c4', name: 'Style & Clarity', weight: 15, description: 'Precise academic diction and varied sentences.' },
    { id: 'c5', name: 'Mechanics & Grammar', weight: 15, description: 'Correct grammar, punctuation, and citations.' },
  ],
  'AP Argumentative': [
    { id: 'a1', name: 'Thesis Statement', weight: 20, description: 'Defensible position establishing a line of reasoning.' },
    { id: 'a2', name: 'Evidence & Commentary', weight: 45, description: 'Multiple specific examples explained convincingly.' },
    { id: 'a3', name: 'Counterargument', weight: 20, description: 'Nuanced acknowledgement and rebuttal of alternatives.' },
    { id: 'a4', name: 'Sophistication', weight: 15, description: 'Broader context and persuasive rhetorical control.' },
  ],
  'Lab Report': [
    { id: 'l1', name: 'Hypothesis & Aim', weight: 20, description: 'Testable hypothesis tied to theory.' },
    { id: 'l2', name: 'Methodology', weight: 20, description: 'Reproducible controls, variables, and steps.' },
    { id: 'l3', name: 'Data & Error Analysis', weight: 35, description: 'Quantitative interpretation and uncertainty.' },
    { id: 'l4', name: 'Conclusion', weight: 25, description: 'Claim supported strictly by observed results.' },
  ],
};

const SAMPLE_ESSAY = `Renewable microgrids are often dismissed as too costly for rural communities, yet recent municipal deployments show they lower long-term outage losses and stabilize energy pricing. By combining solar arrays with modular battery storage, towns avoid relying solely on fragile long-distance transmission lines that fail during extreme weather. Critics argue upfront capital costs burden smaller tax bases. However, federal matching grants and phased installation amortize those costs while keeping energy spending inside the local economy rather than sending payments to distant monopolies. Therefore, rural policy should prioritize decentralized microgrid infrastructure over incremental repairs to aging centralized grids.`;

const LEVEL_STYLES: Record<string, string> = {
  Exemplary: 'text-emerald-700 dark:text-emerald-400',
  Proficient: 'text-sky-700 dark:text-sky-400',
  Developing: 'text-amber-700 dark:text-amber-400',
  'Needs Work': 'text-rose-700 dark:text-rose-400',
};

export const EssayGraderPanel: React.FC<EssayGraderPanelProps> = ({
  initialText,
  initialPrompt,
  isAuthenticated,
  onRequireAuth,
}) => {
  const { language } = useLanguage();
  const [presetName, setPresetName] = useState<string>('Academic Essay');
  const [gradeLevel, setGradeLevel] = useState('Undergraduate');
  const [prompt, setPrompt] = useState(initialPrompt || '');
  const [essay, setEssay] = useState(initialText || '');
  const [rubric, setRubric] = useState<RubricCriterion[]>(RUBRIC_PRESETS['Academic Essay']);
  const [newCriterionName, setNewCriterionName] = useState('');

  useEffect(() => {
    if (initialText) setEssay(initialText);
    if (initialPrompt) setPrompt(initialPrompt);
  }, [initialText, initialPrompt]);

  const [evaluation, setEvaluation] = useState<EssayEvaluation | null>(null);
  const [isGrading, setIsGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wordCount = useMemo(
    () => (essay.trim() ? essay.trim().split(/\s+/).length : 0),
    [essay]
  );

  const totalWeight = useMemo(
    () => rubric.reduce((sum, item) => sum + (Number(item.weight) || 0), 0),
    [rubric]
  );

  const applyPreset = (name: string) => {
    setPresetName(name);
    setRubric(RUBRIC_PRESETS[name].map((item) => ({ ...item })));
  };

  const addCriterion = () => {
    const trimmed = newCriterionName.trim();
    if (!trimmed || rubric.length >= 8) return;
    setRubric((prev) => [
      ...prev,
      {
        id: `c_${Date.now()}`,
        name: trimmed,
        weight: 10,
        description: 'Custom evaluation criterion.',
      },
    ]);
    setNewCriterionName('');
  };

  const updateCriterion = (id: string, patch: Partial<RubricCriterion>) => {
    setRubric((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const removeCriterion = (id: string) => {
    if (rubric.length <= 1) return;
    setRubric((prev) => prev.filter((c) => c.id !== id));
  };

  const handleGrade = async () => {
    if (!isAuthenticated) {
      onRequireAuth?.();
      return;
    }
    if (essay.trim().length < 60) {
      setError('Paste at least 60 characters of your essay or assignment draft.');
      return;
    }
    setError(null);
    setIsGrading(true);
    try {
      const res = await StudyStudioClient.gradeEssay({
        prompt: prompt.trim() || undefined,
        gradeLevel,
        essay: essay.trim(),
        rubric,
        language: language.name,
      });
      setEvaluation(res.evaluation);
    } catch (err: any) {
      setError(err?.message || 'Failed to evaluate essay.');
    } finally {
      setIsGrading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Essay Draft & Rubric Builder */}
      <section className="lg:col-span-6 rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Essay &amp; Rubric Grader</h2>
            <p className="text-xs text-ink-soft mt-1">
              Grade essays and lab reports against a weighted rubric with exact excerpt annotations and rewrite guidance.
            </p>
          </div>
          <ClipboardCheck className="w-5 h-5 text-brand-text shrink-0 mt-0.5" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="essay-level" className="block text-xs font-medium text-ink-soft mb-1">
              Academic Level
            </label>
            <select
              id="essay-level"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-line bg-subtle text-xs text-ink"
            >
              <option>High School</option>
              <option>AP / Honors</option>
              <option>Undergraduate</option>
              <option>Graduate / Research</option>
            </select>
          </div>
          <div>
            <span className="block text-xs font-medium text-ink-soft mb-1">Rubric Preset</span>
            <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-subtle border border-line">
              {Object.keys(RUBRIC_PRESETS).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => applyPreset(name)}
                  className={`flex-1 min-h-[30px] px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    presetName === name ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="essay-prompt" className="block text-xs font-medium text-ink-soft mb-1">
            Assignment Prompt (optional)
          </label>
          <input
            id="essay-prompt"
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., Argue whether rural municipalities should invest in solar microgrids."
            className="w-full px-3.5 py-2 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="essay-draft" className="text-xs font-medium text-ink-soft">
              Your Draft
            </label>
            <button
              type="button"
              onClick={() => {
                setPrompt('Evaluate whether rural communities should invest in decentralized renewable microgrids.');
                setEssay(SAMPLE_ESSAY);
                setError(null);
              }}
              className="text-xs font-medium text-brand-text hover:underline cursor-pointer"
            >
              Load sample essay
            </button>
          </div>
          <textarea
            id="essay-draft"
            rows={8}
            value={essay}
            onChange={(e) => setEssay(e.target.value)}
            placeholder="Paste your essay, persuasive draft, or lab report here..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-subtle text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand resize-y"
          />
          <div className="mt-1 flex justify-between text-xs text-ink-muted tabular-nums">
            <span>{wordCount} words</span>
            <span>{essay.trim().length} characters</span>
          </div>
        </div>

        {/* Editable Rubric Matrix */}
        <div className="space-y-3 border-t border-line pt-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink">Rubric Criteria</span>
            <span className="text-xs text-ink-muted tabular-nums">Total weight: {totalWeight} pts</span>
          </div>

          <div className="space-y-2">
            {rubric.map((crit) => (
              <div key={crit.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={crit.name}
                  onChange={(e) => updateCriterion(crit.id, { name: e.target.value })}
                  aria-label="Criterion name"
                  className="col-span-5 px-2.5 py-1.5 rounded-lg border border-line bg-subtle text-xs text-ink"
                />
                <input
                  type="text"
                  value={crit.description}
                  onChange={(e) => updateCriterion(crit.id, { description: e.target.value })}
                  aria-label="Criterion description"
                  className="col-span-4 px-2.5 py-1.5 rounded-lg border border-line bg-subtle text-xs text-ink-soft"
                />
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={crit.weight}
                  onChange={(e) => updateCriterion(crit.id, { weight: Number(e.target.value) || 5 })}
                  aria-label="Criterion weight"
                  className="col-span-2 px-2 py-1.5 rounded-lg border border-line bg-subtle text-xs text-ink text-right tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => removeCriterion(crit.id)}
                  disabled={rubric.length <= 1}
                  aria-label={`Remove ${crit.name}`}
                  className="col-span-1 p-1.5 rounded-lg text-ink-muted hover:text-rose-600 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {rubric.length < 8 && (
            <div className="flex gap-2">
              <input
                type="text"
                value={newCriterionName}
                onChange={(e) => setNewCriterionName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCriterion()}
                placeholder="Add custom criterion (e.g., Citations)"
                className="flex-1 px-3 py-1.5 rounded-lg border border-line bg-subtle text-xs text-ink placeholder:text-ink-muted"
              />
              <button
                type="button"
                onClick={addCriterion}
                className="min-h-[34px] px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGrade}
          disabled={isGrading}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
        >
          {isGrading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Evaluating Against Rubric...
            </>
          ) : (
            'Grade Draft'
          )}
        </button>
      </section>

      {/* Right: Rubric Scorecard & Inline Annotations */}
      <section className="lg:col-span-6">
        {!evaluation ? (
          <div className="rounded-2xl bg-surface border border-line p-8 sm:p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-tint text-brand-text flex items-center justify-center mx-auto">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-ink">Rubric report will appear here</h3>
            <p className="text-sm text-ink-soft max-w-md mx-auto">
              Submit your draft to view weighted criterion scores, quote-linked inline feedback, priority revisions, and a tightened thesis suggestion.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-6">
            {/* Score Summary */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
              <div className="space-y-1 max-w-md">
                <div className="text-xs text-ink-muted tabular-nums">
                  {evaluation.wordCount} words · Grade {evaluation.letterGrade}
                </div>
                <h3 className="text-lg font-semibold text-ink">Rubric Evaluation</h3>
                <p className="text-sm text-ink-soft leading-relaxed">{evaluation.summaryVerdict}</p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-4xl font-semibold text-ink font-mono tabular-nums">
                  {evaluation.overallScore}
                </div>
                <div className="text-xs text-ink-muted">out of 100</div>
              </div>
            </div>

            {/* Criteria Matrix Table */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-ink">Criteria Breakdown</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-line text-ink-muted">
                      <th className="py-2 pr-3 font-medium">Criterion</th>
                      <th className="py-2 px-3 font-medium">Level</th>
                      <th className="py-2 pl-3 font-medium text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {evaluation.criteriaScores.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-3 align-top">
                          <div className="font-medium text-ink">{row.criterionName}</div>
                          <div className="text-ink-soft mt-0.5 leading-relaxed">{row.feedback}</div>
                        </td>
                        <td className={`py-3 px-3 align-top font-medium whitespace-nowrap ${LEVEL_STYLES[row.level] || 'text-ink-soft'}`}>
                          {row.level}
                        </td>
                        <td className="py-3 pl-3 align-top text-right font-mono tabular-nums text-ink whitespace-nowrap">
                          {row.score} / {row.maxScore}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quote-linked Annotations */}
            {evaluation.annotations.length > 0 && (
              <div className="space-y-3 border-t border-line pt-5">
                <h4 className="text-sm font-semibold text-ink">Inline Excerpt Feedback</h4>
                <div className="space-y-3">
                  {evaluation.annotations.map((note, idx) => (
                    <div key={idx} className="rounded-lg bg-subtle border border-line p-3.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-ink-soft">
                        {note.type === 'strength' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : note.type === 'issue' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        ) : (
                          <MessageSquareText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        )}
                        <span className="capitalize">{note.type}</span>
                      </div>
                      <blockquote className="text-xs italic text-ink">“{note.quote}”</blockquote>
                      <p className="text-xs text-ink-soft leading-relaxed">{note.comment}</p>
                      {note.rewriteSuggestion && (
                        <p className="text-xs text-brand-text leading-relaxed">
                          <span className="font-medium">Suggested revision:</span> {note.rewriteSuggestion}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Revised Thesis & Priority Edits */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-line pt-5">
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-ink">Strengths</h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-ink-soft">
                  {evaluation.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-ink">Priority Fixes</h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-ink-soft">
                  {evaluation.priorityFixes.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            </div>

            {evaluation.revisedThesisSuggestion && (
              <div className="rounded-lg bg-tint p-3.5 space-y-1">
                <div className="text-xs font-semibold text-brand-text">Tightened Thesis Option</div>
                <p className="text-sm text-ink leading-relaxed">{evaluation.revisedThesisSuggestion}</p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
