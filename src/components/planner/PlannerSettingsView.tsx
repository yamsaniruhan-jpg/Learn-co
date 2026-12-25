import React, { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  Clock,
  Calendar,
  Bell,
  RotateCcw,
  CheckCircle2,
  Zap,
  Plus,
  Trash2,
  Download,
} from 'lucide-react';
import { StudyScheduleSettings, DayOfWeek, UnavailablePeriod } from '../../types/planner';
import { PlannerClient } from '../../services/plannerClient';

interface PlannerSettingsViewProps {
  settings: StudyScheduleSettings;
  onSaveSettings: (updates: Partial<StudyScheduleSettings>) => Promise<void>;
}

const DAYS: { id: DayOfWeek; label: string }[] = [
  { id: 'mon', label: 'Mon' },
  { id: 'tue', label: 'Tue' },
  { id: 'wed', label: 'Wed' },
  { id: 'thu', label: 'Thu' },
  { id: 'fri', label: 'Fri' },
  { id: 'sat', label: 'Sat' },
  { id: 'sun', label: 'Sun' },
];

export const PlannerSettingsView: React.FC<PlannerSettingsViewProps> = ({
  settings,
  onSaveSettings,
}) => {
  const [availableDays, setAvailableDays] = useState<DayOfWeek[]>(settings.availableDays);
  const [dailyMinutes, setDailyMinutes] = useState(settings.dailyAvailableMinutes);
  const [preferredStartTime, setPreferredStartTime] = useState(settings.preferredStartTime);
  const [preferredEndTime, setPreferredEndTime] = useState(settings.preferredEndTime);
  const [preferredSessionLength, setPreferredSessionLength] = useState(
    settings.preferredSessionLength
  );
  const [breakDurationMinutes, setBreakDurationMinutes] = useState(
    settings.breakDurationMinutes
  );
  const [autoRescheduleMissed, setAutoRescheduleMissed] = useState(
    settings.autoRescheduleMissed
  );
  const [reminderNotifications, setReminderNotifications] = useState(
    settings.reminderNotifications
  );
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(
    settings.reminderMinutesBefore ?? 15
  );
  const [unavailablePeriods, setUnavailablePeriods] = useState<UnavailablePeriod[]>(
    settings.unavailablePeriods || []
  );
  const [newBlackoutStart, setNewBlackoutStart] = useState('');
  const [newBlackoutEnd, setNewBlackoutEnd] = useState('');
  const [newBlackoutReason, setNewBlackoutReason] = useState('');
  const [targetExamTrack, setTargetExamTrack] = useState(
    settings.targetExamTrack || 'Advanced STEM Mastery'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setAvailableDays(settings.availableDays);
    setDailyMinutes(settings.dailyAvailableMinutes);
    setPreferredStartTime(settings.preferredStartTime);
    setPreferredEndTime(settings.preferredEndTime);
    setPreferredSessionLength(settings.preferredSessionLength);
    setBreakDurationMinutes(settings.breakDurationMinutes);
    setAutoRescheduleMissed(settings.autoRescheduleMissed);
    setReminderNotifications(settings.reminderNotifications);
    setReminderMinutesBefore(settings.reminderMinutesBefore ?? 15);
    setUnavailablePeriods(settings.unavailablePeriods || []);
    setTargetExamTrack(settings.targetExamTrack || 'Advanced STEM Mastery');
  }, [settings]);

  const toggleDay = (d: DayOfWeek) => {
    if (availableDays.includes(d)) {
      if (availableDays.length > 1) {
        setAvailableDays(availableDays.filter((day) => day !== d));
      }
    } else {
      setAvailableDays([...availableDays, d]);
    }
  };

  const handleAddBlackoutPeriod = () => {
    if (!newBlackoutStart || !newBlackoutEnd) return;
    if (newBlackoutEnd < newBlackoutStart) {
      setFormError('Blackout end date must be on or after the start date.');
      return;
    }
    setFormError(null);
    setUnavailablePeriods((prev) => [
      ...prev,
      {
        id: `blackout-${Date.now()}`,
        startDate: newBlackoutStart,
        endDate: newBlackoutEnd,
        reason: newBlackoutReason.trim() || undefined,
      },
    ]);
    setNewBlackoutStart('');
    setNewBlackoutEnd('');
    setNewBlackoutReason('');
  };

  const handleRemoveBlackoutPeriod = (idx: number) => {
    setUnavailablePeriods((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preferredEndTime <= preferredStartTime) {
      setFormError('Preferred end time must be after preferred start time.');
      return;
    }
    setFormError(null);
    setIsSaving(true);
    try {
      await onSaveSettings({
        availableDays,
        dailyAvailableMinutes: dailyMinutes,
        preferredStartTime,
        preferredEndTime,
        preferredSessionLength,
        breakDurationMinutes,
        autoRescheduleMissed,
        reminderNotifications,
        reminderMinutesBefore,
        unavailablePeriods,
        targetExamTrack,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save schedule settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Card */}
      <div className="p-5 rounded-2xl bg-surface border border-line shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-tint dark:bg-hover border border-line text-brand-text">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-ink text-base">Planner &amp; Capacity Settings</h3>
            <p className="text-xs text-ink-soft">
              Configure your daily workload limits, available days, and scheduling heuristics
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Available Study Days */}
        <div className="p-5 rounded-2xl bg-surface border border-line shadow-sm space-y-3">
          <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
            Available Study Days
          </label>
          <div className="grid grid-cols-7 gap-2">
            {DAYS.map((d) => {
              const active = availableDays.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDay(d.id)}
                  className={`min-h-[44px] py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-action border-action text-white dark:border-action dark:text-white elev-1'
                      : 'bg-subtle border-line text-ink-soft hover:text-ink dark:hover:text-[#F1EFFF]'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Daily Capacity Slider */}
        <div className="p-5 rounded-2xl bg-surface border border-line shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
                Daily Available Study Time
              </label>
              <p className="text-xs text-ink-soft mt-0.5">
                The planner flags overload conflicts whenever scheduled tasks exceed this limit
              </p>
            </div>
            <span className="text-sm font-mono font-bold text-brand-text tabular-nums">
              {dailyMinutes} mins ({Math.floor(dailyMinutes / 60)}h {dailyMinutes % 60}m)
            </span>
          </div>

          <input
            type="range"
            min="30"
            max="300"
            step="15"
            value={dailyMinutes}
            onChange={(e) => setDailyMinutes(Number(e.target.value))}
            aria-label="Daily available study time in minutes"
            className="w-full h-2 bg-[#E4E2F2] dark:bg-[#2A2A36] rounded-lg appearance-none cursor-pointer accent-brand"
          />
        </div>

        {/* Time Windows & Session Durations */}
        <div className="p-5 rounded-2xl bg-surface border border-line shadow-sm space-y-4">
          <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
            Study Windows &amp; Durations
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-ink-soft mb-1.5">Preferred Start Time</label>
              <input
                type="time"
                value={preferredStartTime}
                onChange={(e) => setPreferredStartTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-soft mb-1.5">Preferred End Time</label>
              <input
                type="time"
                value={preferredEndTime}
                onChange={(e) => setPreferredEndTime(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-soft mb-1.5">
                Default Session Duration
              </label>
              <select
                value={preferredSessionLength}
                onChange={(e) => setPreferredSessionLength(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium tabular-nums"
              >
                <option value={30}>30 mins</option>
                <option value={45}>45 mins</option>
                <option value={60}>60 mins</option>
                <option value={90}>90 mins</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-ink-soft mb-1.5">Break Buffer (mins)</label>
              <select
                value={breakDurationMinutes}
                onChange={(e) => setBreakDurationMinutes(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 bg-subtle border border-line rounded-xl text-ink text-xs font-medium tabular-nums"
              >
                <option value={5}>5 mins</option>
                <option value={10}>10 mins</option>
                <option value={15}>15 mins</option>
              </select>
            </div>
          </div>
        </div>

        {/* Toggles & Preferences */}
        <div className="p-5 rounded-2xl bg-surface border border-line elev-1 space-y-3">
          <label className="block text-xs font-semibold text-ink uppercase tracking-wider mb-2">
            Automation &amp; Adaptive Settings
          </label>

          <label className="min-h-[44px] flex items-center justify-between p-3.5 rounded-xl bg-subtle border border-line cursor-pointer">
            <div>
              <span className="text-xs font-semibold text-ink block">
                Auto-Reschedule Missed Tasks
              </span>
              <span className="text-caption text-ink-soft">
                Automatically suggest moving past uncompleted sessions forward
              </span>
            </div>
            <input
              type="checkbox"
              checked={autoRescheduleMissed}
              onChange={(e) => setAutoRescheduleMissed(e.target.checked)}
              className="rounded border-line accent-brand w-5 h-5"
            />
          </label>

          <label className="min-h-[44px] flex items-center justify-between p-3.5 rounded-xl bg-subtle border border-line cursor-pointer">
            <div>
              <span className="text-xs font-semibold text-ink block">
                Study Session Reminders
              </span>
              <span className="text-caption text-ink-soft">
                Notify before scheduled study blocks and 1:1 mentorship sessions start
              </span>
            </div>
            <input
              type="checkbox"
              checked={reminderNotifications}
              onChange={(e) => setReminderNotifications(e.target.checked)}
              className="rounded border-line accent-brand w-5 h-5"
            />
          </label>

          {reminderNotifications && (
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-subtle border border-line">
              <div>
                <span className="text-xs font-semibold text-ink block">Reminder Lead Time</span>
                <span className="text-caption text-ink-soft">
                  Minutes before a scheduled study block or mentorship session begins
                </span>
              </div>
              <select
                value={reminderMinutesBefore}
                onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                aria-label="Reminder lead time in minutes"
                className="min-h-[40px] px-3 py-1.5 bg-surface border border-line rounded-xl text-ink text-xs font-medium tabular-nums"
              >
                <option value={5}>5 mins before</option>
                <option value={10}>10 mins before</option>
                <option value={15}>15 mins before</option>
                <option value={30}>30 mins before</option>
                <option value={60}>60 mins before</option>
              </select>
            </div>
          )}

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-subtle border border-line">
            <div>
              <span className="text-xs font-semibold text-ink block">
                External Calendar Sync (.ics)
              </span>
              <span className="text-caption text-ink-soft">
                Export scheduled study tasks and mentorship sessions to Google, Apple, or Outlook Calendar
              </span>
            </div>
            <button
              type="button"
              onClick={() => void PlannerClient.exportCalendarIcs().catch((err) => setFormError(err.message))}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-surface hover:bg-hover border border-line text-xs font-bold text-ink flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-brand-text" /> Export .ics
            </button>
          </div>
        </div>

        {/* Unavailable / Blackout Periods */}
        <div className="p-5 rounded-2xl bg-surface border border-line shadow-sm space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink uppercase tracking-wider">
              Unavailable / Exam Blackout Dates
            </label>
            <p className="text-xs text-ink-soft mt-0.5">
              Prevent AI plan generation from scheduling tasks during travel, exams, or breaks
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="date"
              value={newBlackoutStart}
              onChange={(e) => setNewBlackoutStart(e.target.value)}
              aria-label="Blackout start date"
              className="min-h-[40px] px-3 py-1.5 bg-subtle border border-line rounded-xl text-ink text-xs"
            />
            <input
              type="date"
              value={newBlackoutEnd}
              onChange={(e) => setNewBlackoutEnd(e.target.value)}
              aria-label="Blackout end date"
              className="min-h-[40px] px-3 py-1.5 bg-subtle border border-line rounded-xl text-ink text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newBlackoutReason}
                onChange={(e) => setNewBlackoutReason(e.target.value)}
                placeholder="Reason (optional)"
                className="flex-1 min-h-[40px] px-3 py-1.5 bg-subtle border border-line rounded-xl text-ink text-xs"
              />
              <button
                type="button"
                onClick={handleAddBlackoutPeriod}
                disabled={!newBlackoutStart || !newBlackoutEnd}
                className="min-h-[40px] px-3 rounded-xl bg-tint border border-line text-brand-text text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {unavailablePeriods.length > 0 && (
            <div className="space-y-2">
              {unavailablePeriods.map((period, idx) => (
                <div
                  key={`${period.startDate}-${period.endDate}-${idx}`}
                  className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-subtle border border-line text-xs"
                >
                  <div>
                    <span className="font-semibold text-ink tabular-nums">
                      {period.startDate} &rarr; {period.endDate}
                    </span>
                    {period.reason && (
                      <span className="ml-2 text-ink-soft">({period.reason})</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveBlackoutPeriod(idx)}
                    aria-label="Remove blackout period"
                    className="p-1.5 rounded-lg hover:bg-hover text-ink-soft hover:text-rose-500 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-danger-soft border border-line text-xs font-semibold text-danger">
            {formError}
          </div>
        )}

        {/* Save Button */}
        <div className="flex items-center justify-end gap-3 pt-2">
          {savedSuccess && (
            <span className="text-xs font-semibold text-[#247A5E] dark:text-[#7ADEC0] flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Settings Saved!
            </span>
          )}
          <button
            id="btn-save-planner-settings"
            type="submit"
            disabled={isSaving}
            className="min-h-[44px] flex items-center gap-2 px-6 py-2.5 rounded-xl bg-action hover:bg-action-hover border border-action text-white dark:hover:bg-action-hover dark:border-action dark:text-white text-xs font-bold elev-1 transition-all disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
          >
            <Save className="w-4 h-4" /> Save Schedule Preferences
          </button>
        </div>
      </form>
    </div>
  );
};
