import React, { useState, useEffect } from 'react';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  BookOpen,
  Sparkles,
  CheckCircle2,
  Share2,
  FileText,
  MessageSquare,
  Star,
  ShieldCheck,
  Calendar,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { MentorshipSession, MentorshipRelationship } from '../../types/mentorship';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface SessionRoomModalProps {
  session: MentorshipSession | null;
  relationship: MentorshipRelationship | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateSession: (sessionId: string, updates: Partial<MentorshipSession>) => Promise<void>;
  onSubmitFeedback: (feedback: any) => Promise<void>;
  isMentor?: boolean;
}

export const SessionRoomModal: React.FC<SessionRoomModalProps> = ({
  session,
  relationship,
  isOpen,
  onClose,
  onUpdateSession,
  onSubmitFeedback,
  isMentor = false,
}) => {
  const [sharedNotes, setSharedNotes] = useState('');
  const [privateNotes, setPrivateNotes] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'notes' | 'agenda' | 'diagnostics'>('notes');
  const [secondsRemaining, setSecondsRemaining] = useState(45 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [clarityRating, setClarityRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (session) {
      setSharedNotes(session.sharedNotes || '');
      setPrivateNotes(session.privateMentorNotes || '');
      setSecondsRemaining((session.durationMinutes || 45) * 60);
    }
  }, [session]);

  // Timer interval
  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning && secondsRemaining > 0) {
      interval = setInterval(() => {
        setSecondsRemaining((sec) => Math.max(0, sec - 1));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, secondsRemaining]);

  if (!isOpen || !session || !relationship) return null;

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSaveNotes = async () => {
    setIsSaving(true);
    try {
      await onUpdateSession(session.id, {
        sharedNotes,
        ...(isMentor ? { privateMentorNotes: privateNotes } : {}),
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCompleteSession = async () => {
    await onUpdateSession(session.id, {
      status: 'COMPLETED',
      sharedNotes,
      ...(isMentor ? { privateMentorNotes: privateNotes } : {}),
    });
    setShowFeedbackModal(true);
  };

  const handleSendFeedback = async () => {
    if (!feedbackText.trim()) return;
    await onSubmitFeedback({
      mentorshipId: relationship.id,
      sessionId: session.id,
      receiverId: relationship.mentorId,
      overallRating: rating,
      pedagogicalClarityRating: clarityRating,
      feedbackText,
      isPublicOnProfile: true,
    });
    setShowFeedbackModal(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#16132A] dark:bg-[#050507] animate-in fade-in duration-200">
      <div
        id="modal-session-room"
        className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl w-full max-w-5xl h-[92vh] flex flex-col shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] overflow-hidden animate-in zoom-in-95"
      >
        {/* Top Room Bar */}
        <div className="p-4 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black text-sm border-2 border-emerald-700 shrink-0 tabular-nums">
              1:1
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-black text-sm sm:text-base text-[#191536] dark:text-white font-display">
                  {session.title}
                </h3>
                <span className="text-[11px] bg-emerald-600 text-white font-bold px-2.5 py-0.5 rounded-lg border border-emerald-700">
                  Live Study Room
                </span>
              </div>
              <p className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
                Mentor: <strong className="text-[#191536] dark:text-[#E2E0F0]">{relationship.mentorName}</strong> • Learner: <strong className="text-[#191536] dark:text-[#E2E0F0]">{relationship.learnerName}</strong>
              </p>
            </div>
          </div>

          {/* Session Timer & Room Controls */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] font-mono text-sm font-bold text-[#191536] dark:text-white tabular-nums">
              <Clock className="w-4 h-4 text-emerald-500" />
              <span>{formatTimer(secondsRemaining)}</span>
              <button
                onClick={() => setIsTimerRunning(!isTimerRunning)}
                className="p-1 rounded text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white"
              >
                {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => {
                  setIsTimerRunning(false);
                  setSecondsRemaining((session.durationMinutes || 45) * 60);
                }}
                className="p-1 rounded text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>

            <Button
              id="btn-complete-session"
              variant="primary"
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              onClick={handleCompleteSession}
            >
              End Session & Log
            </Button>

            <button
              id="btn-close-session-room"
              onClick={onClose}
              className="p-2 rounded-xl text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white hover:bg-[#ECE8FF] dark:hover:bg-[#23232D]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Room Workspace */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left Panel: Collaborative Shared Notes & Invariant Derivations */}
          <div className="flex-1 flex flex-col border-b-2 md:border-b-0 md:border-r-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            <div className="p-3 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between bg-[#F7F5FF] dark:bg-[#18181F]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-bold text-[#191536] dark:text-white uppercase tracking-wider">
                  Shared Session Notes & Proofs (Markdown Supported)
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="text-xs font-bold h-7 px-2.5 border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
                disabled={isSaving}
                onClick={handleSaveNotes}
              >
                {isSaving ? 'Saving...' : 'Save Notes'}
              </Button>
            </div>

            <textarea
              id="textarea-session-shared-notes"
              value={sharedNotes}
              onChange={(e) => setSharedNotes(e.target.value)}
              placeholder="Record step-by-step problem derivations, key theorems discussed, counter-examples, and action items..."
              className="flex-1 p-4 font-mono text-xs text-[#191536] dark:text-white bg-[#FFFFFF] dark:bg-[#09090B] focus:outline-none resize-none leading-relaxed"
            />
          </div>

          {/* Right Panel: Structured Agenda, Topics, & Quick References */}
          <div className="w-full md:w-80 flex flex-col bg-[#F7F5FF] dark:bg-[#18181F] overflow-y-auto p-4 space-y-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] block mb-2">
                Session Focus Topics
              </span>
              <div className="flex flex-wrap gap-1.5">
                {session.topicsCovered.map((top, i) => (
                  <span
                    key={i}
                    className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-700 dark:text-emerald-300 border border-[#34B88A] dark:border-[#1E6F54]"
                  >
                    {top}
                  </span>
                ))}
              </div>
            </div>

            {/* Quick Pedagogical Invariants */}
            <div className="p-3.5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-2">
              <span className="text-xs font-bold text-[#191536] dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Session Derivation Checklist</span>
              </span>
              <ul className="text-xs text-[#48436E] dark:text-[#B8B8C6] space-y-1.5 list-disc pl-4">
                <li>Formulate first-principles assumptions</li>
                <li>Test edge case & stationary points</li>
                <li>Construct sign charts / invariant tables</li>
                <li>Assign follow-up active recall task</li>
              </ul>
            </div>

            {/* Private Notes (Educator Only) */}
            {isMentor && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] block">
                  Private Mentor Notes (Not visible to learner)
                </span>
                <textarea
                  rows={4}
                  value={privateNotes}
                  onChange={(e) => setPrivateNotes(e.target.value)}
                  placeholder="Personal pedagogical observations, follow-up pacing notes..."
                  className="w-full p-2.5 text-xs rounded-xl bg-[#FFFFFF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] resize-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Feedback Modal Overlay */}
        {showFeedbackModal && (
          <div className="absolute inset-0 bg-[#16132A] dark:bg-[#050507] flex items-center justify-center p-4 z-50">
            <div className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl p-6 max-w-md w-full shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] space-y-4">
              <div className="text-center space-y-1">
                <div className="w-10 h-10 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto mb-2">
                  <Star className="w-5 h-5 fill-emerald-500 text-emerald-500" />
                </div>
                <h4 className="text-base font-bold text-[#191536] dark:text-white">
                  Session Completed!
                </h4>
                <p className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
                  Share feedback for your session with {relationship.mentorName}
                </p>
              </div>

              {/* Star rating */}
              <div className="flex items-center justify-center gap-2 py-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    className="p-1 text-amber-400 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-7 h-7 ${s <= rating ? 'fill-amber-400 text-amber-400' : 'text-[#C8BFEB] dark:text-[#2C2C38]'}`}
                    />
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="What was most helpful during this session? (e.g. clear derivations, great problem breakdown)..."
                className="w-full text-xs p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
              />

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowFeedbackModal(false);
                    onClose();
                  }}
                >
                  Skip
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white"
                  onClick={handleSendFeedback}
                >
                  Submit Review
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
