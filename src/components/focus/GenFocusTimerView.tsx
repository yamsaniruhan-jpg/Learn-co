import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Plus,
  Volume2,
  VolumeX,
  Maximize2,
  Sparkles,
  CheckCircle2,
  BookOpen,
  Target,
  Flame,
  Award,
  Clock,
  Edit3,
  Trash2,
  Save,
  Check,
  Compass,
  Radio,
  Layers,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { SubjectId } from '../../types';
import { TopicItem } from '../../types/curriculum';
import { SUBJECT_SUMMARIES } from '../../data/curriculumMeta';
import { LearningClient } from '../../services/learningClient';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { awardXp } from '../../utils/xpManager';

export interface GenFocusTimerViewProps {
  onNavigateToTab?: (tab: string, context?: any) => void;
  onToggleZenMode?: () => void;
  onAwardXp?: (xp: number, reason: string) => void;
}

type TimerMode = 'pomodoro' | 'deep_work' | 'flow' | 'quick' | 'custom';
type SessionType = 'focus' | 'short_break' | 'long_break';
type AmbientSound = 'none' | 'binaural_40hz' | 'brown_noise' | 'rain' | 'cosmic_drone';

const MODE_CONFIGS: Record<TimerMode, { label: string; focusMin: number; breakMin: number; desc: string }> = {
  pomodoro: { label: 'Pomodoro Classic', focusMin: 25, breakMin: 5, desc: 'Standard 25/5 rhythm for steady cognitive momentum' },
  deep_work: { label: 'Deep Work Sprint', focusMin: 50, breakMin: 10, desc: 'Extended 50/10 block for difficult derivations & proofs' },
  flow: { label: 'Flow State Odyssey', focusMin: 90, breakMin: 20, desc: 'Deep 90/20 immersion for architecture & coding marathons' },
  quick: { label: 'Concept Burst', focusMin: 15, breakMin: 3, desc: 'Rapid 15/3 sprint for quick formula revision & flash checks' },
  custom: { label: 'Custom Sprint', focusMin: 30, breakMin: 5, desc: 'Tailor your own bespoke focus duration' },
};

