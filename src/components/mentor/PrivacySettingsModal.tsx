import React, { useState, useId } from 'react';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import {
  X,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  BookOpen,
  MessageSquare,
} from 'lucide-react';
import { MentorshipPrivacySettings } from '../../types/mentorship';
import { Button } from '../ui/Button';

interface PrivacySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  mentorName: string;
  currentSettings: MentorshipPrivacySettings;
  onSave: (newSettings: Partial<MentorshipPrivacySettings>) => Promise<void>;
}

export const PrivacySettingsModal: React.FC<PrivacySettingsModalProps> = ({
  isOpen,
  onClose,
  mentorName,
  currentSettings,
  onSave,
}) => {
  const [settings, setSettings] = useState<MentorshipPrivacySettings>(currentSettings);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const titleId = useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const handleToggle = (key: keyof MentorshipPrivacySettings) => {
    setSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave(settings);
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1200);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const privacyOptions = [
    {
      key: 'shareMasteryProgress' as const,
      title: 'Concept Masteries & Retention Scores',
      description: `Allows ${mentorName} to see your Ebbinghaus retention percentages and strong vs weak concept breakdown in the curriculum.`,
      category: 'Recommended for effective pedagogical guidance',
      isSensitive: false,
    },
    {
      key: 'sharePracticeActivity' as const,
      title: 'Practice Activity & Daily Accuracy',
      description: `Shares your question attempt volume, practice streak, and diagnostic accuracy trends across topics.`,
      category: 'Recommended for study schedule planning',
      isSensitive: false,
    },
    {
      key: 'shareMistakesAndMisconceptions' as const,
      title: 'Diagnostic Mistake Records & Invariant Gaps',
      description: `Allows ${mentorName} to review specific missed questions and identified misconceptions (e.g. SN2 inversion traps) to prepare 1-on-1 sessions.`,
      category: 'High-yield for targeted 1-on-1 coaching',
      isSensitive: false,
    },
    {
      key: 'shareActiveGoals' as const,
      title: 'Active Study Goals & Milestones',
      description: `Allows ${mentorName} to view and track progress on shared exam targets and target completion dates.`,
      category: 'Collaboration alignment',
      isSensitive: false,
    },
    {
      key: 'shareCreatorStudioNotebooks' as const,
      title: 'Private Creator Studio Notes & Sources',
      description: `Grants ${mentorName} read access to your draft summaries and personal notes created in Creator Studio. Default is OFF.`,
      category: 'Private content',
      isSensitive: true,
    },
    {
      key: 'shareCopilotSessions' as const,
      title: 'Private Omni Copilot Chat Logs',
      description: `Grants access to your full AI chat transcripts. LearnCo keeps Copilot conversations strictly private by default.`,
      category: 'Strictly private by default',
      isSensitive: true,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim animate-in fade-in duration-200"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        id="modal-privacy-settings"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-surface border border-line rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col elev-3 overflow-hidden animate-in zoom-in-95"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-line flex items-start justify-between gap-4 bg-subtle">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 id={titleId} className="text-lg font-bold font-display text-ink">
                Mentorship Privacy Controls
              </h3>
              <p className="text-xs text-ink-soft">
                Manage data sharing permissions for your relationship with {mentorName}
              </p>
            </div>
          </div>

          <button
            id="btn-close-privacy-modal"
            onClick={onClose}
            aria-label="Close privacy controls"
            className="p-2 rounded-xl text-ink-muted hover:text-ink border border-transparent hover:border-line hover:bg-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Toggles */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-subtle border border-line text-xs text-ink-soft flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              You maintain full sovereignty over your learning data. Changing permissions takes effect immediately and restricts what {mentorName} can access during sessions.
            </span>
          </div>

          <div className="space-y-3">
            {privacyOptions.map((opt) => {
              const enabled = settings[opt.key];
              return (
                <div
                  key={opt.key}
                  id={`privacy-row-${opt.key}`}
                  className={`p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                    enabled
                      ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54]'
                      : 'bg-subtle border-line'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-ink">
                        {opt.title}
                      </span>
                      {opt.isSensitive ? (
                        <span className="text-caption bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300 font-bold px-2 py-0.5 rounded-lg">
                          Strictly Private
                        </span>
                      ) : (
                        <span className="text-caption bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-emerald-800 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-lg">
                          Learning Insight
                        </span>
                      )}
                    </div>
                    <p className="text-caption text-ink-soft leading-relaxed">
                      {opt.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    id={`toggle-${opt.key}`}
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => handleToggle(opt.key)}
                    aria-label={`Toggle ${opt.title}`}
                    className={`shrink-0 relative inline-flex h-6 w-11 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer ${
                      enabled
                        ? 'bg-emerald-600 border-emerald-700'
                        : 'bg-[#E4E2F2] dark:bg-[#2A2A36] border-tint-strong dark:border-[#3E3E4E]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-6 border-t border-line bg-subtle flex items-center justify-between">
          <Button
            id="btn-cancel-privacy"
            variant="outline"
            size="sm"
            onClick={onClose}
          >
            Cancel
          </Button>

          <Button
            id="btn-save-privacy"
            variant="primary"
            size="sm"
            disabled={isSaving}
            className="flex items-center gap-1.5"
            onClick={handleSave}
          >
            {savedSuccess ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Saved!</span>
              </>
            ) : isSaving ? (
              <span>Saving Changes...</span>
            ) : (
              <span>Save Privacy Settings</span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};
