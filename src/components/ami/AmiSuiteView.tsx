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
  AmiBriefMode,
  AmiBriefResult,
  AmiMemoryItem,
  AmiWeatherData,
} from '../../types/ami';

interface AmiSuiteViewProps {
  onNavigateToTab?: (tabId: string) => void;
}

type AmiSubTab =
  | 'live'
  | 'agents'
  | 'research'
  | 'vision'
  | 'memory'
  | 'workflows'
  | 'simulator';

const SUB_TABS: Array<{ id: AmiSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'live', label: 'Live Voice', icon: Radio },
  { id: 'agents', label: 'AI Agents', icon: Bot },
  { id: 'research', label: 'Web Research', icon: Globe },
  { id: 'vision', label: 'Vision & Files', icon: Eye },
  { id: 'memory', label: 'Memory Vault', icon: Brain },
  { id: 'workflows', label: 'Workflows', icon: Workflow },
  { id: 'simulator', label: 'Scenario Sim', icon: TrendingUp },
];

export const AmiSuiteView: React.FC<AmiSuiteViewProps> = ({ onNavigateToTab }) => {
  const isAuthenticated = AuthClient.hasSession();
  const [subTab, setSubTab] = useState<AmiSubTab>(isAuthenticated ? 'live' : 'agents');
  const [memories, setMemories] = useState<AmiMemoryItem[]>([]);

  // Live Weather strip
  const [cityQuery, setCityQuery] = useState('San Francisco');
  const [weather, setWeather] = useState<AmiWeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Daily Brief / Meeting Prep
  const [briefMode, setBriefMode] = useState<AmiBriefMode>('daily_plan');
  const [briefResult, setBriefResult] = useState<AmiBriefResult | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);

  const refreshMemories = useCallback(async () => {
    try {
      const list = await AmiClient.listMemories();
      setMemories(list);
    } catch {
      // ignore if unready
    }
  }, []);

  const loadWeather = useCallback(async (city?: string) => {
    setWeatherLoading(true);
    try {
      const wx = await AmiClient.getWeather({ city: city || cityQuery });
      setWeather(wx);
    } catch {
      // ignore initial offline weather errors
    } finally {
      setWeatherLoading(false);
    }
  }, [cityQuery]);

  useEffect(() => {
    void refreshMemories();
    void loadWeather('San Francisco');
  }, [refreshMemories, loadWeather]);

  const handleGenerateBrief = async (mode: AmiBriefMode) => {
    setBriefMode(mode);
    setBriefLoading(true);
    try {
      const res = await AmiClient.generateBrief(mode);
      setBriefResult(res);
    } catch {
      // handled gracefully
    } finally {
      setBriefLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 animate-in fade-in duration-200">
      {/* Bold Architectural Header */}
      <div className="rounded-xl p-5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> AMI Intelligence Suite
              </span>
              {!isAuthenticated && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-[#3A270B] border border-[#D97706] text-[10px] font-black text-[#78350F] dark:text-[#FCD34D]">
                  GUEST PREVIEW MODE
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#191536] dark:text-[#FFFFFF] tracking-tight">
              Advanced Multimodal Intelligence
            </h1>
            <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
              Live Voice &amp; Vision, 11 Specialized AI Agents, Grounded Web Research, Memory Vault, Workflows, and Scenario Forecasting.
            </p>
          </div>

          {/* Live Weather & Quick Brief Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadWeather(cityQuery);
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F3F0FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
            >
              <CloudSun className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0" />
              <div className="text-[11px] font-bold text-[#191536] dark:text-[#FFFFFF] min-w-[110px] tabular-nums">
                {weatherLoading
                  ? 'Updating...'
                  : weather
                  ? `${weather.temperatureC}°C · ${weather.conditionLabel}`
                  : 'Weather'}
              </div>
              <div className="flex items-center gap-1 border-l-2 border-[#C8BFEB] dark:border-[#2C2C38] pl-2">
                <MapPin className="w-3 h-3 text-[#48436E] dark:text-[#B8B8C6]" />
                <input
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  aria-label="Weather City"
                  className="w-24 bg-transparent text-[11px] font-black text-[#191536] dark:text-[#FFFFFF] focus:outline-none"
                />
              </div>
            </form>

            <button
              type="button"
              disabled={briefLoading}
              onClick={() => void handleGenerateBrief('daily_plan')}
              className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4BD6] dark:bg-[#CCFF00] dark:hover:bg-[#BCEE00] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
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
              className="min-h-[38px] px-3.5 py-2 rounded-lg bg-[#F7F5FF] dark:bg-[#18181D] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {briefLoading && briefMode === 'meeting_prep' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
              )}
              Session Prep
            </button>
          </div>
        </div>

        {/* Brief Output Banner when generated */}
        {briefResult && (
          <div className="p-4 rounded-xl bg-[#ECE7FF] dark:bg-[#1A1A22] border-2 border-[#6C5CE7] dark:border-[#CCFF00] space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">{briefResult.title}</h3>
                <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] mt-0.5">{briefResult.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => setBriefResult(null)}
                className="p-1 rounded bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <ul className="space-y-1 text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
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

        {/* Sub-Tab Rail */}
        <div className="flex flex-wrap gap-2 pt-2 border-t-2 border-[#EAE5FC] dark:border-[#24242E]">
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg border-2 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B]'
                    : 'bg-[#F7F5FF] dark:bg-[#18181D] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.id === 'memory' && memories.length > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                      active
                        ? 'bg-[#FFFFFF] text-[#191536]'
                        : 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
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
      {subTab === 'live' && (
        <AmiLiveVoicePanel
          onNavigateToTab={onNavigateToTab}
          onMemorySaved={() => void refreshMemories()}
        />
      )}
      {subTab === 'agents' && <AmiAgentsPanel onMemorySaved={() => void refreshMemories()} />}
      {subTab === 'research' && <AmiResearchPanel onMemorySaved={() => void refreshMemories()} />}
      {subTab === 'vision' && <AmiVisionPanel onMemorySaved={() => void refreshMemories()} />}
      {subTab === 'memory' && <AmiMemoryPanel memories={memories} onRefresh={refreshMemories} />}
      {subTab === 'workflows' && (
        <AmiWorkflowsAndSimPanel
          mode="workflows"
          onNavigateToTab={onNavigateToTab}
          onMemorySaved={() => void refreshMemories()}
        />
      )}
      {subTab === 'simulator' && (
        <AmiWorkflowsAndSimPanel
          mode="simulator"
          onNavigateToTab={onNavigateToTab}
          onMemorySaved={() => void refreshMemories()}
        />
      )}
    </div>
  );
};
