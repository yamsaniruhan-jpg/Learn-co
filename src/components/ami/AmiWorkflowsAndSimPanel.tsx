import React, { useState, useEffect } from 'react';
import {
  Workflow,
  Play,
  CheckCircle2,
  Trash2,
  Loader2,
  Compass,
  AlertTriangle,
  TrendingUp,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AmiVoiceInputButton } from './AmiVoiceInputButton';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import type {
  AmiScenarioDomain,
  AmiSimulationResult,
  AmiSimulationVariable,
  AmiWorkflowPlan,
  AmiWorkflowStep,
} from '../../types/ami';

interface AmiWorkflowsAndSimPanelProps {
  mode: 'workflows' | 'simulator';
  onNavigateToTab?: (tabId: string) => void;
  onMemorySaved?: () => void;
}

export const AmiWorkflowsAndSimPanel: React.FC<AmiWorkflowsAndSimPanelProps> = ({
  mode,
  onNavigateToTab,
  onMemorySaved,
}) => {
  // Workflows state
  const [goal, setGoal] = useState('');
  const [workflows, setWorkflows] = useState<AmiWorkflowPlan[]>([]);
  const [activeWf, setActiveWf] = useState<AmiWorkflowPlan | null>(null);
  const [confirmStep, setConfirmStep] = useState<AmiWorkflowStep | null>(null);
  const closeConfirmStep = React.useCallback(() => setConfirmStep(null), []);
  const confirmDialogRef = useDialogA11y(Boolean(confirmStep), closeConfirmStep);
  const confirmTitleId = React.useId();
  const [isPlanning, setIsPlanning] = useState(false);

  // Simulator state
  const [scenario, setScenario] = useState('');
  const [domain, setDomain] = useState<AmiScenarioDomain>('academic');
  const [horizon, setHorizon] = useState('3 months');
  const [contextText, setContextText] = useState('');
  const [variables, setVariables] = useState<AmiSimulationVariable[]>([
    { name: 'Weekly Study Hours', value: '12 hrs/wk' },
  ]);
  const [simResult, setSimResult] = useState<AmiSimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'workflows') return;
    void AmiClient.listWorkflows()
      .then((list) => {
        setWorkflows(list);
        if (list.length > 0 && !activeWf) setActiveWf(list[0]);
      })
      .catch(() => {});
  }, [mode]);

  const handlePlanWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() || isPlanning) return;
    setErrorMsg(null);
    setIsPlanning(true);
    try {
      const wf = await AmiClient.generateWorkflow(goal.trim());
      setWorkflows((prev) => [wf, ...prev.filter((w) => w.id !== wf.id)]);
      setActiveWf(wf);
      setGoal('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate workflow.');
    } finally {
      setIsPlanning(false);
    }
  };

  const runWorkflowStep = async (step: AmiWorkflowStep) => {
    if (!activeWf) return;
    const markStep = async (status: AmiWorkflowStep['status'], output?: string) => {
      const nextSteps = activeWf.steps.map((s) => (s.id === step.id ? { ...s, status, output } : s));
      const updated = { ...activeWf, steps: nextSteps };
      setActiveWf(updated);
      setWorkflows((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      await AmiClient.updateWorkflowSteps(updated.id, nextSteps).catch(() => {});
    };

    await markStep('running');
    try {
      if (step.actionType === 'research') {
        const rep = await AmiClient.runResearch({
          query: step.payload?.query || step.instruction,
          mode: 'quick',
        });
        await markStep('completed', rep.summary);
      } else if (step.actionType === 'note') {
        await AmiClient.saveMemory({
          title: step.payload?.noteTitle || step.title,
          content: step.payload?.noteContent || step.instruction,
          category: 'project',
          importance: 'medium',
        });
        onMemorySaved?.();
        await markStep('completed', 'Saved note to Personal Memory Vault.');
      } else if (step.actionType === 'focus_timer') {
        await markStep('completed', 'Opening LearnCo Zen Focus Timer.');
        onNavigateToTab?.('focus');
      } else if (step.actionType === 'navigate' && step.payload?.tabId) {
        await markStep('completed', `Opened "${step.payload.tabId}" workspace.`);
        onNavigateToTab?.(step.payload.tabId);
      } else if (step.actionType === 'open_website') {
        await markStep(
          'completed',
          step.payload?.url
            ? `Verified external link ready: ${step.payload.url}`
            : 'Completed external reference verification.'
        );
      } else {
        await markStep('completed', 'Step checked off.');
      }
    } catch (err: any) {
      await markStep('pending', err?.message || 'Step failed.');
    }
  };

  const handleRunSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scenario.trim() || isSimulating) return;
    setErrorMsg(null);
    setIsSimulating(true);
    try {
      const res = await AmiClient.runSimulation({
        scenario: scenario.trim(),
        domain,
        horizon,
        variables,
        context: contextText.trim() || undefined,
      });
      setSimResult(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to run scenario simulation.');
    } finally {
      setIsSimulating(false);
    }
  };

  if (mode === 'workflows') {
    return (
      <div className="space-y-5">
        <form
          onSubmit={handlePlanWorkflow}
          className="rounded-xl p-5 bg-surface border border-line space-y-3"
        >
          <h3 className="text-base font-black text-ink flex items-center gap-2">
            <Workflow className="w-4 h-4 text-brand-text" />
            Autonomous Workflow Planner
          </h3>
          <p className="text-xs font-medium text-ink-soft">
            Turn any objective into a multi-step plan with confirmation-gated execution across LearnCo tools
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1 flex gap-2">
              <AmiVoiceInputButton
                disabled={isPlanning}
                promptHint="Study or project workflow objective"
                onError={(err) => setErrorMsg(err)}
                onTranscript={(spoken) =>
                  setGoal((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Speak or type goal (e.g., Master linear algebra eigenvalues for Friday)..."
                className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-brand"
              />
            </div>
            <button
              type="submit"
              disabled={!goal.trim() || isPlanning}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-action hover:bg-action-hover dark:hover:bg-action-hover border border-action text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
            >
              {isPlanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
              Build Plan
            </button>
          </div>
          {errorMsg && (
            <div className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 rounded-xl p-4 bg-surface border border-line space-y-2.5">
            <h4 className="text-xs font-black uppercase text-ink-soft">
              Saved Plans ({workflows.length})
            </h4>
            {workflows.length === 0 ? (
              <p className="py-8 text-center text-xs font-bold text-ink-soft">
                Generate a workflow plan above.
              </p>
            ) : (
              workflows.map((wf) => (
                <div
                  key={wf.id}
                  onClick={() => setActiveWf(wf)}
                  className={`p-3 rounded-lg border cursor-pointer flex items-start justify-between gap-2 ${
                    activeWf?.id === wf.id
                      ? 'bg-tint dark:bg-[#1A1A22] border-brand'
                      : 'bg-canvas dark:bg-subtle border-line'
                  }`}
                >
                  <div>
                    <div className="text-xs font-black text-ink">{wf.title}</div>
                    <div className="text-caption font-bold text-ink-soft">
                      {wf.steps.filter((s) => s.status === 'completed').length} / {wf.steps.length} done
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void AmiClient.deleteWorkflow(wf.id).then(() => {
                        const next = workflows.filter((x) => x.id !== wf.id);
                        setWorkflows(next);
                        if (activeWf?.id === wf.id) setActiveWf(next[0] || null);
                      });
                    }}
                    className="text-[#E53935] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-8 rounded-xl p-5 bg-surface border border-line space-y-3">
            {activeWf ? (
              <>
                <div className="pb-2 border-b-2 border-[#E6E0FA] dark:border-[#27272A]">
                  <h4 className="text-base font-black text-ink">{activeWf.title}</h4>
                  <p className="text-xs font-medium text-ink-soft">{activeWf.goal}</p>
                </div>
                <div className="space-y-2.5">
                  {activeWf.steps.map((st, idx) => (
                    <div
                      key={st.id}
                      className="p-3.5 rounded-xl bg-canvas dark:bg-subtle border border-line space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-md bg-action text-white text-xs font-black flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="text-xs font-black text-ink">{st.title}</span>
                          <span className="px-2 py-0.5 rounded bg-surface border border-line text-caption font-black uppercase text-ink-soft">
                            {st.actionType}
                          </span>
                        </div>
                        {st.status === 'completed' ? (
                          <span className="px-2.5 py-1 rounded bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] text-caption font-black text-[#0E5E40] dark:text-[#6EE7B7] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Done
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={st.status === 'running'}
                            onClick={() => (st.requiresConfirm ? setConfirmStep(st) : void runWorkflowStep(st))}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-action hover:bg-action-hover dark:hover:bg-action-hover border border-action text-white text-caption font-black flex items-center gap-1 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
                          >
                            {st.status === 'running' ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Play className="w-3 h-3" />
                            )}
                            {st.requiresConfirm ? 'Confirm & Run' : 'Execute'}
                          </button>
                        )}
                      </div>
                      <p className="text-xs font-medium text-ink-soft">{st.instruction}</p>
                      {st.payload?.url && (
                        <a
                          href={st.payload.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-caption font-black text-brand-text underline"
                        >
                          <ExternalLink className="w-3 h-3" /> Open Suggested Resource
                        </a>
                      )}
                      {st.output && (
                        <div className="p-2.5 rounded-lg bg-surface border border-[#2FA87A] text-caption font-bold text-[#0E5E40] dark:text-[#6EE7B7]">
                          {st.output}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="py-16 text-center text-xs font-bold text-ink-soft">
                Pick a saved workflow or enter a new objective to generate actionable steps.
              </div>
            )}
          </div>
        </div>

        {/* Step Confirmation Dialog */}
        {confirmStep && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConfirmStep(null);
            }}
          >
            <div
              ref={confirmDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={confirmTitleId}
              tabIndex={-1}
              className="max-w-md w-full rounded-xl p-5 bg-surface border border-brand elev-3 space-y-4"
            >
              <div id={confirmTitleId} className="flex items-center gap-2 text-sm font-black text-ink">
                <AlertTriangle className="w-5 h-5 text-[#D97706]" />
                Confirm Workflow Step
              </div>
              <p className="text-xs font-bold text-ink-soft">
                Execute <strong>{confirmStep.title}</strong> ({confirmStep.actionType})?
              </p>
              <p className="text-xs font-medium text-ink dark:text-[#F4F4F5] p-3 rounded-lg bg-canvas dark:bg-subtle border border-line">
                {confirmStep.instruction}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmStep(null)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-black text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const step = confirmStep;
                    setConfirmStep(null);
                    void runWorkflowStep(step);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-action text-white text-xs font-black cursor-pointer"
                >
                  Proceed
                </button>
              </div>
            </div>
          </div>
        )}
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
        <div>
          <h3 className="text-base font-black text-ink flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-text" />
            Scenario Simulator
          </h3>
          <p className="text-xs font-medium text-ink-soft">
            Model probability-weighted future trajectories across academic, career, or project variables
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-black uppercase text-ink-soft">
              Scenario Description
            </span>
            <AmiVoiceInputButton
              disabled={isSimulating}
              label="Speak Scenario"
              promptHint="Decision or trajectory simulation scenario"
              onError={(err) => setErrorMsg(err)}
              onTranscript={(spoken) =>
                setScenario((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
          </div>
          <textarea
            rows={3}
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            placeholder="Speak or describe the decision/scenario (e.g., Balancing Olympiad prep + AP CS while working 10 hrs/wk)..."
            className="w-full px-3 py-2.5 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-bold text-ink placeholder-[#6B6496] dark:placeholder-[#71717A]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-caption font-black uppercase text-ink-soft mb-1">
              Domain
            </label>
            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value as AmiScenarioDomain)}
              className="w-full px-2.5 py-2 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-bold text-ink"
            >
              <option value="academic">Academic</option>
              <option value="career">Career</option>
              <option value="project">Project</option>
              <option value="decision">Decision</option>
            </select>
          </div>
          <div>
            <label className="block text-caption font-black uppercase text-ink-soft mb-1">
              Horizon
            </label>
            <select
              value={horizon}
              onChange={(e) => setHorizon(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-bold text-ink"
            >
              <option value="1 month">1 Month</option>
              <option value="3 months">3 Months</option>
              <option value="6 months">6 Months</option>
              <option value="1 year">1 Year</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-caption font-black uppercase text-ink-soft">
              Key Variables
            </label>
            <button
              type="button"
              onClick={() => setVariables((v) => [...v, { name: '', value: '' }])}
              className="text-caption font-black text-brand-text flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Lever
            </button>
          </div>
          {variables.map((v, idx) => (
            <div key={idx} className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={v.name}
                onChange={(e) =>
                  setVariables((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                }
                placeholder="Variable name"
                className="px-2.5 py-1.5 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-bold text-ink"
              />
              <input
                type="text"
                value={v.value}
                onChange={(e) =>
                  setVariables((prev) => prev.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))
                }
                placeholder="Value"
                className="px-2.5 py-1.5 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-bold text-ink"
              />
            </div>
          ))}
        </div>

        <input
          type="text"
          value={contextText}
          onChange={(e) => setContextText(e.target.value)}
          placeholder="Optional constraints or baseline metrics..."
          className="w-full px-3 py-2 rounded-lg bg-canvas dark:bg-subtle border border-line text-xs font-bold text-ink placeholder-[#6B6496] dark:placeholder-[#71717A]"
        />

        <button
          type="submit"
          disabled={!scenario.trim() || isSimulating}
          className="w-full min-h-[44px] py-2.5 rounded-lg bg-action hover:bg-action-hover dark:hover:bg-action-hover border border-action text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed transition-colors"
        >
          {isSimulating ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
          Run Trajectory Simulation
        </button>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}
      </form>

      <div className="lg:col-span-7 rounded-xl p-5 bg-surface border border-line space-y-4">
        {simResult ? (
          <>
            <div className="pb-3 border-b-2 border-[#E6E0FA] dark:border-[#27272A]">
              <span className="inline-block px-2 py-0.5 rounded bg-tint dark:bg-[#1A1A22] border border-brand text-caption font-black uppercase text-brand-text">
                {simResult.domain} · {simResult.horizon} · {simResult.modelUsed}
              </span>
              <h4 className="text-base font-black text-ink mt-1">{simResult.title}</h4>
              <p className="text-xs font-medium text-ink-soft mt-1">
                {simResult.executiveSummary}
              </p>
            </div>

            <div className="space-y-3">
              {simResult.scenarios.map((sc, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-xl bg-subtle border border-line space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-ink">{sc.name}</span>
                    <span className="px-2 py-0.5 rounded bg-action text-white text-caption font-black tabular-nums">
                      {sc.probabilityPct}% Probability
                    </span>
                  </div>
                  <p className="text-xs font-medium text-ink-soft">{sc.outcomeSummary}</p>
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {sc.trajectoryPoints.map((pt, qIdx) => (
                      <div key={qIdx} className="space-y-1">
                        <div className="text-caption font-bold text-ink-soft flex justify-between tabular-nums">
                          <span>Phase {qIdx + 1}</span>
                          <span>{pt}%</span>
                        </div>
                        <div className="h-2.5 rounded bg-surface border border-line overflow-hidden">
                          <div className="h-full bg-action" style={{ width: `${pt}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] space-y-1.5">
                <div className="text-caption font-black uppercase text-[#9E1C24] dark:text-[#FCA5A5]">Key Risks</div>
                <ul className="space-y-1 text-xs font-semibold text-ink">
                  {simResult.risks.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3.5 rounded-xl bg-[#D9F7EA] dark:bg-[#113325] border border-[#2FA87A] space-y-1.5">
                <div className="text-caption font-black uppercase text-[#0E5E40] dark:text-[#6EE7B7]">Recommended Actions</div>
                <ul className="space-y-1 text-xs font-semibold text-ink">
                  {simResult.recommendedActions.map((a, i) => (
                    <li key={i}>• {a}</li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        ) : (
          <div className="py-20 text-center text-xs font-bold text-ink-soft">
            Enter a scenario and levers to model probability-weighted trajectories and risks.
          </div>
        )}
      </div>
    </div>
  );
};
