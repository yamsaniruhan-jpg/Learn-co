import React from 'react';
import {
  ShieldCheck,
  Target,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Zap,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { ExamReadinessEstimate } from '../../types/analytics';
import { ExamTrackId } from '../../types/curriculum';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Progress } from '../ui/Progress';

interface ExamReadinessCardProps {
  readiness: ExamReadinessEstimate;
  selectedTrack?: ExamTrackId;
  onSelectTrack?: (track: ExamTrackId) => void;
  onNavigateTab?: (tab: string, context?: any) => void;
}

export const ExamReadinessCard: React.FC<ExamReadinessCardProps> = ({
  readiness,
  selectedTrack,
  onSelectTrack,
  onNavigateTab,
}) => {
  const getBandBadge = (band: ExamReadinessEstimate['readinessBand']) => {
    switch (band) {
      case 'BENCHMARK_READY':
      case 'HIGH_CONFIDENCE':
        return (
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#DDF7ED] text-emerald-800 dark:bg-[#0D2E23] dark:text-emerald-300 border border-[#34B88A] dark:border-[#1E6F54] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            BENCHMARK READY
          </span>
        );
      case 'COMPETITIVE':
        return (
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-tint text-brand-text dark:bg-hover border border-line flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            COMPETITIVE STANDING
          </span>
        );
      case 'DEVELOPING':
        return (
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FFF0C7] text-amber-800 dark:bg-[#2F2107] dark:text-amber-300 border border-[#E6B84D] dark:border-[#996B15] flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            DEVELOPING
          </span>
        );
      case 'FOUNDATIONAL':
      default:
        return (
          <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-subtle text-ink-soft dark:text-ink-soft border border-line flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" />
            FOUNDATIONAL
          </span>
        );
    }
  };

  const tracks: { id: ExamTrackId; name: string }[] = [
    { id: 'jee_advanced', name: 'JEE Advanced' },
    { id: 'jee_main', name: 'JEE Main' },
    { id: 'ai_ml_foundations', name: 'AI & ML Foundations' },
    { id: 'ap_stem', name: 'AP STEM & Calculus' },
    { id: 'stem_olympiad', name: 'STEM Olympiad' },
  ];

  return (
    <Card variant="default" padding="lg" className="space-y-6">
      {/* Track Selector Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <span className="text-caption font-bold text-ink-muted uppercase tracking-wider block">
            Target Benchmark Simulation
          </span>
          <h3 className="text-lg font-bold text-ink dark:text-white font-display flex items-center gap-2">
            <Target className="w-5 h-5 text-brand-text" />
            {readiness.examName.replace(/\s+Readiness$/i, '')} Readiness Index
          </h3>
        </div>

        {onSelectTrack && (
          <div className="flex items-center gap-1 overflow-x-auto p-1 bg-subtle rounded-xl border border-line">
            {tracks.map((t) => (
              <button
                key={t.id}
                onClick={() => onSelectTrack(t.id)}
                className={`px-3 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                  (selectedTrack || readiness.examTrack) === t.id
                    ? 'bg-action text-white dark:text-white'
                    : 'text-ink-soft hover:text-ink dark:hover:text-white'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Readiness Gauge & Sub-Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Composite Readiness Gauge */}
        <div className="md:col-span-4 flex flex-col items-center justify-center p-5 rounded-2xl bg-tint dark:bg-subtle border border-tint-strong dark:border-line text-center space-y-2.5">
          <div className="relative w-32 h-32 flex items-center justify-center">
            {/* SVG Circular Ring */}
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-[#E4E2F2] dark:text-[#2A2A36]"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className={`${
                  readiness.estimatedReadinessScore >= 75
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : readiness.estimatedReadinessScore >= 50
                    ? 'text-brand-text'
                    : 'text-amber-500'
                } transition-all duration-1000 ease-out`}
                strokeDasharray={`${readiness.estimatedReadinessScore}, 100`}
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-3xl font-black text-ink dark:text-white font-display tabular-nums">
                {readiness.estimatedReadinessScore}%
              </span>
              <span className="text-caption text-ink-muted font-bold uppercase">Readiness</span>
            </div>
          </div>
          <div>{getBandBadge(readiness.readinessBand)}</div>
        </div>

        {/* 4 Multi-Factor Sub-scores */}
        <div className="md:col-span-8 space-y-3.5">
          {/* Syllabus Coverage */}
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span className="text-ink-soft flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-brand" />
                Syllabus Coverage (Weight: 30%)
              </span>
              <span className="font-bold text-ink tabular-nums">
                {readiness.syllabusCoveragePercent}%
              </span>
            </div>
            <Progress value={readiness.syllabusCoveragePercent} color="indigo" size="sm" />
          </div>

          {/* Concept Mastery */}
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span className="text-ink-soft flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Empirical Concept Mastery (Weight: 30%)
              </span>
              <span className="font-bold text-ink tabular-nums">
                {readiness.conceptMasteryPercent}%
              </span>
            </div>
            <Progress value={readiness.conceptMasteryPercent} color="emerald" size="sm" />
          </div>

          {/* Historical Accuracy */}
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span className="text-ink-soft flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-amber-500" />
                Calibrated Accuracy (Weight: 20%)
              </span>
              <span className="font-bold text-ink tabular-nums">
                {readiness.accuracyScore !== null ? `${readiness.accuracyScore}%` : 'No attempts'}
              </span>
            </div>
            <Progress value={readiness.accuracyScore || 0} color="amber" size="sm" />
          </div>

          {/* Practice Volume */}
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span className="text-ink-soft flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-blue-500" />
                Practice Volume Calibration (Weight: 10%)
              </span>
              <span className="font-bold text-ink tabular-nums">
                {readiness.practiceVolumeScore}%
              </span>
            </div>
            <Progress value={readiness.practiceVolumeScore} color="blue" size="sm" />
          </div>

          {/* Revision consistency */}
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span className="text-ink-soft flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-brand-text" />
                Revision Consistency (Weight: 10%)
              </span>
              <span className="font-bold text-ink tabular-nums">
                {readiness.revisionConsistencyScore}%
              </span>
            </div>
            <Progress value={readiness.revisionConsistencyScore} color="indigo" size="sm" />
          </div>
        </div>
      </div>

      {/* Strengths & Critical Gaps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
        {/* Strengths */}
        <div className="p-3.5 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            Key High-Yield Strengths
          </div>
          {readiness.keyStrengthAreas.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {readiness.keyStrengthAreas.map((s, i) => (
                <span
                  key={i}
                  className="text-xs px-2 py-0.5 rounded-lg bg-surface text-emerald-800 dark:text-emerald-200 border border-[#34B88A] dark:border-[#1E6F54] font-semibold"
                >
                  {s}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-800 dark:text-emerald-300">
              Continue solving multi-step questions to establish verified strength clusters.
            </p>
          )}
        </div>

        {/* Gaps */}
        <div className="p-3.5 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
            Critical Gap Areas Needing Focus
          </div>
          {readiness.criticalGaps.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {readiness.criticalGaps.map((g, i) => (
                <span
                  key={i}
                  className="text-xs px-2 py-0.5 rounded-lg bg-surface text-rose-800 dark:text-rose-200 border border-[#E86D72] dark:border-[#8F2833] font-semibold"
                >
                  {g}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
              No critical prerequisite deficits found for this track.
            </p>
          )}
        </div>
      </div>

      {/* Narrative & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-line">
        <p className="text-xs text-ink-soft italic max-w-xl">
          "{readiness.summaryNarrative}"
        </p>

        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            if (onNavigateTab) {
              onNavigateTab('practice', {
                targetTrack: readiness.examTrack,
                difficultyMode: 'calibrated_ladder',
              });
            }
          }}
          className="text-xs shrink-0"
        >
          <span>Launch {readiness.examName} Ladder</span>
          <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
        </Button>
      </div>
    </Card>
  );
};
