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
  Zap as ZapIcon,
  Map,
  Target,
  BarChart3,
  Settings,
  Download,
} from 'lucide-react';
import { StudyPlan } from '../../types/planner';
import { useAuth } from '../../context/AuthContext';
import { XPIndicator } from '../ui/GamificationIndicators';
import { PlannerClient } from '../../services/plannerClient';

interface PlannerHeaderProps {
  plan: StudyPlan | null;
  activeTab: 'my-plan' | 'today' | 'calendar' | 'goals' | 'progress' | 'settings';
  onTabChange: (tab: 'my-plan' | 'today' | 'calendar' | 'goals' | 'progress' | 'settings') => void;
  onOpenAiWizard: () => void;
  onOpenNewTask: () => void;
  onOpenFocusSession: () => void;
  onOpenVersionHistory: () => void;
  onExportCalendar?: () => void;
}

export const PlannerHeader: React.FC<PlannerHeaderProps> = ({
  plan,
  activeTab,
  onTabChange,
  onOpenAiWizard,
  onOpenNewTask,
  onOpenFocusSession,
  onOpenVersionHistory,
  onExportCalendar,
}) => {
  const { gamification } = useAuth();
  const currentXp = gamification?.xp ?? 0;

  const tabs = [
    { id: 'today', label: "Today's tasks", icon: <ZapIcon size={15} /> },
    { id: 'my-plan', label: 'My plan', icon: <Map size={15} /> },
    { id: 'calendar', label: 'Calendar', icon: <Calendar size={15} /> },
    { id: 'goals', label: 'Goals', icon: <Target size={15} /> },
    { id: 'progress', label: 'Analytics', icon: <BarChart3 size={15} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={15} /> },
  ] as const;

  return (
    <div className="planner-head">
      <header className="page-head">
        <div>
          <div className="planner-eyebrow">
            <span className="micro">Study plan</span>
            <XPIndicator xp={currentXp} size="sm" />
            {plan && <span className="text-xs text-ink-muted tabular-nums">v{plan.version}</span>}
          </div>
          <h1>{plan?.title || 'Study planner'}</h1>
          <p>
            {plan?.description ||
              'An adaptive schedule built around your mastery, practice and retention.'}
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            onClick={() => (onExportCalendar ? onExportCalendar() : void PlannerClient.exportCalendarIcs())}
            className="btn-planner-quiet"
            title="Export schedule to Google, Apple, or Outlook Calendar (.ics)"
          >
            <Download size={15} /> Sync .ics
          </button>
          {plan && (
            <button type="button" id="btn-version-history" onClick={onOpenVersionHistory} className="btn-planner-quiet" title="Plan version history">
              <History size={15} /> History
            </button>
          )}
          <button type="button" id="btn-start-focus-session-header" onClick={onOpenFocusSession} className="btn-planner-quiet">
            <Zap size={15} /> Focus session
          </button>
          <button type="button" onClick={onOpenAiWizard} className="btn-planner-primary">
            <Sparkles size={15} /> AI plan
          </button>
          <button type="button" onClick={onOpenNewTask} className="btn-planner-primary">
            <Plus size={15} /> Add task
          </button>
        </div>
      </header>

      <div className="planner-tabs" role="tablist" aria-label="Planner sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
};
