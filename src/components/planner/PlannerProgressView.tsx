import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  Flame,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Zap,
  RotateCcw,
  Target,
} from 'lucide-react';
import {
  PlannerAnalytics,
  StudyScheduleSettings,
  PlannerAdaptationRecommendation,
} from '../../types/planner';
import { useAuth } from '../../context/AuthContext';
import { loadUserStreak } from '../../utils/streakManager';

interface PlannerProgressViewProps {
  analytics: PlannerAnalytics;
  settings: StudyScheduleSettings;
  recommendations: PlannerAdaptationRecommendation[];
  onApplyRecommendation?: (rec: PlannerAdaptationRecommendation) => void;
}

export const PlannerProgressView: React.FC<PlannerProgressViewProps> = ({
  analytics,
  settings,
  recommendations,
  onApplyRecommendation,
}) => {
  const chartData = analytics.dailyWorkloadForecast.map((d) => ({
    date: d.date.slice(5), // MM-DD
    minutes: d.totalMinutes,
    isOverloaded: d.isOverloaded,
    tasksCount: d.tasksCount,
  }));

  const { user, gamification } = useAuth();
  const streakData = loadUserStreak(user?.id || 'guest');
  const streakDays = streakData.currentStreak || gamification?.currentStreak || analytics.consistencyStreakDays || 1;

  const subjectData = Object.entries(analytics.subjectBreakdown).map(([sub, data]) => ({
    subject: sub.toUpperCase(),
    plannedMinutes: data.plannedMinutes,
    completedMinutes: data.completedMinutes,
  }));

  return (
    <div className="space-y-6">
      {/* 4 Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#23232D]">
          <div className="flex items-center justify-between text-xs text-[#48436E] dark:text-[#9E9EA9] mb-1">
            <span>Overall Completion</span>
            <CheckCircle2 className="w-4 h-4 text-[#008C80] dark:text-[#CCFF00]" />
          </div>
          <div className="text-2xl font-bold text-[#191536] dark:text-[#F4F4F6] tabular-nums mb-1">
            {analytics.completionRatePercent}%
          </div>
          <p className="text-[11px] text-[#48436E] dark:text-[#9E9EA9] tabular-nums">
            {analytics.completedTasksCount} of {analytics.plannedTasksCount} tasks completed
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#23232D]">
          <div className="flex items-center justify-between text-xs text-[#48436E] dark:text-[#9E9EA9] mb-1">
            <span>Consistency Streak</span>
            <Flame className="w-4 h-4 text-[#D98200] dark:text-[#FFB84D] fill-current" />
          </div>
          <div className="text-2xl font-bold text-[#D98200] dark:text-[#FFB84D] tabular-nums mb-1">
            {streakDays} {streakDays === 1 ? 'Day' : 'Days'}
          </div>
          <p className="text-[11px] text-[#48436E] dark:text-[#9E9EA9]">Active study consistency</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#23232D]">
          <div className="flex items-center justify-between text-xs text-[#48436E] dark:text-[#9E9EA9] mb-1">
            <span>Total Study Time</span>
            <Clock className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
          </div>
          <div className="text-2xl font-bold text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums mb-1">
            {Math.round((analytics.completedMinutes / 60) * 10) / 10}h
          </div>
          <p className="text-[11px] text-[#48436E] dark:text-[#9E9EA9] tabular-nums">
            of {Math.round((analytics.totalPlannedMinutes / 60) * 10) / 10}h planned
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#23232D]">
          <div className="flex items-center justify-between text-xs text-[#48436E] dark:text-[#9E9EA9] mb-1">
            <span>Remediation &amp; Spaced</span>
            <Sparkles className="w-4 h-4 text-[#6C5CE7] dark:text-[#A99DF5]" />
          </div>
          <div className="text-2xl font-bold text-[#6C5CE7] dark:text-[#A99DF5] tabular-nums mb-1">
            {analytics.weakAreaTasksCount + analytics.spacedRevisionTasksCount}
          </div>
          <p className="text-[11px] text-[#48436E] dark:text-[#9E9EA9] tabular-nums">
            {analytics.weakAreaTasksCount} mistake reviews, {analytics.spacedRevisionTasksCount} spaced
          </p>
        </div>
      </div>

      {/* 7-Day Workload Forecast vs Daily Capacity */}
      <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#23232D]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-[#E4E2F2] dark:border-[#23232D]">
          <div>
            <h4 className="text-sm font-bold text-[#191536] dark:text-[#F4F4F6]">7-Day Paced Workload Forecast</h4>
            <p className="text-xs text-[#48436E] dark:text-[#9E9EA9] mt-0.5 tabular-nums">
              Daily minutes scheduled vs configured capacity limit ({settings.dailyAvailableMinutes}m)
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#48436E] dark:text-[#9E9EA9]">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#6C5CE7]" /> Normal Load
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-rose-500" /> Overload Alert
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <XAxis dataKey="date" stroke="#71717A" fontSize={11} tickLine={false} />
              <YAxis stroke="#71717A" fontSize={11} tickLine={false} unit="m" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#141419',
                  borderColor: '#23232D',
                  color: '#F4F4F6',
                  borderRadius: '0.75rem',
                  fontSize: '12px',
                }}
                formatter={(value: any) => [`${value} mins`, 'Workload']}
              />
              <ReferenceLine
                y={settings.dailyAvailableMinutes || 120}
                stroke="#f43f5e"
                strokeDasharray="4 4"
                label={{
                  value: 'Limit',
                  fill: '#f43f5e',
                  fontSize: 10,
                  position: 'right',
                }}
              />
              <Bar dataKey="minutes" radius={[6, 6, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.isOverloaded ? '#f43f5e' : '#6C5CE7'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Adaptive AI Recommendations */}
      {recommendations.length > 0 && (
        <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#23232D]">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
            <h4 className="text-sm font-bold text-[#191536] dark:text-[#F4F4F6]">Adaptive Study Recommendations</h4>
          </div>

          <div className="space-y-3">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-xl bg-[#F5F5FB] dark:bg-[#16161C] border border-[#E4E2F2] dark:border-[#23232D] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <h5 className="font-semibold text-[#191536] dark:text-[#F4F4F6]">{rec.title}</h5>
                  <p className="text-[#48436E] dark:text-[#9E9EA9] mt-0.5">{rec.reason}</p>
                </div>

                {onApplyRecommendation && (
                  <button
                    onClick={() => onApplyRecommendation(rec)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] hover:bg-[#5B4BC4] dark:hover:bg-[#d8ff33] text-white dark:text-[#0B0B10] font-semibold shrink-0 transition-colors cursor-pointer"
                  >
                    Apply Adjustment
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
