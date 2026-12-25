import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Radio,
  Bot,
  Globe,
  Eye,
  Brain,
  Workflow,
  TrendingUp,
  CloudSun,
  CalendarCheck,
  Loader2,
  MapPin,
  X,
  BookmarkPlus,
  Copy,
  Check,
  AlertCircle,
  ArrowUpRight,
} from 'lucide-react';
import { AmiClient } from '../../services/amiClient';
import { AuthClient } from '../../services/authClient';
import { AmiLiveVoicePanel } from './AmiLiveVoicePanel';
import { AmiAgentsPanel } from './AmiAgentsPanel';
import { AmiResearchPanel } from './AmiResearchPanel';
import { AmiVisionPanel } from './AmiVisionPanel';
import { AmiMemoryPanel } from './AmiMemoryPanel';
import { AmiWorkflowsAndSimPanel } from './AmiWorkflowsAndSimPanel';
import type {
  AmiAgentMode,
  AmiBriefMode,
  AmiBriefResult,
  AmiMemoryItem,
  AmiWeatherData,
} from '../../types/ami';

export type AmiSubTab =
  | 'live'
  | 'agents'
  | 'research'
  | 'vision'
  | 'memory'
  | 'workflows'
  | 'simulator';

interface AmiSuiteViewProps {
  initialSubTab?: AmiSubTab;
  onChangeSubTab?: (subTab: AmiSubTab) => void;
  onNavigateToTab?: (tabId: string, context?: any) => void;
}

const SUB_TABS: Array<{ id: AmiSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'live', label: 'Live Voice', icon: Radio },
  { id: 'agents', label: 'AI Agents', icon: Bot },
  { id: 'research', label: 'Web Research', icon: Globe },
  { id: 'vision', label: 'Vision & Files', icon: Eye },
  { id: 'memory', label: 'Memory Vault', icon: Brain },
  { id: 'workflows', label: 'Workflows', icon: Workflow },
  { id: 'simulator', label: 'Scenario Sim', icon: TrendingUp },
];

