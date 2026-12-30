import React, { useState } from 'react';
import { Target, Calendar, Plus, Trash2, Sparkles, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { AchieversClient } from '../../services/achieversClient';
import type { AchieversGoal, AchieversProfileState, AchieversScheduleItem } from '../../types/achievers';

interface GoalsAndScheduleTabProps {
  profile: AchieversProfileState;
  busy: boolean;
  onProfileUpdate: (p: AchieversProfileState) => void;
  onError: (msg: string) => void;
  onStatus?: (msg: string) => void;
}

const DAYS: AchieversScheduleItem['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const GoalsAndScheduleTab: React.FC<GoalsAndScheduleTabProps> = ({
  profile,
  busy,
  onProfileUpdate,
  onError,
  onStatus,
}) => {
  const [timeframeFilter, setTimeframeFilter] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState<AchieversGoal['category']>('study');
  const [aiTopic, setAiTopic] = useState('Multivariable Calculus & HIIT Conditioning');
  const [generatingGoals, setGeneratingGoals] = useState(false);

  // Schedule state
  const [schDay, setSchDay] = useState<AchieversScheduleItem['day']>('Mon');
  const [schTime, setSchTime] = useState('18:00');
  const [schTitle, setSchTitle] = useState('');
  const [schCategory, setSchCategory] = useState<AchieversScheduleItem['category']>('study');
  const [schDuration, setSchDuration] = useState(45);

  const visibleGoals = profile.goals.filter((g) => g.timeframe === timeframeFilter);
  const completedCount = visibleGoals.filter((g) => g.completed).length;

  const handleGoalAction = async (
    action: 'add' | 'toggle' | 'sacrifice' | 'delete',
    payload: { id?: string; title?: string; timeframe?: AchieversGoal['timeframe']; category?: AchieversGoal['category'] }
  ): Promise<boolean> => {
    try {
      const updated = await AchieversClient.mutateGoal(action, payload);
      onProfileUpdate(updated);
      if (action === 'add') onStatus?.(`Added ${payload.timeframe || timeframeFilter} goal.`);
      else if (action === 'sacrifice') onStatus?.('Goal sacrificed (shield used or HP deducted).');
      else if (action === 'delete') onStatus?.('Goal removed.');
      return true;
    } catch (err: any) {
      onError(err?.message || 'Goal update failed.');
      return false;
    }
  };

  const handleScheduleAdd = async () => {
    const clean = schTitle.trim();
    if (!clean || busy) return;
    try {
      const updated = await AchieversClient.mutateSchedule('add', {
        day: schDay,
        time: schTime,
        title: clean,
        category: schCategory,
        durationMin: schDuration,
      });
      onProfileUpdate(updated);
      setSchTitle('');
      onStatus?.(`Added "${clean}" to ${schDay} schedule.`);
    } catch (err: any) {
      onError(err?.message || 'Failed to add time block.');
    }
  };

  const handleScheduleDelete = async (id: string) => {
    try {
      const updated = await AchieversClient.mutateSchedule('delete', { id });
      onProfileUpdate(updated);
      onStatus?.('Time block removed.');
    } catch (err: any) {
      onError(err?.message || 'Failed to remove time block.');
    }
  };

  const handleGenerateGoals = async () => {
    setGeneratingGoals(true);
    try {
      const res = await AchieversClient.generateAiGoals({ focusTopic: aiTopic, timeframe: timeframeFilter });
      onProfileUpdate(res.profile);
      onStatus?.(`Generated 3 ${timeframeFilter} goals for "${aiTopic}".`);
    } catch (err: any) {
      onError(err?.message || 'AI goal generation failed.');
    } finally {
      setGeneratingGoals(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* GOALS HORIZON */}
      <div className="lg:col-span-7 space-y-4">
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-ink flex items-center gap-2">
              <Target className="w-4 h-4 text-brand-text" />
              Multi-Horizon RPG Goals ({completedCount}/{visibleGoals.length})
            </h3>
            <div role="tablist" aria-label="Goal horizons" className="flex flex-wrap gap-1.5">
              {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  role="tab"
                  aria-selected={timeframeFilter === tf}
                  onClick={() => setTimeframeFilter(tf)}
                  className={`min-h-[38px] px-3 py-1 rounded-lg border text-xs font-extrabold capitalize cursor-pointer ${
                    timeframeFilter === tf
                      ? 'bg-action text-white border-action dark:text-white dark:border-action'
                      : 'bg-subtle text-ink-soft border-line'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          {/* Add manual goal */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder={`Add a ${timeframeFilter} goal...`}
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && goalTitle.trim() && !busy) {
                  e.preventDefault();
                  void handleGoalAction('add', {
                    title: goalTitle.trim(),
                    timeframe: timeframeFilter,
                    category: goalCategory,
                  }).then((ok) => {
                    if (ok) setGoalTitle('');
                  });
                }
              }}
              className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
            />
            <select
              value={goalCategory}
              onChange={(e) => setGoalCategory(e.target.value as AchieversGoal['category'])}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
            >
              <option value="study">Study</option>
              <option value="workout">Workout</option>
              <option value="general">General</option>
            </select>
            <button
              type="button"
              disabled={busy || !goalTitle.trim()}
              onClick={async () => {
                const ok = await handleGoalAction('add', {
                  title: goalTitle.trim(),
                  timeframe: timeframeFilter,
                  category: goalCategory,
                });
                if (ok) setGoalTitle('');
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>

          {/* AI Goal Generator */}
          <div className="p-3 rounded-xl bg-subtle border border-line flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-bold text-ink"
              placeholder="Focus topic for AI goals..."
            />
            <button
              type="button"
              disabled={generatingGoals}
              onClick={() => void handleGenerateGoals()}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#191536] dark:bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {generatingGoals ? 'Drafting...' : 'AI Generate 3 Goals'}
            </button>
          </div>

          {/* Goal List */}
          <div className="space-y-2.5">
            {visibleGoals.length === 0 && (
              <div className="p-5 rounded-xl bg-subtle border border-line text-center text-xs font-bold text-ink-soft">
                No {timeframeFilter} goals yet. Add one above or generate 3 with AI.
              </div>
            )}
            {visibleGoals.map((g) => (
              <div
                key={g.id}
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  g.completed
                    ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A]'
                    : g.sacrificed
                    ? 'bg-[#FFF0C7] dark:bg-[#2F2107] border-[#D97706]'
                    : 'bg-subtle border-line'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleGoalAction('toggle', { id: g.id })}
                  className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                >
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      g.completed ? 'text-[#0E5E40] dark:text-[#6EE7B7]' : 'text-ink-muted'
                    }`}
                  />
                  <div>
                    <div className={`text-xs sm:text-sm font-black ${g.completed ? 'line-through' : ''} text-ink`}>
                      {g.title}
                    </div>
                    <div className="text-caption text-ink-soft tabular-nums">
                      +{g.xpReward} XP · +{g.goldReward}g · {g.bossDamage} Boss DMG {g.sacrificed ? '· SACRIFICED' : ''}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!g.completed && !g.sacrificed && (
                    <button
                      type="button"
                      onClick={() => void handleGoalAction('sacrifice', { id: g.id })}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#D97706] text-[#78350F] dark:text-[#FCD34D] text-caption font-black cursor-pointer flex items-center gap-1"
                      title="Skip goal (uses 1 Freeze Shield or costs 15 HP)"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Sacrifice Skip
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleGoalAction('delete', { id: g.id })}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-surface border border-line text-ink-soft hover:text-rose-600 cursor-pointer"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* WEEKLY SCHEDULE BUILDER */}
      <div className="lg:col-span-5 space-y-4">
        <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
          <h3 className="text-sm font-black text-ink flex items-center gap-2">
            <Calendar className="w-4 h-4 text-brand-text" />
            Weekly Mon–Sun Time-Block Builder
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={schDay}
              onChange={(e) => setSchDay(e.target.value as AchieversScheduleItem['day'])}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <input
              type="time"
              value={schTime}
              onChange={(e) => setSchTime(e.target.value)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
            />
            <input
              type="text"
              placeholder="Block title (e.g., Physics Lab)..."
              value={schTitle}
              onChange={(e) => setSchTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleScheduleAdd();
                }
              }}
              className="col-span-2 min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
            />
            <select
              value={schCategory}
              onChange={(e) => setSchCategory(e.target.value as AchieversScheduleItem['category'])}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
            >
              <option value="study">Study</option>
              <option value="workout">Workout</option>
              <option value="lab">3D Lab</option>
              <option value="review">Review</option>
            </select>
            <input
              type="number"
              min={15}
              max={180}
              value={schDuration}
              onChange={(e) => setSchDuration(Math.max(15, Math.min(180, Number(e.target.value) || 45)))}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold tabular-nums text-ink"
            />
          </div>

          <button
            type="button"
            disabled={busy || !schTitle.trim()}
            onClick={() => void handleScheduleAdd()}
            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer disabled:opacity-50"
          >
            Add Time Block
          </button>

          <div className="space-y-2 max-h-[340px] overflow-y-auto">
            {profile.schedule.length === 0 && (
              <div className="p-4 rounded-xl bg-subtle border border-line text-center text-xs font-bold text-ink-soft">
                No time blocks scheduled yet.
              </div>
            )}
            {profile.schedule.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-subtle border border-line flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-caption font-black text-brand-text tabular-nums">
                    {item.day} · {item.time} · {item.durationMin}m ({item.category})
                  </div>
                  <div className="text-xs font-extrabold text-ink truncate">{item.title}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleScheduleDelete(item.id)}
                  className="p-2 text-ink-soft hover:text-rose-600 cursor-pointer"
                  aria-label="Remove schedule block"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
