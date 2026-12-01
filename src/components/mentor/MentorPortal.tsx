import React, { useState } from 'react';
import {
  Users,
  CheckCircle2,
  XCircle,
  Calendar,
  Sparkles,
  BookOpen,
  Settings,
  ShieldCheck,
  Plus,
  ArrowRight,
  TrendingUp,
  FileText,
  Clock,
  Star,
} from 'lucide-react';
import {
  MentorProfile,
  MentorshipRequest,
  MentorshipRelationship,
  AuthorizedLearnerInsights,
  MentorshipSession,
} from '../../types/mentorship';
import { SubjectId } from '../../types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

interface MentorPortalProps {
  mentorProfile: MentorProfile | null;
  activeMentees: Array<{
    relationship: MentorshipRelationship;
    insights: AuthorizedLearnerInsights | null;
  }>;
  pendingRequests: MentorshipRequest[];
  upcomingSessions: MentorshipSession[];
  onRespondRequest: (requestId: string, action: 'ACCEPT' | 'DECLINE', note?: string) => Promise<void>;
  onUpdateProfile: (profile: Partial<MentorProfile>) => Promise<void>;
  onSelectMentee: (relationship: MentorshipRelationship) => void;
  onOpenSessionRoom: (session: MentorshipSession) => void;
}

