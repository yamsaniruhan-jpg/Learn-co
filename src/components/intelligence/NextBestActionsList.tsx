import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  Clock,
  Zap,
  Calendar,
  Bot,
  AlertTriangle,
  Flame,
  HelpCircle,
} from 'lucide-react';
import { NextBestAction } from '../../types/analytics';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { AnalyticsClient } from '../../services/analyticsClient';
import { PlannerClient } from '../../services/plannerClient';
import { StudyTaskPriority, StudyTaskType } from '../../types/planner';

interface NextBestActionsListProps {
  actions: NextBestAction[];
  onNavigateTab?: (tab: string, context?: any) => void;
  onRefresh?: () => void;
}

export const NextBestActionsList: React.FC<NextBestActionsListProps> = ({
  actions,
  onNavigateTab,
  onRefresh,
}) => {
  const [scheduledIds, setScheduledIds] = useState<Record<string, boolean>>({});
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [scheduleErrors, setScheduleErrors] = useState<Record<string, string>>({});

  const resolveTaskType = (type: NextBestAction['type']): StudyTaskType => {
    switch (type) {
      case 'REMEDIATE_MISTAKE':
        return 'REVIEW_MISTAKES';
      case 'REVISE_DECAY':
        return 'REVISION';
      case 'EXPLORE_PREREQUISITE':
        return 'LEARN_CONCEPT';
      case 'CREATOR_RESOURCE_STUDY':
        return 'CREATOR_RESOURCE_REVIEW';
      default:
        return 'PRACTICE_QUESTIONS';
    }
  };

  const resolvePriority = (urgency: NextBestAction['urgency']): StudyTaskPriority => {
    if (urgency === 'HIGH') return 'HIGH';
    if (urgency === 'LOW') return 'LOW';
    return 'NORMAL';
  };

  const handleScheduleAction = async (action: NextBestAction) => {
    try {
      setSchedulingId(action.id);
      setScheduleErrors((prev) => {
        const next = { ...prev };
        delete next[action.id];
        return next;
      });
      const scheduledDate = new Date().toISOString().split('T')[0];
      const mistakeId =
        action.type === 'REMEDIATE_MISTAKE' &&
        typeof action.actionTarget?.context?.mistakeId === 'string'
          ? action.actionTarget.context.mistakeId
          : null;

      if (mistakeId) {
        await AnalyticsClient.scheduleMistakeRemediation(mistakeId, scheduledDate, '16:00');
      } else {
        await PlannerClient.saveTask({
          title: action.title,
          description: action.description,
          taskType: resolveTaskType(action.type),
          subjectId: action.subjectId,
          topicId: action.topicId,
          conceptId: action.conceptId,
          scheduledDate,
          scheduledStartTime: '16:00',
          estimatedDurationMinutes: Math.max(5, action.estimatedMinutes || 15),
          priority: resolvePriority(action.urgency),
          status: 'NOT_STARTED',
        });
      }
      setScheduledIds((prev) => ({ ...prev, [action.id]: true }));
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setScheduleErrors((prev) => ({
        ...prev,
        [action.id]: err?.message || 'Could not schedule this task. Please try again.',
      }));
    } finally {
      setSchedulingId(null);
    }
  };

  const getUrgencyBadge = (urgency: NextBestAction['urgency']) => {
    switch (urgency) {
      case 'HIGH':
        return (
          <span className="px-2 py-0.5 rounded text-caption font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 flex items-center gap-1">
            <Flame className="w-3 h-3 text-rose-600 dark:text-rose-400" />
            HIGH PRIORITY
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="px-2 py-0.5 rounded text-caption font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            RECOMMENDED
          </span>
        );
      case 'LOW':
      default:
        return (
          <span className="px-2 py-0.5 rounded text-caption font-bold bg-subtle text-ink-soft">
            OPTIONAL SPRINT
          </span>
        );
    }
  };

  if (!actions || actions.length === 0) {
    return (
      <Card variant="default" padding="lg" className="text-center py-8">
        <div className="w-12 h-12 rounded-2xl bg-tint text-brand-text flex items-center justify-center mx-auto mb-3">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-ink">
          All Concepts in Optimal State
        </h3>
        <p className="text-xs text-ink-soft max-w-md mx-auto mt-1">
          No critical decay or unresolved error patterns detected. Continue regular curriculum progression or challenge an exam ladder.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {actions.map((action, idx) => {
        const isScheduled = scheduledIds[action.id];
        const isScheduling = schedulingId === action.id;

        return (
          <Card
            key={action.id}
            variant="default"
            padding="md"
            className="transition-all hover:border-brand/50 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-tint text-brand-text text-xs font-bold flex items-center justify-center tabular-nums">
                    {idx + 1}
                  </span>
                  <Badge variant={action.subjectId} size="sm">
                    {action.subjectId.toUpperCase()}
                  </Badge>
                  {getUrgencyBadge(action.urgency)}
                  <span className="text-caption text-ink-muted tabular-nums">
                    Priority Score: {action.priorityScore}/100
                  </span>
                </div>
                <h4 className="text-sm font-bold text-ink">
                  {action.title}
                </h4>
                <p className="text-xs text-ink-soft">
                  {action.description}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0 text-xs text-ink-soft tabular-nums">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-ink-muted" />
                  {action.estimatedMinutes} mins
                </span>
                <span className="flex items-center gap-1 font-semibold text-amber-500">
                  <Zap className="w-3.5 h-3.5" />
                  +{action.xpReward} XP
                </span>
              </div>
            </div>

            {/* Pedagogical Justification Box */}
            <div className="bg-canvas p-2.5 rounded-xl border border-line flex items-start gap-2">
              <HelpCircle className="w-4 h-4 text-brand shrink-0 mt-0.5" />
              <div className="text-caption text-ink-soft">
                <span className="font-semibold text-ink">Pedagogical Rationale: </span>
                {action.explanation}
              </div>
            </div>

            {/* Action Triggers */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    if (onNavigateTab) {
                      onNavigateTab('practice', {
                        subjectId: action.subjectId,
                        conceptId: action.conceptId,
                        topicId: action.topicId,
                      });
                    }
                  }}
                  className="text-xs py-1.5 px-3"
                >
                  <span>Solve 5-Question Ladder</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>

                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleScheduleAction(action)}
                  disabled={isScheduled || isScheduling}
                  className="text-xs py-1.5 px-3"
                >
                  <Calendar className="w-3.5 h-3.5 mr-1" />
                  {isScheduled ? 'Scheduled in Planner' : isScheduling ? 'Scheduling...' : 'Schedule Task'}
                </Button>
              </div>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (onNavigateTab) {
                    onNavigateTab('copilot', {
                      prompt: `Explain why I struggled with "${action.title}" and derive the core invariants step-by-step.`,
                    });
                  }
                }}
                className="text-xs text-brand-text hover:bg-tint py-1.5 px-2.5"
              >
                <Bot className="w-3.5 h-3.5 mr-1" />
                Ask Copilot
              </Button>
            </div>
            {scheduleErrors[action.id] && (
              <p role="alert" className="text-caption font-semibold text-rose-600 dark:text-rose-400">
                {scheduleErrors[action.id]}
              </p>
            )}
          </Card>
        );
      })}
    </div>
  );
};
