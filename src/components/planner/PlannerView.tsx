import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  StudyPlan,
  StudyTask,
  StudyGoal,
  StudyScheduleSettings,
  PlannerAnalytics,
  ScheduleConflict,
  PlannerAdaptationRecommendation,
} from '../../types/planner';
import { PlannerClient } from '../../services/plannerClient';
import { AuthClient } from '../../services/authClient';
import {
  buildGuestPlannerOverview,
  computeGuestPlannerAnalytics,
} from '../../utils/guestMode';
import { PlannerHeader } from './PlannerHeader';
import { TodayTasksView } from './TodayTasksView';
import { MyPlanView } from './MyPlanView';
import { PlannerCalendarView } from './PlannerCalendarView';
import { PlannerGoalsView } from './PlannerGoalsView';
import { ChartSkeleton, ScreenSkeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { Button } from '../ui/Button';
import { RefreshCw, Sparkles, Bell, X } from 'lucide-react';
const PlannerProgressView = lazy(() =>
  import('./PlannerProgressView').then((m) => ({ default: m.PlannerProgressView }))
);
import { PlannerSettingsView } from './PlannerSettingsView';
import { AiPlanWizardModal } from './AiPlanWizardModal';
import { TaskModal } from './TaskModal';
import { VersionHistoryModal } from './VersionHistoryModal';
import { FocusSessionModal } from './FocusSessionModal';
import { awardXp } from '../../utils/xpManager';
import { useAuth } from '../../context/AuthContext';

export const PlannerView: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const isGuestSession = !isAuthenticated && !AuthClient.hasSession();

  const [activeTab, setActiveTab] = useState<
    'today' | 'my-plan' | 'calendar' | 'goals' | 'progress' | 'settings'
  >('today');

  // Core Backend / Guest Ephemeral State
  const [activePlan, setActivePlan] = useState<StudyPlan | null>(null);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [goals, setGoals] = useState<StudyGoal[]>([]);
  const [settings, setSettings] = useState<StudyScheduleSettings>({
    userId: user?.id || '',
    availableDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
    dailyAvailableMinutes: 120,
    preferredStartTime: '17:30',
    preferredEndTime: '20:30',
    preferredSessionLength: 45,
    breakDurationMinutes: 10,
    unavailablePeriods: [],
    autoRescheduleMissed: true,
    reminderNotifications: true,
    reminderMinutesBefore: 15,
    targetExamTrack: 'Advanced STEM Mastery',
  });
  const [analytics, setAnalytics] = useState<PlannerAnalytics>({
    totalPlannedMinutes: 0,
    completedMinutes: 0,
    plannedTasksCount: 0,
    completedTasksCount: 0,
    completionRatePercent: 0,
    consistencyStreakDays: 0,
    overdueTasksCount: 0,
    weakAreaTasksCount: 0,
    spacedRevisionTasksCount: 0,
    subjectBreakdown: {
      math: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      cs: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      physics: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      chemistry: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      biology: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      english: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
      data_science: { plannedMinutes: 0, completedMinutes: 0, tasksCount: 0 },
    },
    dailyWorkloadForecast: [],
  });
  const [conflicts, setConflicts] = useState<ScheduleConflict[]>([]);
  const [recommendations, setRecommendations] = useState<PlannerAdaptationRecommendation[]>([]);
  const [dueReminders, setDueReminders] = useState<
    Array<{ id: string; title: string; startTime: string; minutesUntilStart: number }>
  >([]);
  const [dismissedReminderIds, setDismissedReminderIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Modals state
  const [isAiWizardOpen, setIsAiWizardOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);
  const [isVersionModalOpen, setIsVersionModalOpen] = useState(false);
  const [isFocusModalOpen, setIsFocusModalOpen] = useState(false);
  const [focusTask, setFocusTask] = useState<StudyTask | null>(null);
  const [activeFocusSessionId, setActiveFocusSessionId] = useState<string | null>(null);

  const syncGuestDerivedState = useCallback(
    (nextTasks: StudyTask[], nextSettings: StudyScheduleSettings, basePlan?: StudyPlan | null) => {
      const nextAnalytics = computeGuestPlannerAnalytics(nextTasks, nextSettings);
      setAnalytics(nextAnalytics);
      setActivePlan((prev) => {
        const target = basePlan !== undefined ? basePlan : prev;
        if (!target) return target;
        return {
          ...target,
          totalTasksCount: nextTasks.length,
          completedTasksCount: nextTasks.filter((t) => t.status === 'COMPLETED').length,
          totalEstimatedHours: Math.round((nextAnalytics.totalPlannedMinutes / 60) * 10) / 10,
          completedHours: Math.round((nextAnalytics.completedMinutes / 60) * 10) / 10,
        };
      });
    },
    []
  );

  // Fetch all planner data from API via PlannerClient (or load ephemeral guest preview)
  const fetchPlannerData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    if (!AuthClient.hasSession()) {
      const guestOverview = buildGuestPlannerOverview();
      setActivePlan(guestOverview.plan);
      setTasks(guestOverview.tasks);
      setGoals(guestOverview.goals);
      setSettings(guestOverview.settings);
      setAnalytics(guestOverview.analytics);
      setConflicts(guestOverview.conflicts);
      setRecommendations(guestOverview.recommendations);
      setIsLoading(false);
      return;
    }
    try {
      const overview = await PlannerClient.getOverview();
      if (overview.plan !== undefined) setActivePlan(overview.plan);
      if (overview.tasks) setTasks(overview.tasks);
      if (overview.goals) setGoals(overview.goals);
      if (overview.settings) setSettings(overview.settings);
      if (overview.analytics) setAnalytics(overview.analytics);
      if (overview.conflicts) setConflicts(overview.conflicts);
      if (overview.recommendations) setRecommendations(overview.recommendations);
      PlannerClient.getReminders()
        .then((remData) => {
          if (remData?.enabled && Array.isArray(remData.reminders)) {
            setDueReminders(
              remData.reminders
                .filter((r) => r.isDueSoon)
                .slice(0, 3)
                .map((r) => ({
                  id: r.id,
                  title: r.title,
                  startTime: r.startTime,
                  minutesUntilStart: r.minutesUntilStart,
                }))
            );
          } else {
            setDueReminders([]);
          }
        })
        .catch(() => {});
    } catch (err: any) {
      console.error('Error loading study planner data:', err);
      setLoadError(err?.message || 'Could not load your study schedule. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlannerData();
  }, [fetchPlannerData]);

  // Task Status Toggle
  const handleToggleTaskStatus = async (taskId: string, currentStatus: string) => {
    const nextStatus: StudyTask['status'] =
      currentStatus === 'COMPLETED' ? 'NOT_STARTED' : 'COMPLETED';

    const nextTasks = tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: nextStatus,
            completedAt: nextStatus === 'COMPLETED' ? new Date().toISOString() : undefined,
          }
        : t
    );
    setTasks(nextTasks);

    if (isGuestSession) {
      syncGuestDerivedState(nextTasks, settings);
      return;
    }

    if (nextStatus === 'COMPLETED') {
      const taskObj = tasks.find((t) => t.id === taskId);
      awardXp(50, `Completed study task: ${taskObj?.title || 'Study Session'}`);
    }

    try {
      await PlannerClient.updateTaskStatus(taskId, nextStatus);
      const overview = await PlannerClient.getOverview();
      if (overview.analytics) setAnalytics(overview.analytics);
      if (overview.goals) setGoals(overview.goals);
      if (overview.conflicts) setConflicts(overview.conflicts);
    } catch (err) {
      console.error('Failed to toggle task status:', err);
      fetchPlannerData();
    }
  };

  // Save / Update Task
  const handleSaveTask = async (taskData: Partial<StudyTask>) => {
    if (isGuestSession) {
      const now = new Date().toISOString();
      let nextTasks: StudyTask[];
      if (editingTask && editingTask.id) {
        nextTasks = tasks.map((t) =>
          t.id === editingTask.id ? { ...t, ...taskData, updatedAt: now } : t
        );
      } else {
        const created: StudyTask = {
          id: `guest-task-${Date.now()}`,
          planId: activePlan?.id,
          userId: 'guest_scholar_id',
          title: taskData.title || 'Guest Study Task',
          description: taskData.description,
          taskType: taskData.taskType || 'LEARN_CONCEPT',
          subjectId: taskData.subjectId || 'math',
          scheduledDate: taskData.scheduledDate || new Date().toISOString().split('T')[0],
          scheduledStartTime: taskData.scheduledStartTime || '17:30',
          estimatedDurationMinutes: taskData.estimatedDurationMinutes || 45,
          priority: taskData.priority || 'NORMAL',
          status: 'NOT_STARTED',
          orderIndex: tasks.length,
          createdAt: now,
          updatedAt: now,
        };
        nextTasks = [created, ...tasks];
      }
      setTasks(nextTasks);
      syncGuestDerivedState(nextTasks, settings);
      return;
    }

    try {
      if (editingTask) {
        const updated = await PlannerClient.saveTask({ ...taskData, id: editingTask.id });
        setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? updated : t)));
      } else {
        const created = await PlannerClient.saveTask({
          ...taskData,
          planId: activePlan?.id || undefined,
        });
        setTasks((prev) => [created, ...prev]);
      }
      fetchPlannerData();
    } catch (err) {
      console.error('Failed to save study task:', err);
    }
  };

  // Delete Task
  const handleDeleteTask = async (taskId: string) => {
    if (isGuestSession) {
      const nextTasks = tasks.filter((t) => t.id !== taskId);
      setTasks(nextTasks);
      syncGuestDerivedState(nextTasks, settings);
      return;
    }
    try {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      await PlannerClient.deleteTask(taskId);
      fetchPlannerData();
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  };

  // Reschedule single task
  const handleRescheduleTask = async (taskId: string, newDate: string) => {
    if (isGuestSession) {
      const nextTasks = tasks.map((t) =>
        t.id === taskId ? { ...t, scheduledDate: newDate } : t
      );
      setTasks(nextTasks);
      syncGuestDerivedState(nextTasks, settings);
      return;
    }
    try {
      await PlannerClient.rescheduleTask(taskId, newDate);
      fetchPlannerData();
    } catch (err) {
      console.error('Failed to reschedule task:', err);
    }
  };

  // Batch Reschedule Missed Tasks
  const handleBatchRescheduleMissed = async () => {
    if (isGuestSession) {
      const todayStr = new Date().toISOString().split('T')[0];
      const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split('T')[0];
      const nextTasks = tasks.map((t) =>
        t.scheduledDate < todayStr && t.status !== 'COMPLETED' && t.status !== 'SKIPPED'
          ? { ...t, scheduledDate: tomorrowStr }
          : t
      );
      setTasks(nextTasks);
      syncGuestDerivedState(nextTasks, settings);
      return;
    }
    try {
      await PlannerClient.batchRescheduleMissed();
      fetchPlannerData();
    } catch (err) {
      console.error('Failed to batch reschedule missed tasks:', err);
    }
  };

  // Save / Update Goal
  const handleSaveGoal = async (goalData: Partial<StudyGoal>) => {
    if (isGuestSession) {
      const now = new Date().toISOString();
      if (goalData.id) {
        setGoals((prev) =>
          prev.map((g) => (g.id === goalData.id ? { ...g, ...goalData, updatedAt: now } : g))
        );
      } else {
        const created: StudyGoal = {
          id: `guest-goal-${Date.now()}`,
          userId: 'guest_scholar_id',
          title: goalData.title || 'Guest Milestone Goal',
          description: goalData.description,
          targetExam: goalData.targetExam || 'Advanced STEM Mastery',
          targetScore: goalData.targetScore || '90%',
          startDate: new Date().toISOString().split('T')[0],
          deadline: goalData.deadline || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
          subjects: goalData.subjects || ['math'],
          topics: goalData.topics || [],
          progressPercent: 0,
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now,
        };
        setGoals((prev) => [...prev, created]);
      }
      return;
    }

    try {
      const saved = await PlannerClient.saveGoal(goalData);
      if (goalData.id) {
        setGoals((prev) => prev.map((g) => (g.id === goalData.id ? saved : g)));
      } else {
        setGoals((prev) => [...prev, saved]);
      }
      fetchPlannerData();
    } catch (err) {
      console.error('Failed to save study goal:', err);
    }
  };

  // Delete Goal
  const handleDeleteGoal = async (goalId: string) => {
    if (isGuestSession) {
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
      return;
    }
    try {
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
      await PlannerClient.deleteGoal(goalId);
      fetchPlannerData();
    } catch (err) {
      console.error('Failed to delete goal:', err);
    }
  };

  // Save Schedule Settings
  const handleSaveSettings = async (updates: Partial<StudyScheduleSettings>) => {
    if (isGuestSession) {
      const nextSettings = { ...settings, ...updates };
      setSettings(nextSettings);
      syncGuestDerivedState(tasks, nextSettings);
      return;
    }
    try {
      const updated = await PlannerClient.saveSettings(updates);
      setSettings(updated);
      fetchPlannerData();
    } catch (err) {
      console.error('Failed to update schedule settings:', err);
    }
  };

  // Plan Rollback
  const handleRollbackVersion = async (versionId: string) => {
    if (!activePlan || isGuestSession) return;
    try {
      setLoadError(null);
      await PlannerClient.rollbackPlan(activePlan.id, versionId);
      fetchPlannerData();
    } catch (err: any) {
      setLoadError(err?.message || 'Could not restore that plan version. Please try again.');
    }
  };

  // Start Focus Session
  const handleStartFocusSession = (task: StudyTask | null) => {
    setFocusTask(task);
    setActiveFocusSessionId(null);
    setIsFocusModalOpen(true);
    if (isGuestSession) return;
    void PlannerClient.startFocusSession(
      task
        ? { taskId: task.id, title: task.title, subjectId: task.subjectId }
        : { title: 'Focused Study Sprint', subjectId: 'math' }
    )
      .then((res) => {
        if (res?.sessionId) setActiveFocusSessionId(res.sessionId);
      })
      .catch((err: any) => {
        setLoadError(err?.message || 'Focus timer opened, but server session tracking could not start.');
      });
  };

  // Edit Task helper
  const handleEditTask = (task: StudyTask) => {
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  const handleOpenNewTask = () => {
    setEditingTask(null);
    setIsTaskModalOpen(true);
  };

  const handleOpenNewTaskForDate = (dateStr: string) => {
    setEditingTask({
      id: '',
      userId: user?.id || 'guest_scholar_id',
      title: '',
      taskType: 'LEARN_CONCEPT',
      subjectId: 'math',
      scheduledDate: dateStr,
      scheduledStartTime: '17:30',
      estimatedDurationMinutes: 45,
      priority: 'NORMAL',
      status: 'NOT_STARTED',
      orderIndex: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setIsTaskModalOpen(true);
  };

  // After AI Plan is applied
  const handlePlanGeneratedAndApplied = (newPlan: StudyPlan, newTasks: StudyTask[]) => {
    setActivePlan(newPlan);
    setTasks(newTasks);
    if (isGuestSession) {
      syncGuestDerivedState(newTasks, settings, newPlan);
    } else {
      fetchPlannerData();
    }
    setActiveTab('my-plan');
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-canvas text-ink rounded-2xl overflow-hidden border border-line">
      {/* Planner Header & Navigation Sub-tabs */}
      <PlannerHeader
        plan={activePlan}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenAiWizard={() => setIsAiWizardOpen(true)}
        onOpenNewTask={handleOpenNewTask}
        onOpenFocusSession={() => {
          const nextTask = tasks.find((t) => t.status !== 'COMPLETED') || tasks[0] || null;
          handleStartFocusSession(nextTask);
        }}
        onOpenVersionHistory={() => setIsVersionModalOpen(true)}
      />

      {isGuestSession && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="p-3 rounded-xl bg-surface border border-line flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-ink">
              <Sparkles className="w-4 h-4 text-brand-text shrink-0" />
              <span>
                <strong>Guest Mode Preview</strong> · Interactive study schedule, goals &amp; calendar are temporary and will not be saved.
              </span>
            </div>
            <span className="text-caption font-semibold text-ink-soft dark:text-ink-muted">
              Sign in anytime to save &amp; sync
            </span>
          </div>
        </div>
      )}

      {!isGuestSession &&
        settings.reminderNotifications &&
        dueReminders.filter((r) => !dismissedReminderIds.includes(r.id)).length > 0 && (
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 space-y-2">
            {dueReminders
              .filter((r) => !dismissedReminderIds.includes(r.id))
              .map((rem) => (
                <div
                  key={rem.id}
                  className="p-3 rounded-xl bg-tint border border-line flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2 text-ink">
                    <Bell className="w-4 h-4 text-brand-text shrink-0" />
                    <span>
                      <strong>Upcoming Reminder:</strong> {rem.title} at {rem.startTime}{' '}
                      <span className="text-ink-soft">
                        ({rem.minutesUntilStart <= 0 ? 'starting now' : `in ${rem.minutesUntilStart}m`})
                      </span>
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss reminder"
                    onClick={() => setDismissedReminderIds((prev) => [...prev, rem.id])}
                    className="p-1 rounded-lg hover:bg-hover text-ink-soft hover:text-ink transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        )}

      {/* Main Tab Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {isLoading ? (
          <ScreenSkeleton rows={4} />
        ) : loadError ? (
          <EmptyState
            variant="error"
            title="Could not load study planner"
            description={loadError}
            action={
              <Button
                variant="primary"
                size="md"
                onClick={() => fetchPlannerData()}
                leftIcon={<RefreshCw className="w-4 h-4" />}
              >
                Retry
              </Button>
            }
          />
        ) : (
          <>
            {activeTab === 'today' && (
              <TodayTasksView
                tasks={tasks}
                allTasks={tasks}
                settings={settings}
                onToggleTaskStatus={handleToggleTaskStatus}
                onStartFocusSession={handleStartFocusSession}
                onEditTask={handleEditTask}
                onDeleteTask={handleDeleteTask}
                onRescheduleTask={handleRescheduleTask}
                onBatchRescheduleMissed={handleBatchRescheduleMissed}
                onOpenNewTask={handleOpenNewTask}
              />
            )}

            {activeTab === 'my-plan' && (
              <MyPlanView
                plan={activePlan}
                tasks={tasks}
                goals={goals}
                onToggleTaskStatus={handleToggleTaskStatus}
                onStartFocusSession={handleStartFocusSession}
                onEditTask={handleEditTask}
                onDeleteTask={handleDeleteTask}
                onOpenAiWizard={() => setIsAiWizardOpen(true)}
                onOpenNewTask={handleOpenNewTask}
                onOpenVersionHistory={() => setIsVersionModalOpen(true)}
              />
            )}

            {activeTab === 'calendar' && (
              <PlannerCalendarView
                tasks={tasks}
                conflicts={conflicts}
                settings={settings}
                onToggleTaskStatus={handleToggleTaskStatus}
                onStartFocusSession={handleStartFocusSession}
                onEditTask={handleEditTask}
                onDeleteTask={handleDeleteTask}
                onOpenNewTaskForDate={handleOpenNewTaskForDate}
              />
            )}

            {activeTab === 'goals' && (
              <PlannerGoalsView
                goals={goals}
                onSaveGoal={handleSaveGoal}
                onDeleteGoal={handleDeleteGoal}
              />
            )}

            {activeTab === 'progress' && (
              <Suspense fallback={<ChartSkeleton label="Loading progress & analytics charts..." />}>
                <PlannerProgressView
                  analytics={analytics}
                  settings={settings}
                  recommendations={recommendations}
                  onApplyRecommendation={async (rec) => {
                    if (isGuestSession) {
                      if (rec.type === 'RESCHEDULE_MISSED') {
                        await handleBatchRescheduleMissed();
                      }
                      return;
                    }
                    try {
                      await PlannerClient.applyRecommendation(rec.id);
                    } catch (err) {
                      console.error('Failed to apply adaptive recommendation:', err);
                    } finally {
                      fetchPlannerData();
                    }
                  }}
                />
              </Suspense>
            )}

            {activeTab === 'settings' && (
              <PlannerSettingsView settings={settings} onSaveSettings={handleSaveSettings} />
            )}
          </>
        )}
      </main>

      {/* Modals */}
      <AiPlanWizardModal
        isOpen={isAiWizardOpen}
        onClose={() => setIsAiWizardOpen(false)}
        onPlanGeneratedAndApplied={handlePlanGeneratedAndApplied}
      />

      <TaskModal
        task={editingTask}
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
        onDelete={editingTask ? () => handleDeleteTask(editingTask.id) : undefined}
      />

      {activePlan && (
        <VersionHistoryModal
          planId={activePlan.id}
          isOpen={isVersionModalOpen}
          onClose={() => setIsVersionModalOpen(false)}
          onRollback={handleRollbackVersion}
        />
      )}

      <FocusSessionModal
        task={focusTask}
        isOpen={isFocusModalOpen}
        onClose={() => {
          setIsFocusModalOpen(false);
          setFocusTask(null);
          setActiveFocusSessionId(null);
        }}
        onComplete={async (durationSeconds, notes, completed) => {
          if (isGuestSession) {
            return;
          }
          if (activeFocusSessionId) {
            try {
              await PlannerClient.stopFocusSession(activeFocusSessionId, durationSeconds, Boolean(completed), notes);
            } catch (err) {
              console.error('Failed to persist focus session:', err);
            }
          } else if (completed && durationSeconds >= 60) {
            // Fallback XP award only if server session ID wasn't initialized (server stopFocusSession already awards XP)
            const earned = Math.min(50, Math.floor((durationSeconds / 60) * 1.5));
            if (earned > 0) {
              awardXp(earned, `Focus study session: ${focusTask?.title || 'Deep Work'}`);
            }
          }
          await fetchPlannerData();
        }}
      />
    </div>
  );
};
