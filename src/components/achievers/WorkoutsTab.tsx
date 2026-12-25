import React, { useEffect, useRef, useState } from 'react';
import { Dumbbell, Camera, Upload, Flame, BatteryLow, Sparkles } from 'lucide-react';
import { AchieversClient } from '../../services/achieversClient';
import type { AchieversProfileState, AchieversWeeklyWorkoutDay, AchieversWorkoutExercise } from '../../types/achievers';

interface WorkoutsTabProps {
  profile: AchieversProfileState;
  onProfileUpdate: (p: AchieversProfileState) => void;
  onError: (msg: string) => void;
}

const DEFAULT_DAILY: AchieversWorkoutExercise[] = [
  { exercise: 'Goblet Squats', setsReps: '4 × 12 reps', calories: 110, cue: 'Keep chest upright and brace core before descending.' },
  { exercise: 'Incline Pushups', setsReps: '3 × 15 reps', calories: 85, cue: 'Elbows tucked 45 degrees, control 2-second eccentric.' },
  { exercise: 'Dumbbell Bent-Over Rows', setsReps: '4 × 10 reps', calories: 95, cue: 'Pull shoulder blades back without rounding lower spine.' },
  { exercise: 'Forearm Plank Hold', setsReps: '3 × 45 sec', calories: 55, cue: 'Squeeze glutes and maintain straight line from head to heels.' },
];

const DEFAULT_WEEKLY: AchieversWeeklyWorkoutDay[] = [
  { day: 'Monday', focus: 'Upper Body Strength & Core Stability', durationMin: 40, intensity: 'Moderate-High' },
  { day: 'Tuesday', focus: 'Zone 2 Cardio & Hip Mobility', durationMin: 30, intensity: 'Low-Moderate' },
  { day: 'Wednesday', focus: 'Lower Body Power & Squats', durationMin: 45, intensity: 'High' },
  { day: 'Thursday', focus: 'Active Recovery & Thoracic Stretch', durationMin: 20, intensity: 'Restorative' },
  { day: 'Friday', focus: 'Full-Body Conditioning Circuit', durationMin: 35, intensity: 'High' },
  { day: 'Saturday', focus: 'Endurance Run / Cycling + Core', durationMin: 40, intensity: 'Moderate' },
  { day: 'Sunday', focus: 'Full Rest & Deep Mobility', durationMin: 15, intensity: 'Recovery' },
];