export const MentorPortal: React.FC<MentorPortalProps> = ({
  mentorProfile,
  activeMentees,
  pendingRequests,
  upcomingSessions,
  onRespondRequest,
  onUpdateProfile,
  onSelectMentee,
  onOpenSessionRoom,
}) => {
  const [activeTab, setActiveTab] = useState<'roster' | 'requests' | 'profile'>('roster');
  const [responseNote, setResponseNote] = useState<Record<string, string>>({});
  const [isResponding, setIsResponding] = useState<string | null>(null);

  // Profile Edit State
  const [headline, setHeadline] = useState(mentorProfile?.headline || '');
  const [bio, setBio] = useState(mentorProfile?.bio || '');
  const [mentoringStyle, setMentoringStyle] = useState(mentorProfile?.mentoringStyle || '');
  const [acceptingMentees, setAcceptingMentees] = useState(mentorProfile?.acceptingNewMentees ?? true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveSuccess, setProfileSaveSuccess] = useState(false);

  React.useEffect(() => {
    if (mentorProfile) {
      setHeadline(mentorProfile.headline || '');
      setBio(mentorProfile.bio || '');
      setMentoringStyle(mentorProfile.mentoringStyle || '');
      setAcceptingMentees(mentorProfile.acceptingNewMentees ?? true);
    }
  }, [mentorProfile]);

  const handleResponse = async (requestId: string, action: 'ACCEPT' | 'DECLINE') => {
    setIsResponding(requestId);
    try {
      await onRespondRequest(requestId, action, responseNote[requestId]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsResponding(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await onUpdateProfile({
        headline,
        bio,
        mentoringStyle,
        acceptingNewMentees: acceptingMentees,
      });
      setProfileSaveSuccess(true);
      setTimeout(() => setProfileSaveSuccess(false), 2000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Mentor Overview Bar */}
      <Card
        variant="default"
        padding="md"
        className="bg-[#191536] dark:bg-[#111114] text-white border-2 border-[#6C5CE7] dark:border-[#2C2C38] shadow-[0_4px_0_#191536] dark:shadow-[0_4px_0_#202028]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-xl bg-[#0D2E23] text-emerald-300 border-2 border-[#1E6F54] shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold font-display text-white">
                  Educator & Mentor Command Center
                </h2>
                <span className="text-[11px] bg-emerald-600 text-white font-bold px-2.5 py-0.5 rounded-lg border border-emerald-400">
                  Accredited Mentor
                </span>
              </div>
              <p className="text-xs text-[#D5D1F5] dark:text-[#B8B8C6] mt-0.5">
                Manage your active mentee cohort, review applications, and coordinate sessions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs shrink-0">
            <div className="text-right">
              <span className="text-[#A99DF5] dark:text-[#9494A3] block text-[10px] uppercase font-bold">Active Mentees</span>
              <span className="text-lg font-black text-[#CCFF00] tabular-nums">{activeMentees.length}</span>
            </div>
            <div className="text-right border-l-2 border-[#3A326D] dark:border-[#2C2C38] pl-4">
              <span className="text-[#A99DF5] dark:text-[#9494A3] block text-[10px] uppercase font-bold">Pending Review</span>
              <span className="text-lg font-black text-amber-300 tabular-nums">{pendingRequests.length}</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] space-x-2 overflow-x-auto">
        <button
          id="tab-mentor-roster"
          onClick={() => setActiveTab('roster')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
            activeTab === 'roster'
              ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
              : 'border-transparent text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          <span className="tabular-nums">Active Mentee Cohort ({activeMentees.length})</span>
        </button>

        <button
          id="tab-mentor-requests"
          onClick={() => setActiveTab('requests')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
            activeTab === 'requests'
              ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
              : 'border-transparent text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Pending Applications</span>
          {pendingRequests.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-[#191536] text-[10px] font-black flex items-center justify-center tabular-nums">
              {pendingRequests.length}
            </span>
          )}
        </button>

        <button
          id="tab-mentor-profile-settings"
          onClick={() => setActiveTab('profile')}
          className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
            activeTab === 'profile'
              ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
              : 'border-transparent text-[#5F5A88] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Profile & Availability</span>
        </button>
      </div>

      {/* TAB 1: Roster */}
      {activeTab === 'roster' && (
        <div className="space-y-4">
          {activeMentees.length === 0 ? (
            <div className="p-10 text-center bg-[#F7F5FF] dark:bg-[#18181F] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
              <Users className="w-10 h-10 stroke-1 mx-auto mb-2 text-[#5F5A88] dark:text-[#9494A3]" />
              <p className="text-sm font-bold text-[#191536] dark:text-white">No active mentees currently</p>
              <p className="text-xs text-[#5F5A88] dark:text-[#9494A3] mt-1">Pending student applications will appear in the Requests tab.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeMentees.map(({ relationship, insights }) => (
                <Card
                  key={relationship.id}
                  id={`mentee-card-${relationship.id}`}
                  variant="default"
                  padding="md"
                  className="space-y-3 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={relationship.learnerAvatar}
                        alt={relationship.learnerName}
                        className="w-11 h-11 rounded-xl object-cover border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
                      />
                      <div>
                        <h4 className="font-bold text-sm text-[#191536] dark:text-white">
                          {relationship.learnerName}
                        </h4>
                        <p className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
                          {relationship.subjectId.toUpperCase()} • {relationship.targetTrack}
                        </p>
                      </div>
                    </div>

                    <Badge variant="success" size="sm" className="rounded-lg">
                      {relationship.status}
                    </Badge>
                  </div>

                  {/* Goal and Insight Preview */}
                  <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#ECE8FF] dark:border-[#2C2C38] text-xs space-y-1.5">
                    <div className="flex items-center justify-between text-[#5F5A88] dark:text-[#9494A3] text-[11px] tabular-nums">
                      <span>Agreed Cadence: <strong className="text-[#191536] dark:text-[#E2E0F0]">{relationship.agreedCadence}</strong></span>
                      <span>Since: {new Date(relationship.startDate).toLocaleDateString()}</span>
                    </div>

                    {insights?.masteryHighlights && (
                      <div className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] pt-1">
                        <span className="font-bold text-amber-700 dark:text-amber-300">Diagnostic Weak Focus: </span>
                        {insights.masteryHighlights.weakConcepts.map((c) => c.title).join(', ') || 'High retention on all drills'}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#ECE8FF] dark:border-[#2C2C38] flex items-center justify-between">
                    <Button
                      id={`btn-open-mentee-hub-${relationship.id}`}
                      variant="primary"
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold w-full flex items-center justify-center gap-1"
                      onClick={() => onSelectMentee(relationship)}
                    >
                      <span>Open Mentee Workspace</span>
                      <ArrowRight className="w-3 h-3" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Applications */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {pendingRequests.length === 0 ? (
            <div className="p-10 text-center text-xs font-medium text-[#5F5A88] dark:text-[#9494A3] bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-2xl">
              No pending applications to review.
            </div>
          ) : (
            pendingRequests.map((req) => (
              <Card
                key={req.id}
                id={`request-review-card-${req.id}`}
                variant="default"
                padding="md"
                className="space-y-3.5 bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#E6B84D] dark:border-[#996B15]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={req.learnerAvatar}
                      alt={req.learnerName}
                      className="w-11 h-11 rounded-xl object-cover border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
                    />
                    <div>
                      <h4 className="font-bold text-sm text-[#191536] dark:text-white">
                        {req.learnerName}
                      </h4>
                      <p className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
                        Subject: <strong className="text-[#191536] dark:text-[#E2E0F0]">{req.subjectId.toUpperCase()}</strong> • Target: {req.targetTrack}
                        {req.learnerEmail ? ` • ${req.learnerEmail}` : ''}
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] font-medium text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                    Received: {new Date(req.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {/* Stated Learning Goal */}
                <div className="p-3 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#ECE8FF] dark:border-[#2C2C38] text-xs space-y-1">
                  <span className="font-bold text-[#191536] dark:text-white block">
                    Stated Milestone Target:
                  </span>
                  <p className="text-[#48436E] dark:text-[#B8B8C6]">
                    "{req.goalDescription}"
                  </p>
                  <p className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] italic pt-1">
                    Introduction note: "{req.initialMessage}"
                  </p>
                </div>

                {/* Optional Welcome Note Input */}
                <div>
                  <input
                    type="text"
                    placeholder="Add a personalized acceptance / introduction message..."
                    value={responseNote[req.id] || ''}
                    onChange={(e) => setResponseNote({ ...responseNote, [req.id]: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                  />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ECE8FF] dark:border-[#2C2C38]">
                  <Button
                    id={`btn-decline-req-${req.id}`}
                    variant="outline"
                    size="sm"
                    className="text-xs font-bold border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#5F5A88] dark:text-[#9494A3] hover:text-rose-600"
                    disabled={isResponding === req.id}
                    onClick={() => handleResponse(req.id, 'DECLINE')}
                  >
                    Decline
                  </Button>

                  <Button
                    id={`btn-accept-req-${req.id}`}
                    variant="primary"
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                    disabled={isResponding === req.id}
                    onClick={() => handleResponse(req.id, 'ACCEPT')}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Yes, Accept Student</span>
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 3: Profile Settings */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-4 max-w-2xl">
          {profileSaveSuccess && (
            <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-700 dark:text-emerald-300 text-xs font-bold border-2 border-[#34B88A] dark:border-[#1E6F54]">
              Mentor profile and availability settings saved successfully!
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1">
              Professional Headline
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1">
              About & Research Bio
            </label>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[#191536] dark:text-white block mb-1">
              Mentoring & Pedagogical Style
            </label>
            <input
              type="text"
              value={mentoringStyle}
              onChange={(e) => setMentoringStyle(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-white focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>

          <div className="p-4 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#191536] dark:text-white block">
                Accepting New Mentees
              </span>
              <p className="text-[11px] text-[#5F5A88] dark:text-[#9494A3]">
                When enabled, your profile is listed in the Discover Mentors directory.
              </p>
            </div>
            <input
              type="checkbox"
              checked={acceptingMentees}
              onChange={(e) => setAcceptingMentees(e.target.checked)}
              className="w-4 h-4 accent-[#6C5CE7] dark:accent-[#CCFF00] rounded cursor-pointer"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isSavingProfile}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            {isSavingProfile ? 'Saving...' : 'Save Profile Changes'}
          </Button>
        </form>
      )}
    </div>
  );
};