export const AmiSuiteView: React.FC<AmiSuiteViewProps> = ({
  initialSubTab,
  onChangeSubTab,
  onNavigateToTab,
}) => {
  const isAuthenticated = AuthClient.hasSession();
  const [subTab, setSubTab] = useState<AmiSubTab>(initialSubTab || 'live');
  const [memories, setMemories] = useState<AmiMemoryItem[]>([]);

  // Cross-panel handoff state
  const [agentLaunchDraft, setAgentLaunchDraft] = useState<{
    prompt: string;
    agentMode?: AmiAgentMode;
    nonce: number;
  } | null>(null);
  const [workflowSeedGoal, setWorkflowSeedGoal] = useState<{ goal: string; nonce: number } | null>(null);
  const [simulatorSeedScenario, setSimulatorSeedScenario] = useState<{ scenario: string; nonce: number } | null>(null);

  // Live Weather strip
  const [cityQuery, setCityQuery] = useState('San Francisco');
  const [weather, setWeather] = useState<AmiWeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  // Daily Brief / Meeting Prep
  const [briefMode, setBriefMode] = useState<AmiBriefMode>('daily_plan');
  const [briefTopic, setBriefTopic] = useState('');
  const [briefResult, setBriefResult] = useState<AmiBriefResult | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [briefNotice, setBriefNotice] = useState<string | null>(null);
  const [briefCopied, setBriefCopied] = useState(false);

  useEffect(() => {
    if (initialSubTab && initialSubTab !== subTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const switchSubTab = useCallback(
    (next: AmiSubTab) => {
      setSubTab(next);
      onChangeSubTab?.(next);
    },
    [onChangeSubTab]
  );

  const handleSendToAgent = useCallback(
    (prompt: string, agentMode?: AmiAgentMode) => {
      setAgentLaunchDraft({ prompt, agentMode, nonce: Date.now() });
      switchSubTab('agents');
    },
    [switchSubTab]
  );

  const handleLaunchWorkflowFromContext = useCallback(
    (goal: string) => {
      setWorkflowSeedGoal({ goal, nonce: Date.now() });
      switchSubTab('workflows');
    },
    [switchSubTab]
  );

  const handleLaunchSimulatorFromContext = useCallback(
    (scenario: string) => {
      setSimulatorSeedScenario({ scenario, nonce: Date.now() });
      switchSubTab('simulator');
    },
    [switchSubTab]
  );

  const refreshMemories = useCallback(async () => {
    try {
      const list = await AmiClient.listMemories();
      setMemories(list);
    } catch {
      // ignore if unready
    }
  }, []);

  const loadWeather = useCallback(
    async (city?: string, explicit = false) => {
      const targetCity = (city ?? cityQuery).trim() || 'San Francisco';
      setWeatherLoading(true);
      if (explicit) setWeatherError(null);
      try {
        const wx = await AmiClient.getWeather({ city: targetCity });
        setWeather(wx);
        setWeatherError(null);
      } catch (err: any) {
        if (explicit) {
          setWeatherError(err?.message || 'Unable to load weather forecast.');
        }
      } finally {
        setWeatherLoading(false);
      }
    },
    [cityQuery]
  );

  useEffect(() => {
    void refreshMemories();
    void loadWeather('San Francisco', false);
  }, [refreshMemories, loadWeather]);

  const handleGenerateBrief = async (mode: AmiBriefMode) => {
    setBriefMode(mode);
    setBriefLoading(true);
    setBriefError(null);
    setBriefNotice(null);
    try {
      const res = await AmiClient.generateBrief(mode, briefTopic.trim() || undefined);
      setBriefResult(res);
    } catch (err: any) {
      setBriefError(err?.message || 'Unable to generate AMI brief right now.');
    } finally {
      setBriefLoading(false);
    }
  };

  const handleSaveBriefToVault = async () => {
    if (!briefResult) return;
    setBriefError(null);
    try {
      await AmiClient.saveMemory({
        title: briefResult.title.slice(0, 110),
        content: `${briefResult.summary}\nPriorities: ${briefResult.priorities.join('; ')}`,
        category: 'project',
        importance: 'high',
      });
      setBriefNotice('Saved brief priorities to your Personal Memory Vault.');
      await refreshMemories();
    } catch (err: any) {
      setBriefError(err?.message || 'Unable to save brief to Memory Vault.');
    }
  };

  const handleCopyBrief = async () => {
    if (!briefResult) return;
    const md = `# ${briefResult.title}\n\n${briefResult.summary}\n\n## Priorities\n${briefResult.priorities
      .map((p) => `- ${p}`)
      .join('\n')}${
      briefResult.watchouts.length > 0
        ? `\n\n## Watchouts\n${briefResult.watchouts.map((w) => `- ${w}`).join('\n')}`
        : ''
    }`;
    try {
      await navigator.clipboard.writeText(md);
      setBriefCopied(true);
      window.setTimeout(() => setBriefCopied(false), 1800);
    } catch {
      setBriefNotice('Brief text ready to copy.');
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') {
      return;
    }
    e.preventDefault();
    let nextIdx = index;
    if (e.key === 'ArrowRight') nextIdx = (index + 1) % SUB_TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + SUB_TABS.length) % SUB_TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = SUB_TABS.length - 1;
    const nextTab = SUB_TABS[nextIdx];
    switchSubTab(nextTab.id);
    const btn = document.getElementById(`ami-subtab-${nextTab.id}`);
    btn?.focus();
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 animate-in fade-in duration-200">
      {/* Bold Architectural Header */}
      <div className="rounded-xl p-5 bg-surface border border-line space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-action text-white text-caption font-black uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> AMI Intelligence Suite
              </span>
              {!isAuthenticated && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-[#3A270B] border border-[#D97706] text-caption font-black text-[#78350F] dark:text-[#FCD34D]">
                  GUEST PREVIEW MODE
                </span>
              )}
              {memories.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-md bg-tint border border-brand text-caption font-bold text-brand-text tabular-nums">
                  {memories.length} Vault {memories.length === 1 ? 'Memory' : 'Memories'} Active
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-ink tracking-tight">
              Advanced Multimodal Intelligence
            </h1>
            <p className="text-xs font-medium text-ink-soft">
              Live Voice &amp; Vision, 11 Specialized AI Agents, Grounded Web Research, Memory Vault, Workflows, and Scenario Forecasting.
            </p>
          </div>

          {/* Live Weather & Quick Brief Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadWeather(cityQuery, true);
              }}
              className="flex items-center gap-2 min-h-[42px] px-3 py-1.5 rounded-lg bg-canvas dark:bg-subtle border border-line"
            >
              <CloudSun className="w-4 h-4 text-brand-text shrink-0" />
              <div className="text-caption font-bold text-ink min-w-[105px] tabular-nums">
                {weatherLoading
                  ? 'Updating...'
                  : weather
                  ? `${weather.temperatureC}°C · ${weather.conditionLabel}`
                  : 'Local Weather'}
              </div>
              <div className="flex items-center gap-1 border-l border-line pl-2">
                <MapPin className="w-3 h-3 text-ink-soft shrink-0" />
                <input
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  aria-label="Weather City"
                  className="w-24 bg-transparent text-caption font-black text-ink focus:outline-none"
                />
              </div>
            </form>

            <input
              type="text"
              value={briefTopic}
              onChange={(e) => setBriefTopic(e.target.value)}
              aria-label="Brief focus topic"
              placeholder="Brief focus (optional)..."
              className="min-h-[42px] w-40 sm:w-44 px-3 py-1.5 rounded-lg bg-subtle border border-line text-xs font-bold text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
            />

            <button
              type="button"
              disabled={briefLoading}
              onClick={() => void handleGenerateBrief('daily_plan')}
              className="min-h-[42px] px-3.5 py-2 rounded-lg bg-action hover:bg-action-hover border border-action text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              {briefLoading && briefMode === 'daily_plan' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CalendarCheck className="w-3.5 h-3.5" />
              )}
              Daily Brief
            </button>

            <button
              type="button"
              disabled={briefLoading}
              onClick={() => void handleGenerateBrief('meeting_prep')}
              className="min-h-[42px] px-3.5 py-2 rounded-lg bg-subtle border border-line hover:border-brand text-ink text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              {briefLoading && briefMode === 'meeting_prep' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-brand-text" />
              )}
              Session Prep
            </button>
          </div>
        </div>

        {(weatherError || briefError) && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-[#FFE0E2] dark:bg-[#361116] border border-[#E53935] text-xs font-bold text-[#9E1C24] dark:text-[#FCA5A5] flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {briefError || weatherError}
            </span>
            <button
              type="button"
              onClick={() => {
                setWeatherError(null);
                setBriefError(null);
              }}
              className="p-1 rounded hover:bg-surface/40 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Brief Output Banner when generated */}
        {briefResult && (
          <div className="p-4 rounded-xl bg-tint dark:bg-[#1A1A22] border border-brand space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-ink">{briefResult.title}</h3>
                <p className="text-xs font-medium text-ink-soft mt-0.5">{briefResult.summary}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyBrief()}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-surface border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                >
                  {briefCopied ? <Check className="w-3.5 h-3.5 text-positive" /> : <Copy className="w-3.5 h-3.5" />}
                  {briefCopied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveBriefToVault()}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-surface border border-line text-caption font-black text-ink flex items-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-brand-text" />
                  Pin to Vault
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleLaunchWorkflowFromContext(
                      `Execute priorities from ${briefResult.title}: ${briefResult.priorities.slice(0, 2).join('; ')}`
                    )
                  }
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-action text-white text-caption font-black flex items-center gap-1 cursor-pointer"
                >
                  <Workflow className="w-3.5 h-3.5" />
                  Build Workflow
                </button>
                {onNavigateToTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateToTab('planner')}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-surface border border-line text-caption font-black text-brand-text flex items-center gap-1 cursor-pointer"
                  >
                    Planner <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBriefResult(null)}
                  aria-label="Close brief"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-surface border border-line text-ink cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {briefNotice && (
              <div className="text-caption font-bold text-positive">{briefNotice}</div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <ul className="space-y-1 text-xs font-bold text-ink">
                {briefResult.priorities.map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
              {briefResult.watchouts.length > 0 && (
                <ul className="space-y-1 text-xs font-bold text-[#78350F] dark:text-[#FCD34D]">
                  {briefResult.watchouts.map((w, i) => (
                    <li key={i}>! {w}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Accessible Sub-Tab Rail */}
        <div
          role="tablist"
          aria-label="AMI Intelligence Modules"
          className="flex flex-wrap gap-2 pt-2 border-t border-line"
        >
          {SUB_TABS.map((t, idx) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                id={`ami-subtab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`ami-tabpanel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => switchSubTab(t.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`min-h-[42px] px-3.5 py-1.5 rounded-lg border text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-action border-action text-white'
                    : 'bg-subtle border-line hover:border-brand text-ink'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.id === 'memory' && memories.length > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-caption font-black tabular-nums ${
                      active ? 'bg-surface text-ink' : 'bg-action text-white'
                    }`}
                  >
                    {memories.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Sub-View */}
      <div
        id={`ami-tabpanel-${subTab}`}
        role="tabpanel"
        aria-labelledby={`ami-subtab-${subTab}`}
      >
        {subTab === 'live' && (
          <AmiLiveVoicePanel
            onNavigateToTab={onNavigateToTab}
            onMemorySaved={() => void refreshMemories()}
            onSendToAgent={handleSendToAgent}
          />
        )}
        {subTab === 'agents' && (
          <AmiAgentsPanel
            launchDraft={agentLaunchDraft}
            onMemorySaved={() => void refreshMemories()}
            onNavigateToTab={onNavigateToTab}
          />
        )}
        {subTab === 'research' && (
          <AmiResearchPanel
            onMemorySaved={() => void refreshMemories()}
            onSendToAgent={handleSendToAgent}
            onBuildWorkflow={handleLaunchWorkflowFromContext}
          />
        )}
        {subTab === 'vision' && (
          <AmiVisionPanel
            onMemorySaved={() => void refreshMemories()}
            onSendToAgent={handleSendToAgent}
          />
        )}
        {subTab === 'memory' && (
          <AmiMemoryPanel
            memories={memories}
            onRefresh={refreshMemories}
            onAskWithMemory={(mem) =>
              handleSendToAgent(`Use my Memory Vault item "${mem.title}" (${mem.content}) to propose my next high-impact study action.`, 'assistant')
            }
          />
        )}
        {subTab === 'workflows' && (
          <AmiWorkflowsAndSimPanel
            mode="workflows"
            seedGoal={workflowSeedGoal}
            onNavigateToTab={onNavigateToTab}
            onMemorySaved={() => void refreshMemories()}
            onLaunchSimulator={handleLaunchSimulatorFromContext}
          />
        )}
        {subTab === 'simulator' && (
          <AmiWorkflowsAndSimPanel
            mode="simulator"
            seedScenario={simulatorSeedScenario}
            onNavigateToTab={onNavigateToTab}
            onMemorySaved={() => void refreshMemories()}
            onBuildWorkflow={handleLaunchWorkflowFromContext}
          />
        )}
      </div>
    </div>
  );
};