export const WorkoutsTab: React.FC<WorkoutsTabProps> = ({ profile, onProfileUpdate, onError }) => {
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [energy, setEnergy] = useState<'low' | 'normal' | 'high'>(profile.isLowEnergy ? 'low' : 'normal');
  const [soreness, setSoreness] = useState('');
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [dailyExercises, setDailyExercises] = useState<AchieversWorkoutExercise[]>(DEFAULT_DAILY);
  const [weeklyPlan, setWeeklyPlan] = useState<AchieversWeeklyWorkoutDay[]>(DEFAULT_WEEKLY);
  const [coachNote, setCoachNote] = useState('Maintain steady breathing and track RPE 7-8 on compound lifts.');
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  // Camera Form Check
  const videoRef = useRef<HTMLVideoElement>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [exerciseName, setExerciseName] = useState('Squat');
  const [formFeedback, setFormFeedback] = useState<string | null>(null);
  const [checkingForm, setCheckingForm] = useState(false);

  useEffect(() => {
    return () => {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    };
  }, []);

  // Macro Log
  const [mealNote, setMealNote] = useState('Oatmeal + 2 Eggs (420 kcal)');
  const [proteinGrams, setProteinGrams] = useState(32);

  const totalSelectedKcal = dailyExercises.reduce((acc, ex, i) => (checked[i] ? acc + ex.calories : acc), 0);

  const handleGeneratePlan = async (targetEnergy = energy) => {
    setLoadingPlan(true);
    try {
      const updated = await AchieversClient.toggleLowEnergy(targetEnergy === 'low');
      onProfileUpdate(updated);
      const res = await AchieversClient.generateWorkoutPlan({
        energyLevel: targetEnergy,
        sorenessNote: soreness,
        goalFocus: 'athletic strength and study stamina',
      });
      if (res.plan) {
        if (Array.isArray(res.plan.dailyWorkout)) setDailyExercises(res.plan.dailyWorkout);
        if (Array.isArray(res.plan.weeklyWorkout)) setWeeklyPlan(res.plan.weeklyWorkout);
        if (res.plan.coachNote) setCoachNote(res.plan.coachNote);
        setChecked({});
      }
    } catch (err: any) {
      onError(err?.message || 'Unable to generate AI workout plan.');
    } finally {
      setLoadingPlan(false);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCamActive(true);
      }
    } catch {
      onError('Camera unavailable. Upload an exercise snapshot image instead.');
    }
  };

  const stopCamera = () => {
    const stream = camStreamRef.current || (videoRef.current?.srcObject as MediaStream | null);
    stream?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
  };

  const runFormCheck = async (imageBase64: string) => {
    setCheckingForm(true);
    try {
      const res = await AchieversClient.checkExerciseForm({ imageBase64, exercise: exerciseName });
      setFormFeedback(res.feedback);
    } catch (err: any) {
      onError(err?.message || 'Form analysis failed.');
    } finally {
      setCheckingForm(false);
    }
  };

  const captureFromWebcam = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    void runFormCheck(dataUrl);
  };

  const handleLogSession = async () => {
    try {
      const updated = await AchieversClient.logWorkout({
        title: viewMode === 'daily' ? `Daily Conditioning (${energy})` : 'Weekly Conditioning Block',
        caloriesBurned: totalSelectedKcal || 180,
        proteinGrams,
        mealNote,
      });
      onProfileUpdate(updated);
      setChecked({});
    } catch (err: any) {
      onError(err?.message || 'Failed to log workout.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div role="tablist" aria-label="Workout schedule views" className="flex items-center gap-2">
          {(['daily', 'weekly'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={viewMode === m}
              onClick={() => setViewMode(m)}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-black capitalize cursor-pointer ${
                viewMode === m
                  ? 'bg-action text-white border-action dark:text-white dark:border-action'
                  : 'bg-surface text-ink-soft border-line'
              }`}
            >
              {m} Schedule
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Energy readiness level" className="flex items-center gap-1">
            {(['low', 'normal', 'high'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                aria-pressed={energy === lvl}
                onClick={() => setEnergy(lvl)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-caption font-black uppercase cursor-pointer ${
                  energy === lvl
                    ? 'bg-action border-action text-white'
                    : 'bg-surface border-line text-ink-soft'
                }`}
              >
                {lvl} Energy
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={async () => {
              const nextLow = !profile.isLowEnergy;
              setEnergy(nextLow ? 'low' : 'normal');
              const updated = await AchieversClient.toggleLowEnergy(nextLow);
              onProfileUpdate(updated);
            }}
            className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-black flex items-center gap-2 cursor-pointer ${
              profile.isLowEnergy
                ? 'bg-[#FFF0C7] dark:bg-[#2F2107] border-[#D97706] text-[#78350F] dark:text-[#FCD34D]'
                : 'bg-surface border-line text-ink'
            }`}
          >
            <BatteryLow className="w-4 h-4" />
            <span>Low-Energy Recovery: {profile.isLowEnergy ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-ink flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-brand-text" />
                {viewMode === 'daily' ? 'Today’s Conditioning Protocol' : '7-Day Split Blueprint'}
              </h3>
              <button
                type="button"
                disabled={loadingPlan}
                onClick={() => void handleGeneratePlan(energy)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-action text-white text-xs font-black cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {loadingPlan ? 'Generating...' : 'AI Tailor Plan'}
              </button>
            </div>

            <input
              type="text"
              placeholder="Soreness or joint note (e.g., tight hamstrings)..."
              value={soreness}
              onChange={(e) => setSoreness(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
            />

            <p className="text-xs font-semibold text-ink-soft p-3 rounded-xl bg-subtle border border-line">
              Coach Note: {coachNote}
            </p>

            {viewMode === 'daily' ? (
              <div className="space-y-2.5">
                {dailyExercises.map((ex, i) => (
                  <label
                    key={`${ex.exercise}-${i}`}
                    className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
                      checked[i]
                        ? 'bg-[#DDF7ED] dark:bg-[#113325] border-[#2FA87A]'
                        : 'bg-subtle border-line'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checked[i])}
                      onChange={(e) => setChecked((prev) => ({ ...prev, [i]: e.target.checked }))}
                      className="mt-1 w-4 h-4 accent-brand"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-black text-ink">{ex.exercise}</span>
                        <span className="text-xs font-mono font-bold text-brand-text tabular-nums">
                          {ex.setsReps} · {ex.calories} kcal
                        </span>
                      </div>
                      <p className="text-caption font-medium text-ink-soft mt-0.5">{ex.cue}</p>
                    </div>
                  </label>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {weeklyPlan.map((d) => (
                  <div
                    key={d.day}
                    className="p-3 rounded-xl bg-subtle border border-line flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-xs font-black text-brand-text">{d.day}</span>
                      <div className="text-xs font-bold text-ink">{d.focus}</div>
                    </div>
                    <div className="text-right text-caption tabular-nums text-ink-soft">
                      <div>{d.durationMin} min</div>
                      <div>{d.intensity}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Macro & Workout Commit */}
            <div className="pt-3 border-t border-line space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="text-xs font-bold text-ink">
                  Post-Workout Recovery Meal
                  <input
                    type="text"
                    value={mealNote}
                    onChange={(e) => setMealNote(e.target.value)}
                    className="mt-1 w-full min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold"
                  />
                </label>
                <label className="text-xs font-bold text-ink">
                  Protein Intake (g)
                  <input
                    type="number"
                    min={0}
                    max={250}
                    value={proteinGrams}
                    onChange={(e) => setProteinGrams(Number(e.target.value))}
                    className="mt-1 w-full min-h-[42px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold tabular-nums"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => void handleLogSession()}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#00B8A9] hover:bg-[#00998C] text-white border border-[#007D73] text-xs font-black cursor-pointer flex items-center justify-center gap-2"
              >
                <Flame className="w-4 h-4" />
                Log Workout &amp; Strike Boss (+{totalSelectedKcal || 180} kcal · +55 XP)
              </button>
            </div>
          </div>
        </div>

        {/* Camera Biomechanical Form Check */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
            <h3 className="text-sm font-black text-ink flex items-center gap-2">
              <Camera className="w-4 h-4 text-brand-text" />
              AI Vision Exercise Form Check
            </h3>

            <select
              value={exerciseName}
              onChange={(e) => setExerciseName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-bold text-ink"
            >
              <option value="Squat">Squat Posture</option>
              <option value="Pushup">Pushup Alignment</option>
              <option value="Plank">Forearm Plank Brace</option>
              <option value="Deadlift Hinge">Hip Hinge / Deadlifts</option>
            </select>

            <div className="rounded-xl bg-canvas border border-line overflow-hidden aspect-video flex items-center justify-center">
              <video ref={videoRef} className={`w-full h-full object-cover ${camActive ? 'block' : 'hidden'}`} muted playsInline />
              {!camActive && (
                <span className="text-xs font-mono text-ink-muted">Camera standby · Enable webcam or upload photo</span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {!camActive ? (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer"
                >
                  Open Camera
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={checkingForm}
                    onClick={captureFromWebcam}
                    className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-action text-white text-xs font-black cursor-pointer"
                  >
                    {checkingForm ? 'Analyzing...' : 'Analyze Pose'}
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FFE0E2] text-[#9E1C24] border border-[#E53935] text-xs font-black cursor-pointer"
                  >
                    Stop
                  </button>
                </>
              )}

              <label className="min-h-[44px] px-3 py-2 rounded-xl bg-subtle border border-line text-xs font-extrabold text-ink cursor-pointer flex items-center gap-1.5">
                <Upload className="w-4 h-4" />
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') void runFormCheck(reader.result);
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>

            {formFeedback && (
              <div className="p-3.5 rounded-xl bg-[#DDF7ED] dark:bg-[#113325] border border-[#2FA87A] text-xs font-medium text-ink dark:text-[#E4E4E7] whitespace-pre-wrap">
                {formFeedback}
              </div>
            )}

            {profile.workoutLogs.length > 0 && (
              <div className="pt-2 border-t border-line space-y-1.5">
                <div className="text-caption font-black uppercase tracking-wider text-ink-soft dark:text-ink-muted">
                  Recent Workout &amp; Macro Logs
                </div>
                {profile.workoutLogs.slice(0, 3).map((w) => (
                  <div key={w.id} className="text-xs font-bold text-ink flex justify-between">
                    <span className="truncate">{w.title}</span>
                    <span className="font-mono text-[#00B8A9] shrink-0">{w.caloriesBurned} kcal</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
