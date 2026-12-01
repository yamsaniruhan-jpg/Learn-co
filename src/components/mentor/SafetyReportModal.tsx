import React, { useState } from 'react';
import {
  X,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { Button } from '../ui/Button';

interface SafetyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportedUserName: string;
  reportedUserId: string;
  mentorshipId?: string;
  onSubmitReport: (data: {
    reportedUserId: string;
    mentorshipId?: string;
    reason: string;
    details: string;
  }) => Promise<void>;
}

export const SafetyReportModal: React.FC<SafetyReportModalProps> = ({
  isOpen,
  onClose,
  reportedUserName,
  reportedUserId,
  mentorshipId,
  onSubmitReport,
}) => {
  const [reason, setReason] = useState<string>('inappropriate_conduct');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) {
      setError('Please provide specific details regarding this report.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmitReport({
        reportedUserId,
        mentorshipId,
        reason,
        details,
      });
      setSubmitted(true);
      setTimeout(() => {
        setSubmitted(false);
        onClose();
      }, 1800);
    } catch (err: any) {
      setError(err.message || 'Failed to submit report');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16132A] dark:bg-[#050507] animate-in fade-in duration-200">
      <div
        id="modal-safety-report"
        className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl w-full max-w-lg flex flex-col shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] overflow-hidden animate-in zoom-in-95"
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b-2 border-[#E86D72] dark:border-[#8F2833] flex items-start justify-between gap-4 bg-[#FFE0E2] dark:bg-[#361116]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-700 dark:text-rose-300">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold font-display text-[#191536] dark:text-[#FFFFFF]">
                Safety &amp; Conduct Report
              </h3>
              <p className="text-xs text-rose-900 dark:text-rose-200">
                Confidential report regarding {reportedUserName}
              </p>
            </div>
          </div>

          <button
            id="btn-close-report-modal"
            onClick={onClose}
            aria-label="Close safety report modal"
            className="p-2 rounded-xl text-rose-800 dark:text-rose-200 hover:bg-[#FFFFFF] dark:hover:bg-[#111114] border-2 border-transparent hover:border-[#E86D72] dark:hover:border-[#8F2833] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4">
          {submitted ? (
            <div className="p-6 text-center space-y-3 bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] rounded-xl">
              <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white border-2 border-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold font-display text-[#191536] dark:text-[#FFFFFF]">
                Report Submitted Confidentially
              </h4>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                Our safety and moderation team will review the logs immediately.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] text-rose-800 dark:text-rose-300 text-xs font-bold border-2 border-[#E86D72] dark:border-[#8F2833]">
                  {error}
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-[#191536] dark:text-[#E2E0F0] block mb-1">
                  Reason for Report
                </label>
                <select
                  id="select-report-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                >
                  <option value="inappropriate_conduct">Inappropriate Conduct or Language</option>
                  <option value="harassment">Harassment or Intimidation</option>
                  <option value="unsolicited_off_platform">Unsolicited Off-Platform Requests or Solicitations</option>
                  <option value="spam_abuse">Spam or Non-Academic Misuse</option>
                  <option value="other">Other Safety Concern</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#191536] dark:text-[#E2E0F0] block mb-1">
                  Incident Description &amp; Context
                </label>
                <textarea
                  id="textarea-report-details"
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe what occurred, including relevant session or message timestamps..."
                  className="w-full text-xs px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                />
              </div>

              <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[11px] text-[#48436E] dark:text-[#B8B8C6] flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-[#5F5A88] dark:text-[#9494A3] shrink-0 mt-0.5" />
                <span>
                  All reports are encrypted and strictly reviewed by Learn.co trust &amp; safety administrators. The reported user will not be informed of your identity.
                </span>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-6 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] flex items-center justify-between">
          <Button
            id="btn-cancel-report"
            variant="outline"
            size="sm"
            onClick={onClose}
          >
            Cancel
          </Button>

          {!submitted && (
            <Button
              id="btn-submit-safety-report"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              className="bg-rose-600 hover:bg-rose-700 border-rose-800 text-white shadow-[0_3px_0_#9F1239] dark:bg-rose-600 dark:hover:bg-rose-500 dark:text-white dark:border-rose-800 dark:shadow-[0_3px_0_#881337]"
              onClick={handleSubmit}
            >
              {isSubmitting ? 'Submitting...' : 'Submit Confidential Report'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
