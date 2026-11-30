import React from 'react';
import {
  Sparkles,
  Plus,
  Zap,
  History,
  Calendar,
  Layers,
  ChevronDown,
  Award,
} from 'lucide-react';
import { StudyPlan } from '../../types/planner';
import { useAuth } from '../../context/AuthContext';
import { XPIndicator } from '../ui/GamificationIndicators';

interface PlannerHeaderProps {
  plan: StudyPlan | null;
  activeTab: 'my-plan' | 'today' | 'calendar' | 'goals' | 'progress' | 'settings';
  onTabChange: (tab: 'my-plan' | 'today' | 'calendar' | 'goals' | 'progress' | 'settings') => void;
  onOpenAiWizard: () => void;
  onOpenNewTask: () => void;
  onOpenFocusSession: () => void;
  onOpenVersionHistory: () => void;
}

export const PlannerHeader: React.FC<PlannerHeaderProps> = ({
  plan,
  activeTab,
  onTabChange,
  onOpenAiWizard,
  onOpenNewTask,
  onOpenFocusSession,
  onOpenVersionHistory,
}) => {
  const { gamification } = useAuth();
  const currentXp = gamification?.xp ?? 0;

  const tabs = [
    { id: 'today', label: "Today's Tasks", icon: '⚡' },
    { id: 'my-plan', label: 'My Study Plan', icon: '🗺️' },
    { id: 'calendar', label: 'Calendar & Matrix', icon: '📅' },
    { id: 'goals', label: 'Milestone Goals', icon: '🎯' },
    { id: 'progress', label: 'Workload & Analytics', icon: '📊' },
    { id: 'settings', label: 'Planner Settings', icon: '⚙️' },
  ] as const;

  return (
    <div className="bg-[#FFFFFF] dark:bg-[#111114] border-b border-[#C8BFEB] dark:border-[#232329] shrink-0">
      {/* Top Banner Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6C5CE7] dark:text-[#CCFF00]">
              Study Plan
            </span>
            <XPIndicator xp={currentXp} size="sm" />
            {plan && (
              <span className="text-xs text-[#48436E] dark:text-[#9E9EA9] font-mono tabular-nums">
                · v{plan.version}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#191536] dark:text-[#F4F4F6] tracking-tight font-display">
            {plan?.title || 'Personalized Study Planner'}
          </h1>
          <p className="text-xs sm:text-sm text-[#48436E] dark:text-[#9E9EA9] mt-0.5">
            {plan?.description ||
              'Adaptive scheduling engine integrating concept mastery, practice drills, mistake remediation, and spaced retention.'}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {plan && (
            <button
              id="btn-version-history"
              onClick={onOpenVersionHistory}
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#191536] dark:text-[#F4F4F6] bg-[#F3F0FF] dark:bg-[#16161C] hover:bg-[#EDE9FE] dark:hover:bg-[#1C1C24] border border-[#C8BFEB] dark:border-[#232329] transition-all cursor-pointer"
              title="Plan Version History & Rollback"
            >
              <History className="w-3.5 h-3.5 text-[#48436E] dark:text-[#9E9EA9]" />
              <span>History</span>
            </button>
          )}

          <button
            id="btn-start-focus-session-header"
            onClick={onOpenFocusSession}
            className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#8A5A00] dark:text-[#FFD68A] bg-[#FFF0C7] hover:bg-[#FFE4A0] border border-[#E5A93B] transition-all cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-[#D98200] dark:text-[#FFB84D] fill-current" />
            <span>Focus Mode</span>
          </button>

          <button
            id="btn-new-task-header"
            onClick={onOpenNewTask}
            className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#191536] dark:text-[#F4F4F6] bg-[#F3F0FF] dark:bg-[#16161C] hover:bg-[#EDE9FE] dark:hover:bg-[#1C1C24] border border-[#C8BFEB] dark:border-[#232329] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>

          <button
            id="btn-open-ai-planner-wizard"
            onClick={onOpenAiWizard}
            className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#6C5CE7] dark:bg-[#CCFF00] hover:bg-[#5B4BC4] dark:hover:bg-[#d8ff33] text-white dark:text-[#09090B] shadow-sm transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>AI Plan Generator</span>
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-1 sm:space-x-2 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-planner-${tab.id}`}
              onClick={() => onTabChange(tab.id as any)}
              className={`min-h-[44px] flex items-center gap-2 px-3 sm:px-4 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00] bg-[#ECE8FF] dark:bg-[#1A2107]'
                  : 'border-transparent text-[#48436E] dark:text-[#9E9EA9] hover:text-[#191536] dark:hover:text-[#F4F4F6]'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
