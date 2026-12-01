import React, { useState } from 'react';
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
      description: `Grants access to your full AI chat transcripts. Learn.co keeps Copilot conversations strictly private by default.`,
      category: 'Strictly private by default',
      isSensitive: true,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16132A] dark:bg-[#050507] animate-in fade-in duration-200">
      <div
        id="modal-privacy-settings"
        className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] overflow-hidden animate-in zoom-in-95"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-start justify-between gap-4 bg-[#F7F5FF] dark:bg-[#18181F]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold font-display text-[#191536] dark:text-[#FFFFFF]">
                Mentorship Privacy Controls
              </h3>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                Manage data sharing permissions for your relationship with {mentorName}
              </p>
            </div>
          </div>

          <button
            id="btn-close-privacy-modal"
            onClick={onClose}
            aria-label="Close privacy controls"
            className="p-2 rounded-xl text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF] border-2 border-transparent hover:border-[#C8BFEB] dark:hover:border-[#2C2C38] hover:bg-[#FFFFFF] dark:hover:bg-[#111114] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Toggles */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs text-[#48436E] dark:text-[#B8B8C6] flex items-start gap-2.5">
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
                  className={`p-3.5 rounded-xl border-2 transition-colors flex items-start justify-between gap-3 ${
                    enabled
                      ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54]'
                      : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                        {opt.title}
                      </span>
                      {opt.isSensitive ? (
                        <span className="text-[10px] bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300 font-bold px-2 py-0.5 rounded-lg">
                          Strictly Private
                        </span>
                      ) : (
                        <span className="text-[10px] bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-emerald-800 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-lg">
                          Learning Insight
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                      {opt.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    id={`toggle-${opt.key}`}
                    onClick={() => handleToggle(opt.key)}
                    aria-label={`Toggle ${opt.title}`}
                    className={`shrink-0 relative inline-flex h-6 w-11 items-center rounded-full border-2 transition-colors focus:outline-none cursor-pointer ${
                      enabled
                        ? 'bg-emerald-600 border-emerald-700'
                        : 'bg-[#C8BFEB] dark:bg-[#2C2C38] border-[#A99DF5] dark:border-[#3E3E4E]'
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
        <div className="p-4 sm:p-6 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] flex items-center justify-between">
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
