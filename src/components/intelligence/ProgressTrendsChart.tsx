import React, { useState } from 'react';
import {
  TrendingUp,
  BarChart3,
  Calendar,
  Zap,
  Target,
  Clock,
  Sparkles,
} from 'lucide-react';
import { ProgressTrendPoint } from '../../types/analytics';
import { Card } from '../ui/Card';

interface ProgressTrendsChartProps {
  daily: ProgressTrendPoint[];
  weekly: ProgressTrendPoint[];
  monthly: ProgressTrendPoint[];
}

export const ProgressTrendsChart: React.FC<ProgressTrendsChartProps> = ({
  daily,
  weekly,
  monthly,
}) => {
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const data = granularity === 'daily' ? daily : granularity === 'weekly' ? weekly : monthly;
  const maxSolved = Math.max(...data.map((d) => d.questionsSolved || 0), 10);

  return (
    <div className="space-y-6">
      {/* Top Header & Range Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface p-4 rounded-2xl border border-line">
        <div>
          <span className="text-caption font-bold text-ink-muted uppercase tracking-wider block">
            Time-Series Analytics
          </span>
          <h3 className="text-base font-bold text-ink flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-text" />
            Accuracy & Retention Velocity Trajectory
          </h3>
        </div>

        <div className="flex p-1 bg-subtle rounded-xl border border-line">
          {(['daily', 'weekly', 'monthly'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setGranularity(mode)}
              className={`px-3 py-1 text-xs font-semibold rounded-lg capitalize transition-colors whitespace-nowrap shrink-0 ${
                granularity === mode
                  ? 'bg-action text-white shadow-xs'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Main Histogram / Trajectory Bars */}
      <Card variant="default" padding="lg" className="space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink-muted uppercase tracking-wider">
            Accuracy (%) & Solved Volume ({granularity})
          </span>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-ink-soft">
              <span className="w-2.5 h-2.5 rounded-full bg-brand" />
              Accuracy %
            </span>
            <span className="flex items-center gap-1.5 text-ink-soft">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              Mastery Velocity
            </span>
          </div>
        </div>

        {/* Visual Chart Bars */}
        <div className="h-48 flex items-end gap-2 sm:gap-4 pt-4 border-b border-line pb-2 overflow-x-auto">
          {data.map((point, index) => {
            const heightPercent = Math.max(((point.questionsSolved || 0) / maxSolved) * 100, 15);
            const accuracy = point.accuracy !== null ? point.accuracy : 0;

            return (
              <div
                key={index}
                className="flex-1 min-w-[40px] flex flex-col items-center gap-2 group relative cursor-pointer"
              >
                {/* Tooltip on hover */}
                <div className="absolute -top-14 opacity-0 group-hover:opacity-100 transition-opacity bg-surface text-ink text-caption rounded-lg p-2 pointer-events-none whitespace-nowrap z-20 elev-3 border border-line tabular-nums">
                  <div className="font-bold">{point.label || point.date}</div>
                  <div>Accuracy: {point.accuracy !== null ? `${point.accuracy}%` : 'N/A'}</div>
                  <div>Solved: {point.questionsSolved} questions</div>
                  <div>Avg Mastery: {point.avgMasteryScore}%</div>
                </div>

                {/* Accuracy percentage indicator badge above bar */}
                <span className="text-caption font-bold text-ink-muted tabular-nums">
                  {point.accuracy !== null ? `${point.accuracy}%` : '-'}
                </span>

                {/* Dual bar representing volume and accuracy fill */}
                <div className="w-full max-w-[36px] bg-subtle rounded-t-lg relative flex flex-col justify-end overflow-hidden" style={{ height: `${heightPercent}%` }}>
                  <div
                    className={`w-full transition-all duration-500 ${
                      accuracy >= 80
                        ? 'bg-emerald-500'
                        : accuracy >= 60
                        ? 'bg-brand'
                        : 'bg-amber-500'
                    }`}
                    style={{ height: `${accuracy}%` }}
                  />
                </div>

                {/* X-axis date label */}
                <span className="text-caption text-ink-muted font-mono transform -rotate-45 sm:rotate-0 origin-top-left sm:origin-center mt-1 tabular-nums">
                  {point.label || (point.date.length > 5 ? point.date.slice(5) : point.date)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Cognitive Retention / Ebbinghaus Insights Box */}
        <div className="p-4 rounded-xl bg-tint border border-tint-strong flex items-start gap-3">
          <Clock className="w-5 h-5 text-brand-text shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-ink-soft">
            <h4 className="font-bold text-ink">
              Ebbinghaus Spaced Repetition Stability Model
            </h4>
            <p className="leading-relaxed">
              Retention decay follows <span className="font-mono font-semibold text-ink">R(t) = e^(-t / S)</span> where stability <span className="font-mono font-semibold text-ink">S</span> expands exponentially upon consecutive successful retrievals without hints. Solve spaced review tasks every 3–5 days to prevent retention drop below 60%.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};
