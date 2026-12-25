import React, { useState, useEffect } from 'react';
import {
  Workflow,
  Sliders,
  Plus,
  Trash2,
  CheckSquare,
  Square,
  Loader2,
  Zap,
  RotateCcw,
  Copy,
  Check,
  BookmarkPlus,
  Play,
  ExternalLink,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import type {
  AmiScenarioDomain,
  AmiSimulationResult,
  AmiWorkflowPlan,
  AmiWorkflowStep,
} from '../../types/ami';

interface AmiWorkflowsAndSimPanelProps {
  mode: 'workflows' | 'simulator';
  seedGoal?: { goal: string; nonce: number } | null;
  seedScenario?: { scenario: string; nonce: number } | null;
  onNavigateToTab?: (tabId: string, context?: any) => void;
  onLaunchSimulator?: (scenario: string) => void;
  onBuildWorkflow?: (goal: string) => void;
  onMemorySaved?: () => void;
}

interface SimSliderItem {
  name: string;
  numValue: number;
  min: number;
  max: number;
  unit: string;
}

const DEFAULT_SIM_VARS: SimSliderItem[] = [
  { name: 'Daily Focus Hours', numValue: 4, min: 1, max: 12, unit: 'hrs/day' },
  { name: 'Active Recall Ratio', numValue: 65, min: 0, max: 100, unit: '%' },
  { name: 'Sleep Consistency', numValue: 85, min: 40, max: 100, unit: '%' },
];

const SIM_PRESETS: Array<{
  label: string;
  domain: AmiScenarioDomain;
  horizon: string;
  scenario: string;
  vars: SimSliderItem[];
}> = [
  {
    label: 'Finals Mastery Sprint',
    domain: 'academic',
    horizon: '21 days',
    scenario: 'Preparing for multivariable calculus & physics finals in 21 days',
    vars: DEFAULT_SIM_VARS,
  },
  {
    label: 'ML Research Paper Submission',
    domain: 'project',
    horizon: '4 weeks',
    scenario: 'Shipping an ablation-complete ML conference paper in 4 weeks',
    vars: [
      { name: 'Experiment GPU Hours/Day', numValue: 6, min: 1, max: 24, unit: 'hrs/day' },
      { name: 'Baseline Repro Coverage', numValue: 80, min: 20, max: 100, unit: '%' },
      { name: 'Writing & Review Cadence', numValue: 70, min: 10, max: 100, unit: '%' },
    ],
  },
  {
    label: 'Burnout Recovery Cadence',
    domain: 'decision',
    horizon: '6 weeks',
    scenario: 'Sustaining semester GPA while recovering cognitive energy',
    vars: [
      { name: 'Deep Work Blocks', numValue: 3, min: 1, max: 8, unit: 'hrs/day' },
      { name: 'Spaced Review Consistency', numValue: 75, min: 10, max: 100, unit: '%' },
      { name: 'Sleep & Movement', numValue: 90, min: 40, max: 100, unit: '%' },
    ],
  },
];

export const AmiWorkflowsAndSimPanel: React.FC<AmiWorkflowsAndSimPanelProps> = ({
  mode,
  seedGoal,
  seedScenario,
  onNavigateToTab,
  onLaunchSimulator,
  onBuildWorkflow,
  onMemorySaved,
}) => {
  // Workflows state
  const [goal, setGoal] = useState('');
  const [context, setContext] = useState('');
  const [workflows, setWorkflows] = useState<AmiWorkflowPlan[]>([]);
  const [activeWf, setActiveWf] = useState<AmiWorkflowPlan | null>(null);
  const [isGeneratingWf, setIsGeneratingWf] = useState(false);

  // Simulator state
  const [scenario, setScenario] = useState(SIM_PRESETS[0].scenario);
  const [domain, setDomain] = useState<AmiScenarioDomain>('academic');
  const [horizon, setHorizon] = useState('21 days');
  const [vars, setVars] = useState<SimSliderItem[]>(DEFAULT_SIM_VARS);
  const [newVarName, setNewVarName] = useState('');
  const [simResult, setSimResult] = useState<AmiSimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [copiedSim, setCopiedSim] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'workflows') {
      void AmiClient.listWorkflows()
        .then((list) => {
          setWorkflows(list);
          if (list.length > 0 && !activeWf) setActiveWf(list[0]);
        })
        .catch(() => {});
    }
  }, [mode]);

  useEffect(() => {
    if (seedGoal?.goal) {
      setGoal(seedGoal.goal);
    }
  }, [seedGoal]);

  useEffect(() => {
    if (seedScenario?.scenario) {
      setScenario(seedScenario.scenario);
    }
  }, [seedScenario]);

  const handleGenerateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() || isGeneratingWf) return;
    setErrorMsg(null);
    setNotice(null);
    setIsGeneratingWf(true);
    try {
      const fullGoal = context.trim() ? `${goal.trim()} — Constraints: ${context.trim()}` : goal.trim();
      const wf = await AmiClient.generateWorkflow(fullGoal);
      setWorkflows((prev) => [wf, ...prev.filter((w) => w.id !== wf.id)]);
      setActiveWf(wf);
      setGoal('');
      setContext('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate workflow.');
    } finally {
      setIsGeneratingWf(false);
    }
  };

  const toggleStep = async (wf: AmiWorkflowPlan, stepId: string) => {
    const updatedSteps: AmiWorkflowStep[] = wf.steps.map((s) => {
      if (s.id !== stepId) return s;
      return { ...s, status: s.status === 'completed' ? 'pending' : 'completed' };
    });
    try {
      const saved = await AmiClient.updateWorkflowSteps(wf.id, updatedSteps);
      const nextWf = saved || { ...wf, steps: updatedSteps };
      setActiveWf(nextWf);
      setWorkflows((prev) => prev.map((w) => (w.id === nextWf.id ? nextWf : w)));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update workflow step.');
    }
  };

  const executeStepAction = async (wf: AmiWorkflowPlan, step: AmiWorkflowStep) => {
    setErrorMsg(null);
    try {
      if (step.actionType === 'note') {
        await AmiClient.saveMemory({
          title: step.payload?.noteTitle || step.title,
          content: step.payload?.noteContent || step.instruction,
          category: 'project',
          importance: 'medium',
        });
        onMemorySaved?.();
        setNotice(`Saved "${step.title}" to Memory Vault.`);
      } else if (step.actionType === 'focus_timer' || step.actionType === 'navigate') {
        onNavigateToTab?.(step.payload?.tabId || 'focus');
      } else if (step.actionType === 'simulate') {
        onLaunchSimulator?.(step.payload?.scenario || wf.goal);
      } else if (step.actionType === 'open_website' && step.payload?.url) {
        window.open(step.payload.url, '_blank', 'noopener,noreferrer');
      }
      if (step.status !== 'completed') {
        await toggleStep(wf, step.id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to execute workflow step.');
    }
  };

  const deleteWf = async (id: string) => {
    try {
      await AmiClient.deleteWorkflow(id);
      const next = workflows.filter((w) => w.id !== id);
      setWorkflows(next);
      if (activeWf?.id === id) setActiveWf(next[0] || null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete workflow.');
    }
  };

  const handleAddVar = () => {
    if (!newVarName.trim() || vars.length >= 6) return;
    setVars((prev) => [
      ...prev,
      { name: newVarName.trim(), numValue: 50, min: 0, max: 100, unit: '%' },
    ]);
    setNewVarName('');
  };

  const handleRemoveVar = (idx: number) => {
    if (vars.length <= 2) return;
    setVars((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scenario.trim() || isSimulating) return;
    setErrorMsg(null);
    setNotice(null);
    setIsSimulating(true);
    try {
      const res = await AmiClient.runSimulation({
        scenario: scenario.trim(),
        domain,
        horizon,
        variables: vars.map((v) => ({ name: v.name, value: `${v.numValue} ${v.unit}` })),
      });
      setSimResult(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Simulation failed.');
    } finally {
      setIsSimulating(false);
    }
  };

  const handleCopySim = async () => {
    if (!simResult) return;
    const text = `# ${simResult.title}\n\n${simResult.executiveSummary}\n\n## Projected Scenarios\n${simResult.scenarios
      .map((s) => `- **${s.name} (${s.probabilityPct}%)**: ${s.outcomeSummary}`)
      .join('\n')}\n\n## Recommended Actions\n${simResult.recommendedActions.map((a) => `- ${a}`).join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSim(true);
      window.setTimeout(() => setCopiedSim(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleSaveSimToVault = async () => {
    if (!simResult) return;
    try {
      await AmiClient.saveMemory({
        title: `Forecast: ${simResult.title.slice(0, 75)}`,
        content: `${simResult.executiveSummary} | Actions: ${simResult.recommendedActions.slice(0, 2).join('; ')}`,
        category: 'project',
        importance: 'medium',
      });
      setNotice('Pinned scenario forecast & actions to Memory Vault.');
      onMemorySaved?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save forecast to Memory Vault.');
    }
  };

  if (mode === 'workflows') {
    const doneCount = activeWf ? activeWf.steps.filter((s) => s.status === 'completed').length : 0;
    const pct =
      activeWf && activeWf.steps.length > 0
        ? Math.round((doneCount / activeWf.steps.length) * 100)
        : 0;

    return (
      <div className="space-y-5">
        <form
          onSubmit={handleGenerateWorkflow}
          className="rounded-xl p-5 bg-surface border border-line space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-ink flex items-center gap-2">
                <Workflow className="w-4 h-4 text-brand-text" />
                Smart Task &amp; Workflow Engine
              </h3>
              <p className="text-xs font-medium text-ink-soft">
                Decompose complex academic or engineering objectives into executable action pipelines
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Ship ML capstone project in 10 days',
                'Master Organic Chemistry reaction mechanisms',
                'Prepare technical system design interview',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGoal(preset)}
                  className="px-2.5 py-1 rounded-md bg-subtle border border-line hover:border-brand text-caption font-bold text-brand-text cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 flex gap-2">
              <AmiVoiceInputButton
                disabled={isGeneratingWf}
                promptHint="Project or study workflow goal"
                onError={(err) => setErrorMsg(err)}
                onTranscript={(spoken) =>
                  setGoal((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                aria-label="Workflow goal"
                placeholder="Speak or type goal (e.g., Ship ML capstone in 10 days)"
                className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
              />
            </div>
            <input
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              aria-label="Optional workflow constraints"
              placeholder="Optional constraints (team size, tools, exam syllabus)"
              className="md:col-span-5 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
            />
            <button
              type="submit"
              disabled={!goal.trim() || isGeneratingWf}
              className="md:col-span-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-action hover:bg-action-hover border border-action text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
            >
              {isGeneratingWf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Build Plan
            </button>
          </div>
          {errorMsg && (
            <div role="alert" className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}
          {notice && (
            <div className="p-2.5 rounded-lg bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] text-xs font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
              {notice}
            </div>
          )}
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 rounded-xl p-4 bg-surface border border-line space-y-2.5">
            <h4 className="text-xs font-black uppercase text-ink-soft">
              Saved Pipelines ({workflows.length})
            </h4>
            {workflows.length === 0 ? (
              <p className="py-8 text-center text-xs font-bold text-ink-soft">
                No workflows yet. Enter a goal above to build an execution pipeline.
              </p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {workflows.map((wf) => (
                  <div
                    key={wf.id}
                    onClick={() => setActiveWf(wf)}
                    className={`p-3 rounded-lg border cursor-pointer ${
                      activeWf?.id === wf.id
                        ? 'bg-tint dark:bg-[#1A1A22] border-brand'
                        : 'bg-canvas dark:bg-subtle border-line'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-black text-ink line-clamp-2">{wf.title}</span>
                      <button
                        type="button"
                        aria-label={`Delete workflow ${wf.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void deleteWf(wf.id);
                        }}
                        className="text-[#E53935] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-caption font-bold text-ink-soft mt-1 tabular-nums">
                      {wf.steps.filter((s) => s.status === 'completed').length}/{wf.steps.length} steps
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 rounded-xl p-5 bg-surface border border-line space-y-4">
            {activeWf ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
                  <div>
                    <h4 className="text-base font-black text-ink">{activeWf.title}</h4>
                    <p className="text-xs font-medium text-ink-soft">{activeWf.goal}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {onLaunchSimulator && (
                      <button
                        type="button"
                        onClick={() => onLaunchSimulator(activeWf.goal)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-brand text-caption font-black text-brand-text flex items-center gap-1 cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5" /> Stress-Test in Simulator
                      </button>
                    )}
                    <span className="px-3 py-1 rounded-lg bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] text-xs font-black text-[#0E5E40] dark:text-[#6EE7B7] tabular-nums">
                      {pct}% Complete
                    </span>
                  </div>
                </div>

                <div className="w-full h-2.5 rounded-full bg-subtle border border-line overflow-hidden">
                  <div
                    className="h-full bg-positive transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="space-y-2.5">
                  {activeWf.steps.map((st, idx) => {
                    const done = st.status === 'completed';
                    return (
                      <div
                        key={st.id}
                        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          done
                            ? 'bg-[#EAFBF3] dark:bg-[#0F291E] border-[#2FA87A]'
                            : 'bg-canvas dark:bg-subtle border-line'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void toggleStep(activeWf, st.id)}
                          className="flex items-start gap-3 text-left flex-1 cursor-pointer"
                        >
                          {done ? (
                            <CheckSquare className="w-4 h-4 text-[#0E5E40] dark:text-[#6EE7B7] shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-ink-soft shrink-0 mt-0.5" />
                          )}
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`text-xs font-black ${done ? 'line-through text-ink-soft' : 'text-ink'}`}>
                                {idx + 1}. {st.title}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-surface border border-line text-caption font-black uppercase text-brand-text">
                                {st.actionType.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-ink-soft">{st.instruction}</p>
                          </div>
                        </button>

                        {(st.actionType === 'note' ||
                          st.actionType === 'focus_timer' ||
                          st.actionType === 'navigate' ||
                          st.actionType === 'simulate' ||
                          (st.actionType === 'open_website' && st.payload?.url)) && (
                          <button
                            type="button"
                            onClick={() => void executeStepAction(activeWf, st)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-action text-white text-caption font-black flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            {st.actionType === 'open_website' ? (
                              <ExternalLink className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3" />
                            )}
                            Run
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="py-16 text-center text-xs font-bold text-ink-soft">
                Select or generate a workflow pipeline to check off milestones.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Scenario Simulator Mode
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <form
        onSubmit={handleRunSimulation}
        className="lg:col-span-5 rounded-xl p-5 bg-surface border border-line space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-ink flex items-center gap-2">
              <Sliders className="w-4 h-4 text-brand-text" />
              Interactive Scenario Simulator
            </h3>
            <p className="text-xs font-medium text-ink-soft">
              Adjust real-time parameter sliders and forecast Optimistic / Realistic / Downside branches
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setScenario(SIM_PRESETS[0].scenario);
              setDomain(SIM_PRESETS[0].domain);
              setHorizon(SIM_PRESETS[0].horizon);
              setVars(DEFAULT_SIM_VARS);
            }}
            title="Reset sliders to defaults"
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SIM_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setScenario(preset.scenario);
                setDomain(preset.domain);
                setHorizon(preset.horizon);
                setVars(preset.vars);
              }}
              className="px-2.5 py-1 rounded-md bg-subtle border border-line hover:border-brand text-caption font-bold text-brand-text cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Scenario domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value as AmiScenarioDomain)}
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink"
          >
            {(['academic', 'project', 'career', 'decision'] as const).map((d) => (
              <option key={d} value={d}>
                {d.toUpperCase()}
              </option>
            ))}
          </select>
          <input
            type="text"
            aria-label="Forecast horizon"
            value={horizon}
            onChange={(e) => setHorizon(e.target.value)}
            placeholder="Horizon (e.g., 21 days)"
            className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink"
          />
        </div>

        <div className="flex gap-2">
          <AmiVoiceInputButton
            disabled={isSimulating}
            promptHint="Scenario description to simulate"
            onError={(err) => setErrorMsg(err)}
            onTranscript={(spoken) =>
              setScenario((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
            }
          />
          <input
            type="text"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            aria-label="Scenario to simulate"
            placeholder="Speak or type scenario to simulate..."
            className="flex-1 min-h-[44px] px-3 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink focus:outline-none focus:border-brand"
          />
        </div>

        <div className="space-y-3">
          {vars.map((v, idx) => (
            <div
              key={`${v.name}-${idx}`}
              className="p-3 rounded-lg bg-subtle border border-line space-y-1.5"
            >
              <div className="flex justify-between items-center gap-2 text-xs font-black text-ink tabular-nums">
                <span>{v.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-brand-text">
                    {v.numValue} {v.unit}
                  </span>
                  {vars.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove variable ${v.name}`}
                      onClick={() => handleRemoveVar(idx)}
                      className="text-ink-muted hover:text-[#E53935] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              <input
                type="range"
                min={v.min}
                max={v.max}
                aria-label={v.name}
                value={v.numValue}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVars((prev) => prev.map((item, i) => (i === idx ? { ...item, numValue: val } : item)));
                }}
                className="w-full accent-action cursor-pointer"
              />
            </div>
          ))}
        </div>

        {vars.length < 6 && (
          <div className="flex gap-2">
            <input
              type="text"
              value={newVarName}
              onChange={(e) => setNewVarName(e.target.value)}
              aria-label="Custom variable name"
              placeholder="Add custom variable (%)..."
              className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
            />
            <button
              type="button"
              onClick={handleAddVar}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-subtle border border-line hover:border-brand text-xs font-black text-ink cursor-pointer transition-colors"
            >
              + Add
            </button>
          </div>
        )}

        <button
          type="submit"
          disabled={isSimulating || !scenario.trim()}
          className="w-full min-h-[44px] py-2.5 rounded-lg bg-action hover:bg-action-hover border border-action text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
        >
          {isSimulating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
          Forecast Outcomes
        </button>

        {errorMsg && (
          <div role="alert" className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}
        {notice && (
          <div className="p-2.5 rounded-lg bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] text-xs font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
            {notice}
          </div>
        )}
      </form>

      <div className="lg:col-span-7 rounded-xl p-5 bg-surface border border-line space-y-4">
        {simResult ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-line">
              <div>
                <span className="inline-block px-2 py-0.5 rounded bg-tint dark:bg-[#1A1A22] border border-brand text-caption font-black uppercase text-brand-text tabular-nums">
                  {simResult.domain} · {simResult.horizon} · {simResult.modelUsed}
                </span>
                <h4 className="text-base font-black text-ink mt-1">{simResult.title}</h4>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopySim()}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                >
                  {copiedSim ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSim ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveSimToVault()}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle border border-line hover:border-brand text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-brand-text" /> Save Vault
                </button>
                {onBuildWorkflow && (
                  <button
                    type="button"
                    onClick={() =>
                      onBuildWorkflow(
                        `${scenario} (${simResult.recommendedActions[0] || 'Execute action plan'})`
                      )
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-action text-white text-caption font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Workflow className="w-3.5 h-3.5" /> Build Plan
                  </button>
                )}
              </div>
            </div>

            <p className="text-xs font-medium text-ink-soft leading-relaxed">
              {simResult.executiveSummary}
            </p>

            <div className="space-y-3">
              {simResult.scenarios.map((sc, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-xl bg-canvas dark:bg-subtle border border-line space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-ink">{sc.name}</span>
                    <span className="px-2 py-0.5 rounded bg-tint dark:bg-[#1A1A22] border border-brand text-caption font-black text-brand-text tabular-nums">
                      {sc.probabilityPct}% Probability
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-ink">{sc.outcomeSummary}</p>
                  {Array.isArray(sc.trajectoryPoints) && sc.trajectoryPoints.length > 0 && (
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {sc.trajectoryPoints.map((pt, pi) => (
                        <div key={pi} className="space-y-0.5">
                          <div className="w-full h-1.5 rounded bg-surface border border-line overflow-hidden">
                            <div
                              className="h-full bg-action"
                              style={{ width: `${Math.min(100, Math.max(4, pt))}%` }}
                            />
                          </div>
                          <div className="text-[10px] font-mono text-ink-muted tabular-nums">
                            Q{pi + 1}: {pt}%
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {simResult.risks.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] space-y-1">
                <div className="text-caption font-black uppercase text-[#9E1C24] dark:text-[#FCA5A5]">
                  Identified Risk Factors
                </div>
                <ul className="list-disc list-inside text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
                  {simResult.risks.map((rf, i) => (
                    <li key={i}>{rf}</li>
                  ))}
                </ul>
              </div>
            )}

            {simResult.recommendedActions.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] space-y-1">
                <div className="text-caption font-black uppercase text-[#0E5E40] dark:text-[#6EE7B7]">
                  Highest-Leverage Adjustments
                </div>
                <ul className="list-disc list-inside text-xs font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
                  {simResult.recommendedActions.map((act, i) => (
                    <li key={i}>{act}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <div className="py-20 text-center text-xs font-bold text-ink-soft">
            Tune the sliders on the left and click Forecast Outcomes to model trajectory shifts.
          </div>
        )}
      </div>
    </div>
  );
};
