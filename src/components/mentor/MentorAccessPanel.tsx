import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  GraduationCap,
  Send,
  AlertCircle,
  XCircle,
  Mail,
  Database as DatabaseIcon,
} from 'lucide-react';
import { UserProfile, SubjectId } from '../../types';
import { MentorApplicationRecord } from '../../types/mentorship';
import { MentorshipClient } from '../../services/mentorshipClient';
import { AuthClient } from '../../services/authClient';
import {
  syncMentorApplicationToFirestore,
  fetchMyMentorApplicationsFromFirestore,
} from '../../services/clientFirestoreSync';
import { OwnerMentorApplicationsQueue } from './OwnerMentorApplicationsQueue';

interface MentorAccessPanelProps {
  user: UserProfile;
  isMentor: boolean;
  isOwnerOrAdmin: boolean;
  onApplicationsChanged?: () => Promise<void> | void;
  onOpenPortal: () => void;
}

export const MentorAccessPanel: React.FC<MentorAccessPanelProps> = ({
  user,
  isMentor,
  isOwnerOrAdmin,
  onApplicationsChanged,
  onOpenPortal,
}) => {
  // Application Form State — clean inputs without hardcoded fake school credentials
  const [fullName, setFullName] = useState(user.fullName || user.displayName || '');
  const [institution, setInstitution] = useState('');
  const [degree, setDegree] = useState('');
  const [subject, setSubject] = useState<SubjectId>('math');
  const [experienceYears, setExperienceYears] = useState('2');
  const [bio, setBio] = useState('');
  const [capacity, setCapacity] = useState('5');
  const [hourlyRate, setHourlyRate] = useState('0');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitBanner, setSubmitBanner] = useState<{
    message: string;
    emailDispatched: boolean;
    mailtoUrl?: string;
  } | null>(null);
  const [mailRelayConfigured, setMailRelayConfigured] = useState<boolean | null>(null);

  const isGuestSession = !AuthClient.hasSession();
  const [myApplications, setMyApplications] = useState<MentorApplicationRecord[]>([]);
  const [isLoadingMine, setIsLoadingMine] = useState(!isGuestSession);
  const [routedToEmail, setRoutedToEmail] = useState('yamsaniruhan@gmail.com');

  useEffect(() => {
    if (user.fullName && !fullName) {
      setFullName(user.fullName);
    }
  }, [user.fullName]);

  const loadMyApplications = useCallback(async () => {
    if (!AuthClient.hasSession()) {
      setMyApplications([]);
      setIsLoadingMine(false);
      return;
    }
    setIsLoadingMine(true);
    try {
      const [data, fsApps, mailStatus] = await Promise.all([
        MentorshipClient.getMyMentorApplications(),
        fetchMyMentorApplicationsFromFirestore(),
        MentorshipClient.getMailStatus(),
      ]);
      const merged = new Map<string, MentorApplicationRecord>();
      for (const app of fsApps) merged.set(app.id, app);
      for (const app of data.applications) merged.set(app.id, app);
      const sorted = Array.from(merged.values()).sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
      setMyApplications(sorted);
      setMailRelayConfigured(mailStatus.configured);
      if (data.routedToEmail) setRoutedToEmail(data.routedToEmail);
    } catch (err) {
      console.debug('Could not load applicant history:', err);
    } finally {
      setIsLoadingMine(false);
    }
  }, []);

  useEffect(() => {
    loadMyApplications();
  }, [loadMyApplications, user.id]);

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitBanner(null);

    if (!AuthClient.hasSession()) {
      setSubmitError('Please sign in or create an account first to submit a formal mentor application.');
      return;
    }

    const cleanName = fullName.trim();
    const cleanDegree = degree.trim();
    const cleanInstitution = institution.trim();
    const cleanBio = bio.trim();

    if (cleanName.length < 2) {
      setSubmitError('Please enter your full name.');
      return;
    }
    if (cleanDegree.length < 2) {
      setSubmitError('Please enter your academic degree or certification.');
      return;
    }
    if (cleanInstitution.length < 2) {
      setSubmitError('Please enter your current affiliation or university.');
      return;
    }
    if (cleanBio.length < 15) {
      setSubmitError('Please write a brief mentorship statement (at least 15 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await MentorshipClient.submitMentorApplication({
        fullName: cleanName,
        degree: cleanDegree,
        institution: cleanInstitution,
        subjectId: subject,
        experienceYears: Math.max(0, parseInt(experienceYears, 10) || 0),
        capacity: Math.max(1, parseInt(capacity, 10) || 5),
        hourlyRate: Math.max(0, parseFloat(hourlyRate) || 0),
        bio: cleanBio,
      });

      const clientSynced = await syncMentorApplicationToFirestore(res.application);
      const savedInFirestore = res.firestoreSynced || clientSynced;

      setMyApplications((prev) => [res.application, ...prev]);
      setRoutedToEmail(res.routedToEmail);
      setSubmitBanner({
        emailDispatched: res.emailDispatched,
        mailtoUrl: res.mailtoUrl,
        message: res.emailDispatched
          ? `Application ${res.application.id} saved (${savedInFirestore ? 'Firestore & DB' : 'Database'}) and emailed to ${res.routedToEmail}. You remain a Learner until ${res.routedToEmail} approves it.`
          : `Application ${res.application.id} saved in ${savedInFirestore ? 'Firestore & Learn.co Owner Queue' : 'Learn.co Owner Queue'} for ${res.routedToEmail}. Outbound email relay is not configured on this server, so no automatic inbox email was sent — use the button below if you want to send a copy via your own email app.`,
      });
      setDegree('');
      setInstitution('');
      setBio('');
      if (onApplicationsChanged) {
        await onApplicationsChanged();
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to submit mentor application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const latestApplication = myApplications[0] || null;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* 1. Header Banner */}
      <div className="bg-[#FFFFFF] dark:bg-[#111114] p-6 sm:p-8 rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider bg-[#ECE8FF] dark:bg-[#1A2107] text-[#6C5CE7] dark:text-[#CCFF00] border border-[#A99DF5] dark:border-[#6A8500] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Mentor Accreditation</span>
            </span>
            {isGuestSession ? (
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]">
                Status: Guest Preview
              </span>
            ) : isOwnerOrAdmin ? (
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#6C5CE7] text-white">
                Platform Owner / Reviewer
              </span>
            ) : isMentor ? (
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-600 text-white">
                Status: Accredited Mentor
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6]">
                Status: Learner Account
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display text-[#191536] dark:text-white">
            {isOwnerOrAdmin
              ? 'Mentor Applications & Owner Review'
              : 'Mentor Accreditation & Application'}
          </h2>
          <p className="text-xs sm:text-sm text-[#48436E] dark:text-[#B8B8C6] max-w-2xl leading-relaxed">
            {isOwnerOrAdmin
              ? `All mentor applications submitted across Learn.co are saved in PostgreSQL & Firestore and routed directly to ${routedToEmail} for approval.`
              : `Apply to join the Learn.co accredited mentor roster. Your application is saved permanently and delivered directly to ${routedToEmail} for review.`}
          </p>
        </div>

        {(isMentor || isOwnerOrAdmin) && (
          <button
            type="button"
            onClick={onOpenPortal}
            className="px-5 py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] font-bold text-xs transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <span>Open Educator Portal</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 2. Owner / Admin Live Review Queue (visible ONLY to yamsaniruhan@gmail.com / admin) */}
      {isOwnerOrAdmin && (
        <OwnerMentorApplicationsQueue onApplicationDecided={onApplicationsChanged} />
      )}

      {/* 3. Applicant's Submitted Application Status Tracker */}
      {!isLoadingMine && myApplications.length > 0 && (
        <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#191536] dark:text-white flex items-center gap-2">
                <DatabaseIcon className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                <span className="tabular-nums">Your Submitted Mentor Applications ({myApplications.length})</span>
              </h3>
              <p className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
                Sent directly to <strong className="text-[#191536] dark:text-white">{routedToEmail}</strong> for accreditation review.
              </p>
            </div>
            {latestApplication?.status === 'APPROVED' && (
              <button
                type="button"
                onClick={onOpenPortal}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border-2 border-emerald-700 text-xs font-bold cursor-pointer"
              >
                Open Educator Portal
              </button>
            )}
          </div>

          <div className="space-y-3">
            {myApplications.map((app) => (
              <div
                key={app.id}
                className={`p-4 rounded-xl border-2 text-xs space-y-2 ${
                  app.status === 'APPROVED'
                    ? 'bg-[#DDF7ED] dark:bg-[#0D2E23] border-[#34B88A] dark:border-[#1E6F54]'
                    : app.status === 'REJECTED'
                    ? 'bg-[#FFE0E2] dark:bg-[#361116] border-[#E86D72] dark:border-[#8F2833]'
                    : 'bg-[#FFF0C7] dark:bg-[#2F2107] border-[#E6B84D] dark:border-[#996B15]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-[#191536] dark:text-white">
                    {app.status === 'PENDING' && <Clock className="w-4 h-4 text-amber-500" />}
                    {app.status === 'APPROVED' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                    {app.status === 'REJECTED' && <XCircle className="w-4 h-4 text-rose-500" />}
                    <span>
                      {app.degree} — {app.institution} ({app.subjectId.toUpperCase()})
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase ${
                      app.status === 'APPROVED'
                        ? 'bg-emerald-600 text-white'
                        : app.status === 'REJECTED'
                        ? 'bg-rose-600 text-white'
                        : 'bg-amber-500 text-[#191536]'
                    }`}
                  >
                    {app.status === 'PENDING' ? 'Pending Owner Review' : app.status}
                  </span>
                </div>

                <p className="text-[#48436E] dark:text-[#E2E0F0] leading-relaxed">{app.bio}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5F5A88] dark:text-[#B8B8C6] pt-1">
                  <span className="tabular-nums">
                    Submitted {new Date(app.submittedAt).toLocaleString()} • Sent to {app.routedToEmail}
                  </span>
                  {app.reviewerNote && (
                    <span className="font-bold text-[#191536] dark:text-white">
                      Reviewer Note: "{app.reviewerNote}"
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Formal Mentor Application Form */}
      <div className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#191536] dark:text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
              <span>Formal Mentor Application Form</span>
            </h3>
            <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-1">
              Complete your credentials below. Applications are stored in Firestore &amp; the Learn.co queue and require explicit approval from{' '}
              <strong className="text-[#191536] dark:text-white">{routedToEmail}</strong> before you can join as a mentor.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[11px] font-bold text-[#48436E] dark:text-[#B8B8C6] shrink-0">
            <Mail className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
            <span>Owner Approver: {routedToEmail}</span>
          </div>
        </div>

        {isGuestSession && (
          <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#A99DF5] dark:border-[#6A8500] text-[#191536] dark:text-white text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0 mt-0.5" />
            <span>
              <strong>Guest Mode Preview:</strong> You can inspect the mentor accreditation requirements and application fields here. Sign in or create an account when you are ready to submit an application for owner review.
            </span>
          </div>
        )}

        {!isGuestSession && mailRelayConfigured === false && !submitBanner && (
          <div className="p-3.5 rounded-xl bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15] text-[#191536] dark:text-amber-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              Notice: No server email relay (<code>RESEND_API_KEY</code>, <code>GMAIL_USER</code> + <code>GMAIL_APP_PASSWORD</code>, or <code>SMTP_URL</code>) is configured yet. Your application will still be saved in Firestore and the Owner Queue, and we will give you a one-click <strong>Send Copy via Email App</strong> button right after submission.
            </span>
          </div>
        )}

        {submitBanner && (
          <div
            className={`p-4 rounded-xl border-2 text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in ${
              submitBanner.emailDispatched
                ? 'bg-emerald-600 border-emerald-700 text-white'
                : 'bg-[#6C5CE7] border-[#4737C9] text-white'
            }`}
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitBanner.message}</span>
            </div>
            {!submitBanner.emailDispatched && submitBanner.mailtoUrl && (
              <a
                href={submitBanner.mailtoUrl}
                className="px-3.5 py-2 rounded-lg bg-white text-[#6C5CE7] font-bold text-xs shrink-0 hover:bg-[#ECE8FF] transition-colors inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Send Copy via Email App</span>
              </a>
            )}
          </div>
        )}

        {submitError && (
          <div className="p-4 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitApplication} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#191536] dark:text-white">
                Full Legal Name / Professional Title
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="e.g. Dr. Jane Doe"
                className="w-full p-2.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#09090B] text-xs text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#191536] dark:text-white">
                Primary Subject Specialization
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value as SubjectId)}
                className="w-full p-2.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#09090B] text-xs text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] font-semibold"
              >
                <option value="math">Mathematics (Pure & Applied)</option>
                <option value="physics">Physics & Dynamics</option>
                <option value="cs">Computer Science & AI</option>
                <option value="chemistry">Chemistry & Thermodynamics</option>
                <option value="biology">Biology & Systems Genetics</option>
                <option value="data_science">Data Science & Statistics</option>
                <option value="english">Academic Writing & Rhetoric</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#191536] dark:text-white">
                Academic Degree & Credentials
              </label>
              <input
                type="text"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                required
                placeholder="e.g. M.Sc in Applied Mathematics"
                className="w-full p-2.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#09090B] text-xs text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#191536] dark:text-white">
                Current Affiliation / University
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                required
                placeholder="e.g. University or Research Institute"
                className="w-full p-2.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#09090B] text-xs text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#191536] dark:text-white">
                Years of STEM Tutoring / Mentoring
              </label>
              <input
                type="number"
                min="0"
                max="60"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="w-full p-2.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#09090B] text-xs text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#191536] dark:text-white">
                  Mentee Capacity
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="w-full p-2.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#09090B] text-xs text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#191536] dark:text-white">
                  Hourly Rate ($0 = Free)
                </label>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full p-2.5 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#09090B] text-xs text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[#191536] dark:text-white">
              Mentorship Statement & Teaching Methodology
            </label>
            <textarea
              rows={3}
              required
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Describe your pedagogical approach, experience with competitive exams, or research background..."
              className="w-full p-3 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F7F5FF] dark:bg-[#09090B] text-xs text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] resize-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <span className="text-[11px] text-[#48436E] dark:text-[#B8B8C6]">
              {isGuestSession ? (
                <span>Guest Preview Mode — sign in to submit your application</span>
              ) : (
                <>Submitting as <strong className="text-[#191536] dark:text-white">{user.email}</strong></>
              )}
            </span>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00] text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:bg-[#9494A3] disabled:border-[#5F5A88]"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Submitting Application...' : 'Submit Application to Owner'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
