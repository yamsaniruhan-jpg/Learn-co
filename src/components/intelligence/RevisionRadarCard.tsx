import React, { useMemo } from 'react';
import { AlertTriangle, Clock, Play, Radar, Sparkles } from 'lucide-react';
import type { ConceptMasteryEstimate } from '../../types/analytics';
import type { SubjectId } from '../../types/curriculum';

interface RevisionRadarCardProps {
  masteryList: ConceptMasteryEstimate[];
  onReviseTopic: (context: { subjectId: SubjectId; topicId?: string; conceptId?: string; title?: string }) => void;
  onOpenAiRevision?: () => void;
}

export const RevisionRadarCard: React.FC<RevisionRadarCardProps> = ({
  masteryList,
  onReviseTopic,
  onOpenAiRevision,
}) => {
  const radarItems = useMemo(() => {
    return masteryList
      .filter(
        (m) =>
          m.revisionStatus === 'CRITICAL_DECAY' ||
          m.revisionStatus === 'OVERDUE' ||
          m.revisionStatus === 'NEEDS_REVISION' ||
          m.isWeakArea ||
          m.retentionStrength < 70
      )
      .sort((a, b) => a.retentionStrength - b.retentionStrength || a.masteryScore - b.masteryScore)
      .slice(0, 6);
  }, [masteryList]);

  const bucketCounts = useMemo(() => {
    let critical = 0;
    let overdue = 0;
    let watchlist = 0;
    for (const item of radarItems) {
      if (item.revisionStatus === 'CRITICAL_DECAY' || item.retentionStrength < 45) critical++;
      else if (item.revisionStatus === 'OVERDUE' || item.isWeakArea) overdue++;
      else watchlist++;
    }
    return { critical, overdue, watchlist };
  }, [radarItems]);

  return (
    <div className="rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border)] p-5 space-y-4 elev-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-accent)]">
            <Radar className="w-4 h-4" />
            <span>Revision Radar · Forgetting Curve Detector</span>
          </div>
          <h3 className="text-lg font-black text-[var(--color-text-primary)] font-display">
            Topics Due for Active Recall
          </h3>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
          <span className="text-rose-600 dark:text-rose-400">{bucketCounts.critical} Critical</span>
          <span className="text-[var(--color-text-muted)]">·</span>
          <span className="text-amber-600 dark:text-amber-400">{bucketCounts.overdue} Overdue</span>
          <span className="text-[var(--color-text-muted)]">·</span>
          <span className="text-[var(--color-text-secondary)]">{bucketCounts.watchlist} Watchlist</span>
        </div>
      </div>

      {radarItems.length === 0 ? (
        <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--color-text-secondary)]">
          <span>
            No forgetting decay anomalies detected yet. Complete practice drills across subjects to calibrate your personal retention radar.
          </span>
          {onOpenAiRevision && (
            <button
              type="button"
              onClick={onOpenAiRevision}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[var(--color-accent)] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Revision Assistant</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {radarItems.map((item) => {
            const isCritical = item.revisionStatus === 'CRITICAL_DECAY' || item.retentionStrength < 45;
            return (
              <div
                key={item.conceptId}
                className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-caption font-bold">
                    {isCritical ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    )}
                    <span className={isCritical ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}>
                      {isCritical ? 'Critical Decay' : 'Due for Review'}
                    </span>
                    <span className="text-[var(--color-text-muted)] uppercase">· {item.subjectId}</span>
                  </div>
                  <div className="text-sm font-bold text-[var(--color-text-primary)] truncate">
                    {item.conceptTitle}
                  </div>
                  <div className="text-caption text-[var(--color-text-secondary)] tabular-nums">
                    Retention: {Math.round(item.retentionStrength)}% · Mastery: {item.masteryScore}%
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onReviseTopic({
                      subjectId: item.subjectId,
                      topicId: item.topicId,
                      conceptId: item.conceptId,
                      title: `Revision Drill: ${item.conceptTitle}`,
                    })
                  }
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Revise Now</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
