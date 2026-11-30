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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090B] dark:bg-[#09090B]">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative w-full max-w-lg bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#232329] rounded-3xl shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] p-6 text-[#191536] dark:text-[#F4F4F6] overflow-hidden max-h-[85vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#C8BFEB] dark:border-[#232329] shrink-0">
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
              <div>
                <h3 className="font-semibold text-[#191536] dark:text-[#F4F4F6] text-base">Plan Version History</h3>
                <p className="text-xs text-[#48436E] dark:text-[#9E9EA9]">View timeline &amp; restore previous schedule snapshots</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#48436E] dark:text-[#9E9EA9] hover:text-[#191536] dark:hover:text-white hover:bg-[#F3F0FF] dark:hover:bg-[#16161C] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Versions List */}
          <div className="flex-1 overflow-y-auto pr-1 py-4 space-y-3">
            {isLoading ? (
              <div className="py-8 text-center text-xs text-[#48436E] dark:text-[#9E9EA9]">Loading version snapshots...</div>
            ) : versions.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#48436E] dark:text-[#9E9EA9]">No previous versions found for this plan.</div>
            ) : (
              versions.map((ver, idx) => (
                <div
                  key={ver.id}
                  className={`p-3.5 rounded-xl border transition-all ${
                    idx === 0
                      ? 'bg-[#F3F0FF] dark:bg-[#16161C] border-[#6C5CE7] dark:border-[#8DB300]'
                      : 'bg-[#FFFFFF] dark:bg-[#111114] border-[#C8BFEB] dark:border-[#232329]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-[#FFFFFF] dark:bg-[#111114] border border-[#C8BFEB] dark:border-[#232329] text-[#191536] dark:text-[#F4F4F6] font-mono">
                          v{ver.version}
                        </span>
                        <h4 className="text-xs font-semibold text-[#191536] dark:text-[#F4F4F6]">{ver.title}</h4>
                        {idx === 0 && (
                          <span className="text-[10px] font-bold text-[#008C80] dark:text-[#CCFF00]">
                            · Current
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#48436E] dark:text-[#9E9EA9]">{ver.changeSummary}</p>
                      <div className="flex items-center gap-3 mt-2 text-[11px] text-[#48436E] dark:text-[#9E9EA9]">
                        <span className="flex items-center gap-1">
                          {ver.createdBy === 'AI' ? (
                            <Sparkles className="w-3 h-3 text-[#6C5CE7] dark:text-[#CCFF00]" />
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
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] transition-colors shrink-0 disabled:opacity-50 cursor-pointer"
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
          <div className="pt-3 border-t border-[#C8BFEB] dark:border-[#232329] flex justify-end shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-medium text-[#191536] dark:text-[#F4F4F6] rounded-lg bg-[#F3F0FF] dark:bg-[#16161C] border border-[#C8BFEB] dark:border-[#232329] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
