import React, { useId, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import {
  Flame,
  Shield,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Zap,
  Target,
  CheckCircle2,
  Grid,
} from 'lucide-react';
import {
  StreakData,
  StreakHeatmapDay,
  StreakCalendarCell,
  getStreakHeatmapDays,
  getStreakMilestoneInfo,
  getStreakCalendarMonth,
} from '../../utils/streakManager';

interface StreakHeatmapCardProps {
  streakData: StreakData;
  compact?: boolean;
  onOpenStreakModal?: () => void;
}

type TelemetryItem = {
  dateKey: string;
  dayLabel: string;
  isActive: boolean;
  isToday: boolean;
  questionsSolved: number;
  xpEarned: number;
  minutesStudied: number;
};

const INTENSITY_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-subtle text-ink-soft dark:text-ink-muted border-line',
  1: 'bg-[#DDD6FE] dark:bg-[#3E3385] text-ink border-[#C4B5FD] dark:border-[#5547B2]',
  2: 'bg-[#A78BFA] dark:bg-action text-white border-[#8B5CF6] dark:border-tint-strong',
  3: 'bg-action text-white border-action dark:border-[#A497F7]',
  4: 'bg-[#FFB84D] dark:bg-[#FFB84D] text-ink border-[#E09D3B] dark:border-[#FFD085]',
};

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const StreakHeatmapCard: React.FC<StreakHeatmapCardProps> = ({
  streakData,
  compact = false,
  onOpenStreakModal,
}) => {
  const now = useMemo(() => new Date(), []);
  const toggleLayoutId = useId();
  const [viewMode, setViewMode] = useState<'calendar' | 'heatmap'>('calendar');
  const [cursorMonth, setCursorMonth] = useState<{ year: number; month: number }>(() => ({
    year: now.getFullYear(),
    month: now.getMonth(),
  }));

  const days = useMemo(() => getStreakHeatmapDays(streakData, 84, now), [streakData, now]);
  const milestone = useMemo(() => getStreakMilestoneInfo(streakData), [streakData]);
  const calendarMonth = useMemo(
    () => getStreakCalendarMonth(streakData, cursorMonth.year, cursorMonth.month, now),
    [streakData, cursorMonth.year, cursorMonth.month, now]
  );

  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => {
    const today = days[days.length - 1];
    return today ? today.dateKey : '';
  });

  // 12-week grid grouped into 12 columns x 7 rows
  const weeks = useMemo(() => {
    const cols: StreakHeatmapDay[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      cols.push(days.slice(i, i + 7));
    }
    return cols;
  }, [days]);

  const activeDayCount = useMemo(() => days.filter((d) => d.isActive).length, [days]);
  const freezeShields = streakData.freezeDaysRemaining ?? 1;

  const activeTelemetry: TelemetryItem | null = useMemo(() => {
    const fromCalendar = calendarMonth.days.find((d) => d.dateKey === selectedDateKey);
    if (fromCalendar) return fromCalendar;
    const fromHeatmap = days.find((d) => d.dateKey === selectedDateKey);
    if (fromHeatmap) return fromHeatmap;
    return days[days.length - 1] || calendarMonth.days[0] || null;
  }, [calendarMonth.days, days, selectedDateKey]);

  const stepMonth = (delta: number) => {
    setCursorMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const isViewingCurrentMonth =
    cursorMonth.year === now.getFullYear() && cursorMonth.month === now.getMonth();

  const daysRemaining = Math.max(0, milestone.nextMilestone - milestone.current);

  return (
    <section
      aria-label="Study streak consistency tracker"
      className={`rounded-2xl bg-surface border border-line elev-1 ${
        compact ? 'p-3.5 space-y-3' : 'p-3.5 sm:p-5 space-y-3.5'
      }`}
    >
      {/* Top Row: Streak Count, Brief Summary & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#FFB84D] text-ink flex items-center justify-center shrink-0 streak-emblem">
            <Flame className={`w-4 h-4 fill-[#2D2A4A] ${milestone.current > 0 ? 'streak-flame-live' : ''}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-ink font-display tabular-nums">
                <AnimatedNumber value={milestone.current} suffix="-Day" /> Streak
              </h3>
              <span className="text-caption text-ink-soft tabular-nums">
                Best <AnimatedNumber value={milestone.longest} suffix="d" /> · <AnimatedNumber value={activeDayCount} suffix="/84d" /> · <AnimatedNumber value={freezeShields} suffix=" freeze" />
              </span>
            </div>
            <p className="text-caption text-ink-soft truncate">
              {daysRemaining === 0
                ? 'Top milestone reached — keep daily momentum active.'
                : `${daysRemaining} more day${daysRemaining === 1 ? '' : 's'} to reach your ${milestone.nextMilestone}-day milestone.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            role="tablist"
            aria-label="Streak view mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-subtle border border-line"
          >
            {(
              [
                { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
                { id: 'heatmap', label: '12 Weeks', icon: Grid },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const selected = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setViewMode(id)}
                  className={`relative inline-flex items-center gap-1 px-2 py-1 rounded-md text-caption font-bold transition-colors cursor-pointer ${
                    selected ? 'text-ink' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`streak-mode-${toggleLayoutId}`}
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-md bg-surface shadow-xs"
                    />
                  )}
                  <Icon className="relative z-10 w-3 h-3" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          {onOpenStreakModal && (
            <button
              type="button"
              onClick={onOpenStreakModal}
              className="px-2.5 py-1 rounded-lg border border-line text-caption font-bold text-brand-text dark:text-[#A89CF7] hover:bg-canvas dark:hover:bg-subtle transition-colors cursor-pointer"
            >
              Rules
            </button>
          )}
        </div>
      </div>

      {/* Visual Streak Milestone Progress Bar */}
      <div className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between text-caption font-semibold tabular-nums">
          <span className="text-ink">
            Goal Progress: <span className="text-brand-text dark:text-[#A89CF7] font-bold">{milestone.nextMilestone}-Day Milestone</span>
          </span>
          <span className="text-ink-soft font-bold">
            {milestone.current}/{milestone.nextMilestone}d ({milestone.progressPercent}%)
          </span>
        </div>

        <div className="w-full h-2.5 rounded-lg bg-subtle overflow-hidden border border-line">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(4, milestone.progressPercent)}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            className="h-full rounded-lg bg-gradient-to-r from-action via-brand to-amber-400"
            role="progressbar"
            aria-label="Progress toward next streak milestone"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={milestone.progressPercent}
          />
        </div>

        <div className="flex items-center justify-between gap-1 text-caption font-bold tabular-nums text-ink-soft">
          {milestone.allMilestones.slice(0, 6).map((m) => {
            const reached = milestone.longest >= m || milestone.current >= m;
            return (
              <span
                key={`ms-${m}`}
                className={`streak-milestone-icon ${
                  reached
                    ? 'text-[#4CAF8E] dark:text-[#5AC29E] font-extrabold'
                    : m === milestone.nextMilestone
                    ? 'text-brand-text dark:text-[#A89CF7] font-extrabold'
                    : ''
                }`}
              >
                {reached ? `✓${m}d` : `${m}d`}
              </span>
            );
          })}
        </div>
      </div>

      {/* Calendar or 12-Week Grid Body (fits inside 375px with zero horizontal scroll) */}
      <div className="pt-2 border-t border-line space-y-2">
        <AnimatePresence mode="wait" initial={false}>
        {viewMode === 'calendar' ? (
          <motion.div
            key={`cal-${cursorMonth.year}-${cursorMonth.month}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-ink">
                  {calendarMonth.monthLabel}
                </span>
                <span className="text-caption text-ink-soft tabular-nums">
                  · {calendarMonth.activeDaysCount} active
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  aria-label="Previous month"
                  className="w-7 h-7 flex items-center justify-center rounded-lg border border-line text-ink-soft hover:bg-canvas dark:hover:bg-subtle cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  disabled={isViewingCurrentMonth}
                  aria-label="Next month"
                  className="w-7 h-7 flex items-center justify-center rounded-lg border border-line text-ink-soft hover:bg-canvas dark:hover:bg-subtle disabled:bg-subtle dark:disabled:bg-surface disabled:text-[#9A94BC] dark:disabled:text-[#555566] disabled:border-[#DDD6FE] dark:disabled:border-[#22222B] disabled:cursor-default cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 7-column Sun-Sat Calendar */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_INITIALS.map((label, idx) => (
                <span
                  key={`wd-${idx}`}
                  className="text-caption font-bold text-ink-muted py-0.5 select-none"
                >
                  {label}
                </span>
              ))}

              {Array.from({ length: calendarMonth.leadingEmptySlots }).map((_, idx) => (
                <div key={`pad-${idx}`} aria-hidden="true" className="h-8" />
              ))}

              {calendarMonth.days.map((cell: StreakCalendarCell) => {
                const isSelected = activeTelemetry?.dateKey === cell.dateKey;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    aria-label={`${cell.dayLabel}: ${
                      cell.isActive
                        ? `${cell.questionsSolved} problems, ${cell.xpEarned} XP`
                        : 'No recorded activity'
                    }`}
                    className={`h-8 rounded-lg border text-caption font-bold tabular-nums flex items-center justify-center transition-colors ${
                      cell.isFuture
                        ? 'bg-canvas dark:bg-surface border-line dark:border-[#22222B] text-[#9A94BC] dark:text-[#555566] cursor-default'
                        : `${INTENSITY_CLASSES[cell.intensity]} cursor-pointer`
                    } ${
                      cell.isToday
                        ? 'ring-2 ring-brand dark:ring-[#FFB84D]'
                        : isSelected
                        ? 'ring-2 ring-[#2D2A4A] dark:ring-[#F1EFFF]'
                        : ''
                    }`}
                  >
                    {cell.dayNumber}
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="heatmap-12w"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-1.5"
          >
            <div className="grid grid-cols-12 gap-1">
              {weeks.map((week, weekIdx) => (
                <div key={`week-${weekIdx}`} className="flex flex-col gap-1 min-w-0">
                  <span className="text-caption font-bold text-ink-soft text-center h-3 leading-none truncate">
                    {weekIdx === 0 || week[0]?.monthLabel !== weeks[weekIdx - 1]?.[0]?.monthLabel
                      ? week[0]?.monthLabel
                      : ''}
                  </span>
                  {week.map((day) => {
                    const isSelected = activeTelemetry?.dateKey === day.dateKey;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => setSelectedDateKey(day.dateKey)}
                        aria-label={`${day.dayLabel}: ${
                          day.isActive
                            ? `${day.questionsSolved} problems, ${day.xpEarned} XP`
                            : 'No recorded activity'
                        }`}
                        title={`${day.dayLabel} — ${
                          day.isActive
                            ? `${day.questionsSolved} Qs, ${day.xpEarned} XP, ${day.minutesStudied}m`
                            : 'Inactive'
                        }`}
                        className={`w-full aspect-square rounded-[4px] border transition-transform cursor-pointer ${
                          INTENSITY_CLASSES[day.intensity]
                        } ${
                          day.isToday
                            ? 'ring-1 ring-brand dark:ring-[#FFB84D]'
                            : isSelected
                            ? 'ring-1 ring-[#2D2A4A] dark:ring-[#F1EFFF]'
                            : ''
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </motion.div>
        )}
        </AnimatePresence>

        {/* Single-line Compact Telemetry Footer + Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-caption text-ink-soft">
          {activeTelemetry ? (
            <div className="flex flex-wrap items-center gap-2.5 tabular-nums min-w-0">
              <span className="font-bold text-ink">
                {activeTelemetry.dayLabel}
                {activeTelemetry.isToday ? ' (Today)' : ''}
              </span>
              <span className="inline-flex items-center gap-1">
                <Target className="w-3 h-3 text-[#00B8A9]" />
                {activeTelemetry.questionsSolved} Qs
              </span>
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3 h-3 text-[#FFB84D]" />
                {activeTelemetry.xpEarned} XP
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-brand-text" />
                {activeTelemetry.minutesStudied}m
              </span>
              {activeTelemetry.isActive && (
                <span className="inline-flex items-center gap-0.5 font-bold text-[#4CAF8E]">
                  <CheckCircle2 className="w-3 h-3" />
                  Active
                </span>
              )}
            </div>
          ) : (
            <span>Tap any day to inspect telemetry</span>
          )}

          <div className="flex items-center gap-1 text-caption font-semibold shrink-0">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={`legend-${lvl}`}
                className={`w-2.5 h-2.5 rounded-[3px] border ${INTENSITY_CLASSES[lvl]}`}
                aria-hidden="true"
              />
            ))}
            <span>Peak</span>
          </div>
        </div>
      </div>

      {/* Freeze shield brief note */}
      <div className="flex items-center gap-1.5 text-caption text-ink-soft pt-0.5">
        <Shield className="w-3.5 h-3.5 text-[#00B8A9] shrink-0" />
        <span>
          {freezeShields > 0
            ? `${freezeShields} Streak Freeze shield active · Protects your streak if you miss 1 day.`
            : 'Complete a 7-day milestone to earn a Streak Freeze shield.'}
        </span>
      </div>
    </section>
  );
};
