import React, { useState } from 'react';
import {
  X,
  Star,
  ShieldCheck,
  Award,
  GraduationCap,
  BookOpen,
  Calendar,
  Clock,
  Globe2,
  CheckCircle2,
  Send,
  MessageSquare,
  Sparkles,
  Lock,
  Mail,
  ExternalLink,
} from 'lucide-react';
import { MentorProfile } from '../../types/mentorship';
import { SubjectId } from '../../types';
import { AuthClient } from '../../services/authClient';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

export interface MentorshipRequestSubmitResult {
  emailDispatched?: boolean;
  mentorEmail?: string | null;
  mailtoUrl?: string;
}

interface MentorProfileModalProps {
  mentor: MentorProfile | null;
  learnerEmailDefault?: string;
  isOpen: boolean;
  onClose: () => void;
  onRequestSubmitted: (data: any) => Promise<MentorshipRequestSubmitResult | void>;
}

export const MentorProfileModal: React.FC<MentorProfileModalProps> = ({
  mentor,
  learnerEmailDefault,
  isOpen,
  onClose,
  onRequestSubmitted,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'request'>('overview');
  const [selectedSubject, setSelectedSubject] = useState<SubjectId>('math');
  const [learnerEmail, setLearnerEmail] = useState(learnerEmailDefault || '');
  const [targetTrack, setTargetTrack] = useState('');
  const [goalDescription, setGoalDescription] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  const [preferredCadence, setPreferredCadence] = useState<'weekly' | 'biweekly' | 'on_demand'>('weekly');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<MentorshipRequestSubmitResult | null>(null);

  React.useEffect(() => {
    if (isOpen && mentor) {
      setSelectedSubject((mentor.subjects?.[0] as SubjectId) || 'math');
      setSubmitResult(null);
      setSubmitError(null);
      if (learnerEmailDefault) {
        setLearnerEmail(learnerEmailDefault);
      }
    }
  }, [isOpen, mentor?.id, learnerEmailDefault]);

  if (!isOpen || !mentor) return null;

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = learnerEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setSubmitError('Please provide a valid contact email address so the mentor can reply and receive your request.');
      return;
    }
    if (!goalDescription.trim() || !initialMessage.trim()) {
      setSubmitError('Please describe your target goal and write an initial introduction message.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const result = await onRequestSubmitted({
        mentorId: mentor.id,
        learnerEmail: cleanEmail,
        subjectId: selectedSubject || mentor.subjects[0],
        targetTrack: targetTrack || mentor.supportedTracks[0] || 'General STEM',
        goalDescription,
        initialMessage,
        preferredCadence,
      });
      setSubmitResult(result || { emailDispatched: false, mentorEmail: mentor.email || null });
    } catch (err: any) {
      setSubmitError(err.message || 'Failed to submit mentorship request');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#16132A] dark:bg-[#09090B] animate-in fade-in duration-200 overflow-y-auto">
      <div
        id="modal-mentor-profile"
        className="bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] overflow-hidden animate-in zoom-in-95 duration-200"
      >
        {/* Modal Top Header */}
        <div className="p-4 sm:p-6 border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-start justify-between gap-4 bg-[#F7F5FF] dark:bg-[#18181F]">
          <div className="flex items-start gap-4">
            <div className="relative shrink-0">
              <img
                src={mentor.avatarUrl}
                alt={mentor.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
              />
              {mentor.isVerified && (
                <span
                  title="Verified Learn.co Educator"
                  className="absolute -bottom-1 -right-1 p-1 bg-emerald-600 text-white rounded-lg border-2 border-[#FFFFFF] dark:border-[#111114]"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-[#191536] dark:text-white font-display">
                  {mentor.name}
                </h2>
                <div className="flex items-center gap-1 bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#E6B84D] dark:border-[#996B15] text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-lg text-xs font-bold tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>{mentor.rating.toFixed(2)}</span>
                  <span className="text-[#5F5A88] dark:text-[#9494A3] font-medium">({mentor.reviewCount} reviews)</span>
                </div>
              </div>

              <p className="text-xs sm:text-sm font-medium text-[#48436E] dark:text-[#B8B8C6] mt-1">
                {mentor.headline}
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[#5F5A88] dark:text-[#9494A3]">
                <span className="flex items-center gap-1">
                  <GraduationCap className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  <span>{mentor.education}</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1 tabular-nums">
                  <Award className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  <span>{mentor.teachingExperienceYears} Years Mentoring</span>
                </span>
              </div>
            </div>
          </div>

          <button
            id="btn-close-mentor-modal"
            onClick={onClose}
            className="p-2 rounded-xl text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white hover:bg-[#ECE8FF] dark:hover:bg-[#23232D] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Toggle (Overview vs Request) */}
        <div className="flex border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] px-6 bg-[#F7F5FF] dark:bg-[#18181F] overflow-x-auto">
          <button
            id="tab-mentor-overview"
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
                : 'border-transparent text-[#48436E] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Mentor Background &amp; Credentials</span>
          </button>

          <button
            id="tab-mentor-request"
            onClick={() => setActiveTab('request')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'request'
                ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
                : 'border-transparent text-[#48436E] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Apply for Mentorship</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeTab === 'overview' ? (
            <div className="space-y-6">
              {/* About Bio */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] mb-2">
                  About & Mentoring Philosophy
                </h4>
                <p className="text-sm text-[#191536] dark:text-[#E2E0F0] leading-relaxed">
                  {mentor.bio}
                </p>
                <div className="mt-3 p-3.5 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] text-xs text-emerald-800 dark:text-emerald-200">
                  <span className="font-bold">Pedagogical Approach: </span>
                  {mentor.mentoringStyle}
                </div>
              </div>

              {/* Areas of Expertise */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] mb-2">
                  Specialized Topics & Research Focus
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {mentor.areasOfExpertise.map((exp, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center gap-2 text-xs font-bold text-[#191536] dark:text-[#E2E0F0]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{exp}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Credentials & Verified Honors */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] mb-2">
                  Credentials & Accreditations
                </h4>
                <div className="space-y-1.5">
                  {mentor.credentials.map((cred, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 text-xs text-[#48436E] dark:text-[#B8B8C6]"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{cred}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Supported Exam Tracks */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] mb-2">
                  Supported Tracks & Standardized Exams
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {mentor.supportedTracks.map((track, i) => (
                    <Badge key={i} variant="outline" size="sm" className="text-xs font-bold rounded-lg">
                      {track}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Availability & Languages Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#191536] dark:text-white">
                    <Calendar className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                    <span>Session Availability</span>
                  </div>
                  <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                    {mentor.availability.days.join(', ')}
                  </p>
                  <p className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                    Slots: {mentor.availability.timeSlots.join(' | ')}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#191536] dark:text-white">
                    <Globe2 className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                    <span>Languages</span>
                  </div>
                  <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">{mentor.languages.join(', ')}</p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                    Free Community Mentorship Tier
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitRequest} className="space-y-4">
              {submitResult ? (
                <div className="p-6 text-center space-y-3 bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] rounded-xl animate-in zoom-in-95">
                  <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-[#191536] dark:text-white">
                    Mentorship Request Submitted!
                  </h3>
                  <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] max-w-md mx-auto leading-relaxed">
                    {submitResult.emailDispatched
                      ? `Your request form has been emailed directly to ${submitResult.mentorEmail || mentor.name} with a one-click "Yes, Accept Student" button.`
                      : `Your request has been saved to ${mentor.name}'s Educator Portal queue${submitResult.mentorEmail ? ` (${submitResult.mentorEmail})` : ''}. Because no outbound mail relay is configured on this server, an automatic inbox email was not sent — you can send the pre-filled email directly using the button below.`}
                  </p>
                  {!submitResult.emailDispatched && submitResult.mailtoUrl && (
                    <div className="pt-1">
                      <a
                        href={submitResult.mailtoUrl}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] text-white text-xs font-bold transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email Request to {submitResult.mentorEmail || mentor.name}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {!AuthClient.hasSession() && (
                    <div className="p-3 text-xs rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#A99DF5] dark:border-[#6A8500] text-[#191536] dark:text-white">
                      <strong>Guest Mode Preview:</strong> Sign in or create an account to send a real mentorship request.
                    </div>
                  )}

                  {submitError && (
                    <div className="p-3 text-xs font-bold rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-700 dark:text-rose-300">
                      {submitError}
                    </div>
                  )}

                  {/* Email Routing Header */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1">
                        Your Contact Email
                      </label>
                      <input
                        type="email"
                        required
                        id="input-request-learner-email"
                        value={learnerEmail}
                        onChange={(e) => setLearnerEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full text-xs px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1">
                        Mentor Email Recipient
                      </label>
                      <div className="w-full text-xs px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="truncate">{mentor.email || 'Educator Portal Inbox'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Subject selector */}
                  <div>
                    <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1.5">
                      Subject Focus
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {mentor.subjects.map((subj) => (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => setSelectedSubject(subj as SubjectId)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border-2 transition-all ${
                            selectedSubject === subj
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7]'
                          }`}
                        >
                          {subj === 'cs' ? 'Computer Science' : subj.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Target Track */}
                  <div>
                    <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1">
                      Target Exam or Curriculum Track
                    </label>
                    <input
                      type="text"
                      id="input-request-track"
                      value={targetTrack}
                      onChange={(e) => setTargetTrack(e.target.value)}
                      placeholder="e.g. Advanced STEM Mastery & JEE/AP, College Calculus"
                      className="w-full text-xs px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                    />
                  </div>

                  {/* Cadence */}
                  <div>
                    <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1.5">
                      Preferred Meeting Cadence
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'weekly', label: 'Weekly' },
                        { id: 'biweekly', label: 'Bi-Weekly' },
                        { id: 'on_demand', label: 'On Demand' },
                      ].map((cad) => (
                        <button
                          key={cad.id}
                          type="button"
                          onClick={() => setPreferredCadence(cad.id as any)}
                          className={`py-2 px-2 text-xs rounded-xl border-2 text-center transition-all ${
                            preferredCadence === cad.id
                              ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54] text-emerald-700 dark:text-emerald-300 font-bold'
                              : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] font-medium'
                          }`}
                        >
                          {cad.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Primary Goal Description */}
                  <div>
                    <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1">
                      Primary Learning Goal or Conceptual Milestone
                    </label>
                    <textarea
                      id="textarea-request-goal"
                      rows={2}
                      value={goalDescription}
                      onChange={(e) => setGoalDescription(e.target.value)}
                      placeholder="e.g. Master second-derivative test inflection geometry and achieve 95% on JEE multivariable optimization."
                      className="w-full text-xs px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                    />
                  </div>

                  {/* Initial Message */}
                  <div>
                    <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1">
                      Introduction & Context for {mentor.name}
                    </label>
                    <textarea
                      id="textarea-request-message"
                      rows={3}
                      value={initialMessage}
                      onChange={(e) => setInitialMessage(e.target.value)}
                      placeholder="Introduce your background, current study routine, and specific challenges where mentorship will help..."
                      className="w-full text-xs px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                    />
                  </div>

                  {/* Privacy Notice Banner */}
                  <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#ECE8FF] dark:border-[#2C2C38] text-[11px] text-[#5F5A88] dark:text-[#9494A3] flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#191536] dark:text-white">Privacy Protected:</strong> Accepting mentorship shares only authorized learning progress (mastery matrix and practice stats). Private Creator Studio notebooks and Copilot conversations are never shared.
                    </span>
                  </div>
                </>
              )}
            </form>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 sm:p-6 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#18181F] flex items-center justify-between gap-3">
          <Button
            id="btn-cancel-mentor-modal"
            variant="outline"
            size="sm"
            onClick={onClose}
          >
            Close
          </Button>

          {activeTab === 'overview' ? (
            <Button
              id="btn-apply-mentorship-tab"
              variant="primary"
              size="sm"
              disabled={!mentor.acceptingNewMentees}
              className="bg-[#6C5CE7] hover:bg-[#5B4BC4] text-white flex items-center gap-1.5"
              onClick={() => setActiveTab('request')}
            >
              <span>Apply for Mentorship</span>
              <Send className="w-3.5 h-3.5" />
            </Button>
          ) : submitResult ? (
            <Button
              id="btn-done-mentorship-request"
              variant="primary"
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
              onClick={() => {
                setSubmitResult(null);
                setActiveTab('overview');
                onClose();
              }}
            >
              Done
            </Button>
          ) : (
            <Button
              id="btn-submit-mentorship-request"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              className="bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5"
              onClick={handleSubmitRequest}
            >
              {isSubmitting ? (
                <span>Submitting Request...</span>
              ) : (
                <>
                  <span>Send Mentorship Application</span>
                  <Send className="w-3.5 h-3.5" />
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