export const GenFocusTimerView: React.FC<GenFocusTimerViewProps> = ({
  onNavigateToTab,
  onToggleZenMode,
  onAwardXp,
}) => {
  // Timer Mode & State
  const [activeMode, setActiveMode] = useState<TimerMode>('pomodoro');
  const [sessionType, setSessionType] = useState<SessionType>('focus');
  const [customMinutes, setCustomMinutes] = useState(30);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [totalDurationSeconds, setTotalDurationSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  // Subject & Study Goal Association
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('math');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');
  const [focusGoalText, setFocusGoalText] = useState('Master core topic invariants & derivations');

  // Stats in localStorage keyed by YYYY-MM-DD so daily counters start at 0 each day
  const todayKey = new Date().toISOString().slice(0, 10);
  const [completedSessionsToday, setCompletedSessionsToday] = useState<number>(() => {
    const savedDate = localStorage.getItem('learnco_focus_stats_date');
    if (savedDate !== todayKey) return 0;
    const saved = localStorage.getItem('learnco_focus_sessions_today');
    return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
  });
  const [totalMinutesFocusedToday, setTotalMinutesFocusedToday] = useState<number>(() => {
    const savedDate = localStorage.getItem('learnco_focus_stats_date');
    if (savedDate !== todayKey) return 0;
    const saved = localStorage.getItem('learnco_focus_minutes_today');
    return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
  });

  // Scratchpad State
  const [scratchNotes, setScratchNotes] = useState(() => {
    return localStorage.getItem('learnco_zen_scratchpad') || '### Focus Scratchpad\n* Formula invariants to double-check\n* Distraction dump (jot down stray thoughts here and return to work)\n';
  });
  const [isNotesSaved, setIsNotesSaved] = useState(false);

  // Ambient Audio (Pure Web Audio API Synthesizer - Zero External Assets)
  const [ambientSound, setAmbientSound] = useState<AmbientSound>('none');
  const [ambientVolume, setAmbientVolume] = useState(0.4);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundNodesRef = useRef<{ source?: any; gain?: GainNode; filter?: BiquadFilterNode; osc1?: OscillatorNode; osc2?: OscillatorNode }>({});

  const [allTopics, setAllTopics] = useState<TopicItem[]>([]);
  const [isLoadingTopics, setIsLoadingTopics] = useState<boolean>(true);
  const [topicError, setTopicError] = useState<string | null>(null);
  const currentSubject = SUBJECT_SUMMARIES.find((s) => s.id === selectedSubjectId) || SUBJECT_SUMMARIES[0];

  // Load topics for only the selected subject on demand
  const loadTopics = React.useCallback((subjectId: SubjectId) => {
    setIsLoadingTopics(true);
    setTopicError(null);
    return LearningClient.getSubjectCurriculum(subjectId)
      .then((subjectData) => {
        const topics = subjectData ? subjectData.chapters.flatMap((c) => c.topics) : [];
        setAllTopics(topics);
        setSelectedTopicId((prev) =>
          topics.length > 0 && (!prev || !topics.some((t) => t.id === prev)) ? topics[0].id : prev
        );
      })
      .catch((err: any) => {
        setTopicError(err?.message || 'Unable to load subject topics right now.');
      })
      .finally(() => {
        setIsLoadingTopics(false);
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoadingTopics(true);
    setTopicError(null);
    LearningClient.getSubjectCurriculum(selectedSubjectId)
      .then((subjectData) => {
        if (cancelled) return;
        const topics = subjectData ? subjectData.chapters.flatMap((c) => c.topics) : [];
        setAllTopics(topics);
        if (topics.length > 0 && (!selectedTopicId || !topics.some((t) => t.id === selectedTopicId))) {
          setSelectedTopicId(topics[0].id);
        }
      })
      .catch((err: any) => {
        if (cancelled) return;
        setTopicError(err?.message || 'Unable to load subject topics right now.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTopics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId]);

  // Update timer when mode or session type changes
  useEffect(() => {
    let targetMins = 25;
    if (sessionType === 'focus') {
      targetMins = activeMode === 'custom' ? customMinutes : MODE_CONFIGS[activeMode].focusMin;
    } else if (sessionType === 'short_break') {
      targetMins = activeMode === 'custom' ? 5 : MODE_CONFIGS[activeMode].breakMin;
    } else {
      targetMins = 15;
    }
    const secs = targetMins * 60;
    setTimerSeconds(secs);
    setTotalDurationSeconds(secs);
    setIsRunning(false);
  }, [activeMode, sessionType, customMinutes]);

  const completionRef = useRef<() => void>(() => {});

  // Handle completion of a focus block
  const handleSessionCompletion = () => {
    setIsRunning(false);
    playCompletionChime();

    if (sessionType === 'focus') {
      const durationMins = Math.max(1, Math.round(totalDurationSeconds / 60));
      const newSessions = completedSessionsToday + 1;
      const newMinutes = totalMinutesFocusedToday + durationMins;

      setCompletedSessionsToday(newSessions);
      setTotalMinutesFocusedToday(newMinutes);
      localStorage.setItem('learnco_focus_stats_date', todayKey);
      localStorage.setItem('learnco_focus_sessions_today', String(newSessions));
      localStorage.setItem('learnco_focus_minutes_today', String(newMinutes));

      const xpEarned = durationMins * 2; // e.g. 50 XP for 25m sprint
      if (onAwardXp) {
        onAwardXp(xpEarned, `Completed ${durationMins}-minute Gen Focus Block`);
      } else {
        awardXp(xpEarned, `Completed ${durationMins}-minute Focus Sprint`);
      }

      // Switch to short break
      setSessionType('short_break');
    } else {
      // Break completed -> back to focus
      setSessionType('focus');
    }
  };

  completionRef.current = handleSessionCompletion;

  // Main countdown timer interval
  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          completionRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning]);

  // Web Audio Synthesizer: Soundscapes
  const stopAmbientAudio = () => {
    try {
      if (soundNodesRef.current.osc1) soundNodesRef.current.osc1.stop();
      if (soundNodesRef.current.osc2) soundNodesRef.current.osc2.stop();
      if (soundNodesRef.current.source) soundNodesRef.current.source.stop();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close();
      }
    } catch (e) {
      // Audio already stopped
    }
    audioCtxRef.current = null;
    soundNodesRef.current = {};
  };

  const startAmbientAudio = (type: AmbientSound) => {
    stopAmbientAudio();
    if (type === 'none') return;

    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(ambientVolume, ctx.currentTime);
      masterGain.connect(ctx.destination);
      soundNodesRef.current.gain = masterGain;

      if (type === 'binaural_40hz') {
        // Binaural Gamma Focus: Left ear 200 Hz, Right ear 240 Hz (40 Hz beat frequency)
        const merger = ctx.createChannelMerger(2);
        const oscLeft = ctx.createOscillator();
        const oscRight = ctx.createOscillator();

        oscLeft.type = 'sine';
        oscLeft.frequency.setValueAtTime(200, ctx.currentTime);
        oscRight.type = 'sine';
        oscRight.frequency.setValueAtTime(240, ctx.currentTime);

        const gainLeft = ctx.createGain();
        gainLeft.gain.setValueAtTime(0.3, ctx.currentTime);
        const gainRight = ctx.createGain();
        gainRight.gain.setValueAtTime(0.3, ctx.currentTime);

        oscLeft.connect(gainLeft);
        gainLeft.connect(merger, 0, 0);

        oscRight.connect(gainRight);
        gainRight.connect(merger, 0, 1);

        merger.connect(masterGain);
        oscLeft.start();
        oscRight.start();

        soundNodesRef.current.osc1 = oscLeft;
        soundNodesRef.current.osc2 = oscRight;
      } else if (type === 'brown_noise' || type === 'rain') {
        // Synthesize Pink/Brown Noise via 2-second looped audio buffer
        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);

        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 3.5; // Gain boost
        }

        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = type === 'rain' ? 'bandpass' : 'lowpass';
        filter.frequency.setValueAtTime(type === 'rain' ? 800 : 350, ctx.currentTime);
        if (type === 'rain') filter.Q.setValueAtTime(0.7, ctx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(masterGain);
        whiteNoise.start();

        soundNodesRef.current.source = whiteNoise;
        soundNodesRef.current.filter = filter;
      } else if (type === 'cosmic_drone') {
        // Deep cosmic chord: 110 Hz + 165 Hz (perfect fifth harmonic)
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(110, ctx.currentTime);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(164.81, ctx.currentTime);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(400, ctx.currentTime);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(masterGain);

        osc1.start();
        osc2.start();
        soundNodesRef.current.osc1 = osc1;
        soundNodesRef.current.osc2 = osc2;
      }
    } catch (e) {
      console.warn('Web Audio Ambient Synthesizer initial error:', e);
    }
  };

  const playCompletionChime = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.3); // A5

      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.3);
    } catch (e) {
      // Audio fallback
    }
  };

  // Change soundscape
  const handleSelectSound = (sound: AmbientSound) => {
    setAmbientSound(sound);
    startAmbientAudio(sound);
  };

  // Stop ambient audio on unmount
  useEffect(() => {
    return () => {
      stopAmbientAudio();
    };
  }, []);

  // Update volume
  useEffect(() => {
    if (soundNodesRef.current.gain && audioCtxRef.current) {
      soundNodesRef.current.gain.gain.setValueAtTime(ambientVolume, audioCtxRef.current.currentTime);
    }
  }, [ambientVolume]);

  const handleNotesChange = (val: string) => {
    setScratchNotes(val);
    localStorage.setItem('learnco_zen_scratchpad', val);
    setIsNotesSaved(true);
    setTimeout(() => setIsNotesSaved(false), 2000);
  };

  const handleResetTimer = () => {
    setIsRunning(false);
    let targetMins = 25;
    if (sessionType === 'focus') {
      targetMins = activeMode === 'custom' ? customMinutes : MODE_CONFIGS[activeMode].focusMin;
    } else {
      targetMins = MODE_CONFIGS[activeMode].breakMin;
    }
    setTimerSeconds(targetMins * 60);
  };

  const handleAddFiveMinutes = () => {
    setTimerSeconds((prev) => prev + 5 * 60);
    setTotalDurationSeconds((prev) => prev + 5 * 60);
  };

  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const progressPercentage = Math.max(
    0,
    Math.min(100, ((totalDurationSeconds - timerSeconds) / (totalDurationSeconds || 1)) * 100)
  );

  // SVG Circle Dimensions
  const circleRadius = 130;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circleCircumference - (progressPercentage / 100) * circleCircumference;

  const [pulseToast, setPulseToast] = useState<string | null>(null);

  const handleLogFocusPulse = () => {
    const xp = 25;
    if (onAwardXp) {
      onAwardXp(xp, 'Logged Focus Pulse');
    } else {
      awardXp(xp, 'Logged Focus Pulse');
    }
    const newSessions = completedSessionsToday + 1;
    const newMinutes = totalMinutesFocusedToday + 15;
    setCompletedSessionsToday(newSessions);
    setTotalMinutesFocusedToday(newMinutes);
    localStorage.setItem('learnco_focus_stats_date', todayKey);
    localStorage.setItem('learnco_focus_sessions_today', String(newSessions));
    localStorage.setItem('learnco_focus_minutes_today', String(newMinutes));
    setPulseToast('+25 XP awarded for Focus Pulse!');
    setTimeout(() => setPulseToast(null), 3000);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C8BFEB] dark:border-[#2C2C38] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#ECE8FF] text-[#6C5CE7] dark:text-[#A99DF5]">
              <Clock className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black text-[#191536] dark:text-[#FFFFFF] font-display tracking-tight">
              Focus Timer
            </h1>
            <Badge variant="primary" size="sm">
              Deep Work
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#48436E] dark:text-[#B8B8C6] mt-1">
            Calibrated focus cycles, ambient soundscapes, and instant XP logs.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {onToggleZenMode && (
            <Button
              variant="outline"
              size="md"
              leftIcon={<Maximize2 className="w-4 h-4 text-[#6C5CE7] dark:text-[#A99DF5]" />}
              onClick={onToggleZenMode}
              title="Enter distraction-free fullscreen Zen mode (Esc to exit)"
            >
              Zen Mode
            </Button>
          )}

          <Button
            variant="ghost"
            size="md"
            leftIcon={<RotateCcw className="w-4 h-4" />}
            onClick={handleResetTimer}
          >
            Reset
          </Button>
        </div>
      </div>

      {/* Main Grid: Timer Centerpiece + Right Sidebar Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Left 7 Columns: Focus Timer Center Stage */}
        <div className="lg:col-span-7 space-y-6">
          <Card variant="default" padding="lg" className="relative overflow-hidden">
            {/* Session Type Pill (Focus vs. Break) */}
            <div className="flex items-center justify-center gap-2 mb-6">
              <button
                onClick={() => setSessionType('focus')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  sessionType === 'focus'
                    ? 'bg-[#6C5CE7] text-white shadow-sm'
                    : 'bg-[#F3F0FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border border-[#C8BFEB] dark:border-[#2C2C38]'
                }`}
              >
                Deep Focus Sprint
              </button>
              <button
                onClick={() => setSessionType('short_break')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  sessionType === 'short_break'
                    ? 'bg-[#00B8A9] text-white shadow-sm'
                    : 'bg-[#F3F0FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border border-[#C8BFEB] dark:border-[#2C2C38]'
                }`}
              >
                Rest &amp; Recovery
              </button>
            </div>

            {/* Circular Progress Display */}
            <div className="relative flex items-center justify-center my-4">
              <svg className="w-72 h-72 sm:w-80 sm:h-80 -rotate-90 transform" viewBox="0 0 300 300">
                {/* Background Track */}
                <circle
                  cx="150"
                  cy="150"
                  r={circleRadius}
                  className="stroke-slate-100 dark:stroke-slate-700"
                  strokeWidth="12"
                  fill="none"
                />
                {/* Active Progress Ring */}
                <circle
                  cx="150"
                  cy="150"
                  r={circleRadius}
                  className={`transition-all duration-1000 ease-linear ${
                    sessionType === 'focus'
                      ? 'stroke-indigo-600 dark:stroke-indigo-500'
                      : 'stroke-emerald-500 dark:stroke-emerald-400'
                  }`}
                  strokeWidth="12"
                  strokeDasharray={circleCircumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>

              {/* Central Clock Display */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
                <span className="text-5xl sm:text-6xl font-black font-mono tracking-tight text-slate-900 dark:text-white drop-shadow-sm">
                  {timeFormatted}
                </span>

                <span className="text-xs uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500 mt-2">
                  {sessionType === 'focus' ? 'Focus Interval' : 'Restorative Break'}
                </span>

                {/* Selected Topic Tag */}
                <div className="mt-3 flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-[#18181F] border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 max-w-[200px] truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: currentSubject.color }}
                  />
                  <span className="truncate">{currentSubject.name}</span>
                </div>
              </div>
            </div>

            {/* Primary Controls */}
            <div className="flex items-center justify-center gap-4 mt-6">
              <Button
                variant="ghost"
                size="md"
                onClick={handleAddFiveMinutes}
                title="Add 5 minutes to current timer"
                className="rounded-xl"
              >
                <Plus className="w-4 h-4 mr-1" /> 5m
              </Button>

              <button
                onClick={() => setIsRunning((prev) => !prev)}
                className={`min-w-[56px] min-h-[56px] p-5 rounded-full text-white shadow-md transition-all active:scale-95 cursor-pointer ${
                  isRunning
                    ? 'bg-[#FFB84D] hover:bg-[#F0A432] text-[#191536]'
                    : 'bg-[#6C5CE7] hover:bg-[#5B4BC4]'
                }`}
                title={isRunning ? 'Pause Timer' : 'Start Focus Sprint'}
                aria-label={isRunning ? 'Pause Timer' : 'Start Focus Sprint'}
              >
                {isRunning ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-0.5" />}
              </button>

              <Button
                variant="ghost"
                size="md"
                onClick={handleSessionCompletion}
                title="Complete session and advance"
                className="rounded-xl"
              >
                <SkipForward className="w-4 h-4 mr-1" /> Skip
              </Button>
            </div>

            {/* Focus Pulse Quick Action & XP Feedback */}
            <div className="mt-4 flex flex-col items-center justify-center gap-2">
              <Button
                variant="xp"
                size="md"
                onClick={handleLogFocusPulse}
                leftIcon={<Zap className="w-4 h-4 fill-current" />}
                title="Log a 15-minute quick Focus Pulse (+25 XP)"
              >
                Log Focus Pulse (+25 XP)
              </Button>

              {pulseToast && (
                <div className="px-3.5 py-1.5 rounded-xl bg-[#DDF7ED] border border-[#34B88A] text-[#247A5E] dark:text-[#7ADEC0] text-xs font-bold animate-in fade-in flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{pulseToast}</span>
                </div>
              )}
            </div>

            {/* Mode Presets Buttons */}
            <div className="mt-6 pt-6 border-t border-[#C8BFEB] dark:border-[#2C2C38]">
              <div className="text-[11px] font-bold text-[#48436E] dark:text-[#B8B8C6] uppercase tracking-wider mb-2.5">
                Calibrated Focus Presets
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['pomodoro', 'deep_work', 'flow', 'quick'] as TimerMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => {
                      setActiveMode(mode);
                      setSessionType('focus');
                    }}
                    className={`min-h-[44px] p-2.5 rounded-xl text-left border-2 transition-colors cursor-pointer ${
                      activeMode === mode
                        ? 'bg-[#ECE8FF] dark:bg-[#1E1E26] border-[#6C5CE7] dark:border-[#CCFF00] text-[#5B4BC4] dark:text-[#CCFF00]'
                        : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{MODE_CONFIGS[mode].label.split(' ')[0]}</div>
                    <div className="text-[10px] font-bold text-[#48436E] dark:text-[#B8B8C6] font-mono tabular-nums mt-0.5">
                      {MODE_CONFIGS[mode].focusMin}m / {MODE_CONFIGS[mode].breakMin}m
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {/* Distraction Dump & Scratchpad */}
          <Card variant="default" padding="md" className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-indigo-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Distraction Dump & Focus Scratchpad
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {isNotesSaved && (
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold animate-in fade-in">
                    <Check className="w-3.5 h-3.5" /> Saved
                  </span>
                )}
                <button
                  onClick={() => handleNotesChange('')}
                  className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                  title="Clear scratchpad"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <textarea
              value={scratchNotes}
              onChange={(e) => handleNotesChange(e.target.value)}
              placeholder="Dump stray thoughts, formulas, or questions here to clear working memory without breaking flow..."
              className="w-full h-28 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </Card>
        </div>

        {/* Right 5 Columns: Subject Alignment & Ambient Soundscape & Stats */}
        <div className="lg:col-span-5 space-y-6">
          {/* Target Subject & Topic Alignment Card */}
          <Card variant="default" padding="md" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-indigo-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Subject & Concept Target
                </h3>
              </div>
              <Badge variant="primary" size="sm">
                +25 XP per session
              </Badge>
            </div>

            {/* Subject Selector Buttons */}
            <div>
              <label className="text-xs font-semibold text-[#48436E] dark:text-[#B8B8C6] block mb-1.5">
                Target Subject:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SUBJECT_SUMMARIES.map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => setSelectedSubjectId(sub.id as SubjectId)}
                    className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      selectedSubjectId === sub.id
                        ? 'bg-[#6C5CE7] text-white shadow-xs'
                        : 'bg-[#F3F0FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border border-[#C8BFEB] dark:border-[#2C2C38]'
                    }`}
                  >
                    {sub.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Topic Dropdown */}
            <div>
              <label className="text-xs font-semibold text-[#48436E] dark:text-[#B8B8C6] block mb-1.5">
                Active Topic:
              </label>
              {isLoadingTopics ? (
                <Skeleton className="h-11 w-full rounded-xl" />
              ) : topicError ? (
                <EmptyState
                  variant="error"
                  title="Could not load topics"
                  description={topicError}
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={() => loadTopics(selectedSubjectId)}
                    >
                      Retry
                    </Button>
                  }
                />
              ) : allTopics.length === 0 ? (
                <EmptyState
                  title="No topics available"
                  description="Pick another subject above to align this focus sprint."
                />
              ) : (
                <select
                  value={selectedTopicId}
                  onChange={(e) => setSelectedTopicId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F3F0FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-xs font-medium text-[#191536] dark:text-[#FFFFFF]"
                >
                  {allTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Quick Launch Buttons into Learn or Practice */}
            <div className="pt-2 flex items-center gap-2">
              <Button
                variant="outline"
                size="md"
                className="flex-1 text-xs"
                leftIcon={<BookOpen className="w-3.5 h-3.5" />}
                onClick={() => onNavigateToTab && onNavigateToTab('learn', { subjectId: selectedSubjectId })}
              >
                Study Concept
              </Button>
              <Button
                variant="primary"
                size="md"
                className="flex-1 text-xs"
                leftIcon={<Target className="w-3.5 h-3.5" />}
                onClick={() => onNavigateToTab && onNavigateToTab('practice')}
              >
                Solve 5 Questions
              </Button>
            </div>
          </Card>

          {/* Ambient Soundscapes Synthesizer Card */}
          <Card variant="default" padding="md" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#6C5CE7] dark:text-[#A99DF5]" />
                <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                  Ambient Audio Synthesizer
                </h3>
              </div>
              <span className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] font-mono">Web Audio API</span>
            </div>

            {/* Sound Selection Grid */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'none', label: 'Mute / Off', icon: VolumeX },
                { id: 'binaural_40hz', label: 'Binaural 40Hz Gamma', icon: Volume2 },
                { id: 'brown_noise', label: 'Deep Brown Noise', icon: Volume2 },
                { id: 'rain', label: 'Gentle Rain / Pink', icon: Volume2 },
                { id: 'cosmic_drone', label: 'Cosmic Drone Chord', icon: Volume2 },
              ].map((sound) => (
                <button
                  key={sound.id}
                  onClick={() => handleSelectSound(sound.id as AmbientSound)}
                  className={`min-h-[44px] p-2.5 rounded-xl text-left border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                    ambientSound === sound.id
                      ? 'bg-[#ECE8FF] dark:bg-[#26204A] border-[#6C5CE7] text-[#6C5CE7] dark:text-[#A99DF5]'
                      : 'bg-[#F3F0FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]'
                  }`}
                >
                  <sound.icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{sound.label}</span>
                </button>
              ))}
            </div>

            {/* Volume Slider */}
            {ambientSound !== 'none' && (
              <div className="pt-2 flex items-center gap-3">
                <Volume2 className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="range"
                  min="0.05"
                  max="1.0"
                  step="0.05"
                  value={ambientVolume}
                  onChange={(e) => setAmbientVolume(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <span className="text-[11px] font-mono text-slate-400 w-8 text-right">
                  {Math.round(ambientVolume * 100)}%
                </span>
              </div>
            )}
          </Card>

          {/* Daily Productivity & Focus Stats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
              <div className="flex items-center justify-center text-amber-500 mb-1">
                <Flame className="w-4 h-4 fill-amber-500" />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white">
                {completedSessionsToday}
              </div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider mt-0.5">
                Sessions
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
              <div className="flex items-center justify-center text-indigo-500 mb-1">
                <Clock className="w-4 h-4" />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white">
                {totalMinutesFocusedToday}m
              </div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider mt-0.5">
                Focus Time
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
              <div className="flex items-center justify-center text-emerald-500 mb-1">
                <Award className="w-4 h-4" />
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white">
                +{completedSessionsToday * 25}
              </div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider mt-0.5">
                XP Earned
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
