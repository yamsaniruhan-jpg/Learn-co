import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  History,
  RotateCcw,
  X,
  Clock,
  Sparkles,
  User,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { StudyPlanVersion } from '../../types/planner';
import { PlannerClient } from '../../services/plannerClient';
import { AuthClient } from '../../services/authClient';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface VersionHistoryModalProps {
  planId: string;
  isOpen: boolean;
  onClose: () => void;
  onRollback: (versionId: string) => Promise<void>;
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  planId,
  isOpen,
  onClose,
  onRollback,
}) => {
  const dialogRef = useDialogA11y(isOpen, onClose);
  const titleId = React.useId();
  const [versions, setVersions] = useState<StudyPlanVersion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && planId) {
      loadVersions();
    }
  }, [isOpen, planId]);

  const loadVersions = async () => {
    setIsLoading(true);
    if (!AuthClient.hasSession() || planId.startsWith('guest-')) {
      setVersions([
        {
          id: 'guest-ver-1',
          planId,
          userId: 'guest_scholar_id',
          version: 1,
          title: 'Guest Preview Snapshot',
          changeSummary: 'Initial ephemeral study schedule generated in Guest Mode (not saved).',
          snapshot: { plan: {} as any, tasks: [] },
          createdAt: new Date().toISOString(),
          createdBy: 'AI',
        },
      ]);
      setIsLoading(false);
      return;
    }
    try {
      const data = await PlannerClient.getVersions(planId);
      setVersions(data as any || []);
    } catch (err) {
      console.error('Failed to load version history:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRollback = async (versionId: string) => {
    setRollingBackId(versionId);
    try {
      await onRollback(versionId);
      onClose();
    } finally {
      setRollingBackId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative w-full max-w-lg bg-surface border border-line rounded-2xl elev-3 p-6 text-ink overflow-hidden max-h-[85vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-line shrink-0">
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-brand-text" />
              <div>
                <h3 id={titleId} className="font-semibold text-ink text-base">Plan Version History</h3>
                <p className="text-xs text-ink-soft dark:text-ink-muted">View timeline &amp; restore previous schedule snapshots</p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close version history modal"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-transparent hover:border-line text-ink-soft dark:text-ink-muted hover:text-ink dark:hover:text-white hover:bg-subtle transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Versions List */}
          <div className="flex-1 overflow-y-auto pr-1 py-4 space-y-3">
            {isLoading ? (
              <div className="py-8 text-center text-xs text-ink-soft dark:text-ink-muted">Loading version snapshots...</div>
            ) : versions.length === 0 ? (
              <div className="py-8 text-center text-xs text-ink-soft dark:text-ink-muted">No previous versions found for this plan.</div>
            ) : (
              versions.map((ver, idx) => (
                <div
                  key={ver.id}
                  className={`p-3.5 rounded-xl border transition-all ${
                    idx === 0
                      ? 'bg-subtle border-brand dark:border-tint-strong'
                      : 'bg-surface border-line'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 text-caption font-bold rounded bg-surface border border-line text-ink font-mono">
                          v{ver.version}
                        </span>
                        <h4 className="text-xs font-semibold text-ink">{ver.title}</h4>
                        {idx === 0 && (
                          <span className="text-caption font-bold text-[#008C80] dark:text-brand-text">
                            · Current
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-soft dark:text-ink-muted">{ver.changeSummary}</p>
                      <div className="flex items-center gap-3 mt-2 text-caption text-ink-soft dark:text-ink-muted">
                        <span className="flex items-center gap-1">
                          {ver.createdBy === 'AI' ? (
                            <Sparkles className="w-3 h-3 text-brand-text" />
                          ) : (
                            <User className="w-3 h-3" />
                          )}
                          {ver.createdBy === 'AI' ? 'AI Optimized' : 'Manual'}
                        </span>
                        <span>{new Date(ver.createdAt).toLocaleDateString()}</span>
                        {ver.snapshot?.tasks?.length ? <span>{ver.snapshot.tasks.length} tasks</span> : null}
                      </div>
                    </div>

                    {idx > 0 && (
                      <button
                        onClick={() => handleRollback(ver.id)}
                        disabled={rollingBackId === ver.id}
                        className="min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-xl border border-action text-xs font-bold bg-action hover:bg-action-hover dark:hover:bg-action-hover text-white transition-colors shrink-0 disabled:bg-tint dark:disabled:bg-subtle disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-line flex justify-end shrink-0">
            <button
              onClick={onClose}
              className="min-h-[44px] px-4 py-1.5 text-xs font-bold text-ink rounded-xl bg-subtle border border-line transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
