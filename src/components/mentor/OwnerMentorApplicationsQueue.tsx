import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Search,
  Mail,
  GraduationCap,
  Building2,
  Users,
  AlertCircle,
  Sparkles,
  Database as DatabaseIcon,
} from 'lucide-react';
import { MentorApplicationRecord, MentorApplicationStatus } from '../../types/mentorship';
import { MentorshipClient } from '../../services/mentorshipClient';
import {
  fetchOwnerMentorApplicationsFromFirestore,
  syncOwnerApplicationDecisionToFirestore,
} from '../../services/clientFirestoreSync';
import { Button } from '../ui/Button';

interface OwnerMentorApplicationsQueueProps {
  onApplicationDecided?: () => Promise<void> | void;
  compact?: boolean;
}

export const OwnerMentorApplicationsQueue: React.FC<OwnerMentorApplicationsQueueProps> = ({
  onApplicationDecided,
  compact = false,
}) => {
  const [applications, setApplications] = useState<MentorApplicationRecord[]>([]);
  const [counts, setCounts] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [routedToEmail, setRoutedToEmail] = useState('yamsaniruhan@gmail.com');
  const [storageMode, setStorageMode] = useState<string>('postgresql');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | MentorApplicationStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [notesByAppId, setNotesByAppId] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data, fsApps] = await Promise.all([
        MentorshipClient.getAllMentorApplications(),
        fetchOwnerMentorApplicationsFromFirestore(),
      ]);
      const merged = new Map<string, MentorApplicationRecord>();
      for (const app of fsApps) merged.set(app.id, app);
      for (const app of data.applications) merged.set(app.id, app);
      const sorted = Array.from(merged.values()).sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
      setApplications(sorted);
      setCounts({
        total: sorted.length,
        pending: sorted.filter((a) => a.status === 'PENDING').length,
        approved: sorted.filter((a) => a.status === 'APPROVED').length,
        rejected: sorted.filter((a) => a.status === 'REJECTED').length,
      });
      setRoutedToEmail(data.routedToEmail || 'yamsaniruhan@gmail.com');
      if (data.storage) setStorageMode(data.storage);
    } catch (err: any) {
      setError(err?.message || 'Unable to load mentor applications.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const [decisionMailtoUrl, setDecisionMailtoUrl] = useState<string | null>(null);

  const handleDecision = async (appId: string, action: 'APPROVE' | 'REJECT') => {
    setProcessingId(appId);
    setError(null);
    setDecisionMailtoUrl(null);
    try {
      const note = notesByAppId[appId]?.trim() || undefined;
      const result = await MentorshipClient.decideMentorApplication(appId, action, note);
      await syncOwnerApplicationDecisionToFirestore(result.application, result.mentorProfile);

      setApplications((prev) => {
        const nextList = prev.map((a) => (a.id === appId ? result.application : a));
        setCounts({
          total: nextList.length,
          pending: nextList.filter((a) => a.status === 'PENDING').length,
          approved: nextList.filter((a) => a.status === 'APPROVED').length,
          rejected: nextList.filter((a) => a.status === 'REJECTED').length,
        });
        return nextList;
      });

      const mailNote = result.emailDispatched
        ? ` Notification email sent to ${result.application.applicantEmail}.`
        : ` Saved in Firestore & database (email relay not configured on server; use Notify via Email App if desired).`;
      if (!result.emailDispatched && result.mailtoUrl) {
        setDecisionMailtoUrl(result.mailtoUrl);
      }

      setFeedbackBanner(
        action === 'APPROVE'
          ? `Approved ${result.application.fullName} (${result.application.applicantEmail}). Mentor profile is now live in Discover Mentors.${mailNote}`
          : `Declined application from ${result.application.fullName}.${mailNote}`
      );
      if (onApplicationDecided) {
        await onApplicationDecided();
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to record decision.');
    } finally {
      setProcessingId(null);
    }
  };

  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matches =
          app.fullName.toLowerCase().includes(q) ||
          app.applicantEmail.toLowerCase().includes(q) ||
          app.institution.toLowerCase().includes(q) ||
          app.degree.toLowerCase().includes(q) ||
          app.subjectId.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [applications, statusFilter, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className={`rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] ${compact ? 'p-5' : 'p-6'} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-300 border border-[#34B88A] dark:border-[#1E6F54] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Owner Review Queue</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#ECE8FF] dark:bg-[#1A2107] text-[#6C5CE7] dark:text-[#CCFF00] border border-[#A99DF5] dark:border-[#6A8500] flex items-center gap-1">
                <DatabaseIcon className="w-3 h-3" />
                <span>{storageMode === 'postgresql' ? 'PostgreSQL + Firestore Synced' : 'Persistent Store'}</span>
              </span>
            </div>
            <h3 className="text-lg font-extrabold text-[#191536] dark:text-[#FFFFFF] font-display">
              Submitted Mentor Applications
            </h3>
            <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
              Every formal mentor application is routed directly to{' '}
              <strong className="text-[#191536] dark:text-[#FFFFFF]">{routedToEmail}</strong>{' '}
              and stored permanently for review.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadApplications}
            disabled={isLoading}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
          >
            Refresh List
          </Button>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] block">
              Total Applications
            </span>
            <span className="text-xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">{counts.total}</span>
          </div>
          <div className="p-3 rounded-xl bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 block">
              Pending Review
            </span>
            <span className="text-xl font-black text-amber-800 dark:text-amber-200 tabular-nums">{counts.pending}</span>
          </div>
          <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 block">
              Approved Mentors
            </span>
            <span className="text-xl font-black text-emerald-800 dark:text-emerald-200 tabular-nums">{counts.approved}</span>
          </div>
          <div className="p-3 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300 block">
              Declined
            </span>
            <span className="text-xl font-black text-rose-800 dark:text-rose-200 tabular-nums">{counts.rejected}</span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border-2 tabular-nums ${
                  statusFilter === status
                    ? 'bg-[#6C5CE7] border-[#4737C9] text-white dark:bg-[#CCFF00] dark:border-[#99BF00] dark:text-[#09090B]'
                    : 'bg-[#F7F5FF] dark:bg-[#18181F] border-[#C8BFEB] dark:border-[#2C2C38] text-[#48436E] dark:text-[#B8B8C6] hover:border-[#8C7DF2]'
                }`}
              >
                {status === 'ALL'
                  ? `All (${counts.total})`
                  : status === 'PENDING'
                  ? `Pending (${counts.pending})`
                  : status === 'APPROVED'
                  ? `Approved (${counts.approved})`
                  : `Declined (${counts.rejected})`}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#5F5A88] dark:text-[#9494A3] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, degree..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>
        </div>
      </div>

      {feedbackBanner && (
        <div className="p-3.5 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{feedbackBanner}</span>
          </div>
          {decisionMailtoUrl && (
            <a
              href={decisionMailtoUrl}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 inline-flex items-center gap-1"
            >
              <Mail className="w-3 h-3" />
              <span>Notify via Email App</span>
            </a>
          )}
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border-2 border-[#E86D72] dark:border-[#8F2833] text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Applications List */}
      {isLoading ? (
        <div className="p-10 text-center bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-xs text-[#48436E] dark:text-[#B8B8C6]">
          Loading mentor applications from PostgreSQL...
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="p-10 text-center bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-dashed border-[#C8BFEB] dark:border-[#2C2C38] space-y-2">
          <Sparkles className="w-8 h-8 text-[#6C5CE7] dark:text-[#CCFF00] mx-auto" />
          <h4 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
            No Matching Mentor Applications
          </h4>
          <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] max-w-md mx-auto">
            {applications.length === 0
              ? 'When a user submits the Formal Mentor Application form, their complete profile will appear here immediately.'
              : 'Try adjusting your status filter or search query.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredApplications.map((app) => (
            <div
              key={app.id}
              className={`p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 space-y-4 ${
                app.status === 'PENDING'
                  ? 'border-[#E6B84D] dark:border-[#996B15]'
                  : app.status === 'APPROVED'
                  ? 'border-[#34B88A] dark:border-[#1E6F54]'
                  : 'border-[#C8BFEB] dark:border-[#2C2C38]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm sm:text-base font-bold text-[#191536] dark:text-[#FFFFFF]">
                      {app.fullName}
                    </h4>
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                        app.status === 'PENDING'
                          ? 'bg-[#FFF0C7] text-amber-800 dark:bg-[#2F2107] dark:text-amber-300'
                          : app.status === 'APPROVED'
                          ? 'bg-[#DDF7ED] text-emerald-800 dark:bg-[#0D2E23] dark:text-emerald-300'
                          : 'bg-[#FFE0E2] text-rose-800 dark:bg-[#361116] dark:text-rose-300'
                      }`}
                    >
                      {app.status === 'PENDING' && <Clock className="w-3 h-3" />}
                      {app.status === 'APPROVED' && <CheckCircle2 className="w-3 h-3" />}
                      {app.status === 'REJECTED' && <XCircle className="w-3 h-3" />}
                      <span>{app.status}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-[10px] font-bold uppercase text-[#48436E] dark:text-[#B8B8C6]">
                      {app.subjectId}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#48436E] dark:text-[#B8B8C6]">
                    <span className="flex items-center gap-1 font-medium text-[#191536] dark:text-[#FFFFFF]">
                      <Mail className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                      {app.applicantEmail}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      {app.degree}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-[#5F5A88] dark:text-[#9494A3]" />
                      {app.institution}
                    </span>
                  </div>
                </div>

                <div className="text-left sm:text-right text-[11px] text-[#5F5A88] dark:text-[#9494A3] shrink-0 space-y-0.5">
                  <div>Submitted {new Date(app.submittedAt).toLocaleString()}</div>
                  <div className="font-mono text-[10px]">ID: {app.id}</div>
                </div>
              </div>

              {/* Metrics Row */}
              <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#5F5A88] dark:text-[#9494A3] block">Experience</span>
                  <span className="font-bold text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                    {app.experienceYears} {app.experienceYears === 1 ? 'Year' : 'Years'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#5F5A88] dark:text-[#9494A3] block">Mentee Capacity</span>
                  <span className="font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1 tabular-nums">
                    <Users className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    {app.capacity} concurrent
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#5F5A88] dark:text-[#9494A3] block">Pricing Tier</span>
                  <span className="font-bold text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                    {app.hourlyRate > 0 ? `$${app.hourlyRate}/hr` : 'Free Community'}
                  </span>
                </div>
              </div>

              {/* Statement */}
              <div className="p-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-xs text-[#191536] dark:text-[#E2E0F0] leading-relaxed">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] block mb-1">
                  Mentorship Statement
                </span>
                {app.bio}
              </div>

              {/* Decision Controls / Review Audit */}
              {app.status === 'PENDING' ? (
                <div className="pt-2 border-t border-[#C8BFEB] dark:border-[#2C2C38] flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    type="text"
                    value={notesByAppId[app.id] || ''}
                    onChange={(e) =>
                      setNotesByAppId((prev) => ({ ...prev, [app.id]: e.target.value }))
                    }
                    placeholder="Optional reviewer note for the applicant..."
                    className="flex-1 px-3 py-2 text-xs rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={processingId === app.id}
                      onClick={() => handleDecision(app.id, 'REJECT')}
                      className="min-h-[44px] px-4 py-2 rounded-xl border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-700 dark:text-rose-300 hover:bg-[#FFE0E2] dark:hover:bg-[#361116] text-xs font-bold transition-colors cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={processingId === app.id}
                      onClick={() => handleDecision(app.id, 'APPROVE')}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-2 border-emerald-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {processingId === app.id ? 'Saving...' : 'Approve & Make Mentor'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t border-[#C8BFEB] dark:border-[#2C2C38] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#48436E] dark:text-[#B8B8C6]">
                  <div>
                    Reviewed by <strong>{app.reviewerEmail || routedToEmail}</strong>
                    {app.reviewedAt ? ` on ${new Date(app.reviewedAt).toLocaleString()}` : ''}
                    {app.reviewerNote ? ` — "${app.reviewerNote}"` : ''}
                  </div>
                  {app.status === 'REJECTED' && (
                    <button
                      type="button"
                      disabled={processingId === app.id}
                      onClick={() => handleDecision(app.id, 'APPROVE')}
                      className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                    >
                      Reconsider & Approve
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
