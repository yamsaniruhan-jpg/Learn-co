import React, { useState } from 'react';
import {
  Search,
  Filter,
  Sparkles,
  SlidersHorizontal,
  GraduationCap,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Calendar,
} from 'lucide-react';
import { MentorProfile, MentorMatchRecommendation, MentorshipRequest } from '../../types/mentorship';
import { SubjectId } from '../../types';
import { MentorCard } from './MentorCard';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface MentorDiscoveryProps {
  mentors: MentorProfile[];
  recommendations: MentorMatchRecommendation[];
  pendingRequests: MentorshipRequest[];
  onViewProfile: (mentor: MentorProfile) => void;
  onRequestMentor: (mentor: MentorProfile) => void;
  onCancelRequest: (requestId: string) => Promise<void>;
  selectedSubject?: SubjectId;
  onSubjectChange: (subj: SubjectId | undefined) => void;
}

export const MentorDiscovery: React.FC<MentorDiscoveryProps> = ({
  mentors,
  recommendations,
  pendingRequests,
  onViewProfile,
  onRequestMentor,
  onCancelRequest,
  selectedSubject,
  onSubjectChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recommended' | 'rating' | 'experience'>('recommended');

  const tracks = [
    { id: 'all', label: 'All Tracks' },
    { id: 'Advanced STEM Mastery & JEE/AP', label: 'Advanced STEM & JEE/AP' },
    { id: 'Research & Olympiad Preparation', label: 'Research & Olympiad' },
    { id: 'College Calculus & Analysis', label: 'College Calculus' },
    { id: 'Organic Synthesis & Mechanisms', label: 'Organic Chemistry' },
  ];

  const subjects: Array<{ id: SubjectId | 'all'; label: string }> = [
    { id: 'all', label: 'All Subjects' },
    { id: 'math', label: 'Mathematics' },
    { id: 'cs', label: 'Computer Science' },
    { id: 'physics', label: 'Physics' },
    { id: 'chemistry', label: 'Chemistry' },
    { id: 'biology', label: 'Biology' },
  ];

  // Filter mentors
  const filteredMentors = mentors.filter((m) => {
    if (selectedSubject && !m.subjects.includes(selectedSubject)) return false;
    if (selectedTrack !== 'all' && !m.supportedTracks.some((t) => t.toLowerCase().includes(selectedTrack.toLowerCase()))) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = m.name.toLowerCase().includes(q);
      const matchBio = m.bio.toLowerCase().includes(q);
      const matchExp = m.areasOfExpertise.some((e) => e.toLowerCase().includes(q));
      if (!matchName && !matchBio && !matchExp) return false;
    }
    return true;
  });

  // Sort mentors
  const sortedMentors = [...filteredMentors].sort((a, b) => {
    if (sortBy === 'rating') return b.rating - a.rating;
    if (sortBy === 'experience') return b.teachingExperienceYears - a.teachingExperienceYears;
    return 0; // Default recommended order
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner with AI Match Recommendations */}
      {recommendations.length > 0 && (
        <div className="p-5 rounded-2xl bg-[#DDF7ED] dark:bg-[#0D2E23] border-2 border-[#34B88A] dark:border-[#1E6F54] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-600 text-white border-2 border-emerald-700">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold font-display text-[#191536] dark:text-[#FFFFFF]">
                  AI-Curated Mentor Matches for Your Learning Profile
                </h3>
                <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                  Ranked using your diagnostic mistake patterns and target curriculum tracks
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.slice(0, 2).map((rec) => (
              <MentorCard
                key={rec.mentor.id}
                mentor={rec.mentor}
                matchScore={rec.matchScore}
                matchReasons={rec.matchReasons}
                onViewProfile={onViewProfile}
                onRequest={onRequestMentor}
              />
            ))}
          </div>
        </div>
      )}

      {/* Pending Requests Alert if any exist */}
      {pendingRequests.length > 0 && (
        <div className="p-4 rounded-xl bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15] space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300 tabular-nums">
            <Clock className="w-4 h-4" />
            <span>You have {pendingRequests.length} pending mentorship application(s)</span>
          </div>
          <div className="space-y-2">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#E6B84D] dark:border-[#996B15]"
              >
                <div>
                  <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">{req.mentorName}</span>
                  <span className="text-[#5F5A88] dark:text-[#9494A3] text-[11px] ml-2">({req.subjectId.toUpperCase()} • {req.targetTrack})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300 font-bold px-2 py-0.5 rounded-lg">
                    Under Review
                  </span>
                  <button
                    onClick={() => onCancelRequest(req.id)}
                    className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  >
                    Withdraw
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5F5A88] dark:text-[#9494A3]" />
            <input
              type="text"
              id="input-mentor-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search mentors by name, research topic, university, or concept..."
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] placeholder-[#5F5A88] dark:placeholder-[#9494A3] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] shrink-0">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Sort:</span>
            </div>
            <select
              id="select-mentor-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="text-xs font-bold px-3 py-2 rounded-xl bg-[#F7F5FF] dark:bg-[#09090B] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
            >
              <option value="recommended">Best Matched</option>
              <option value="rating">Highest Rating</option>
              <option value="experience">Most Experience</option>
            </select>
          </div>
        </div>

        {/* Subject Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {subjects.map((sub) => {
            const isSelected = (!selectedSubject && sub.id === 'all') || selectedSubject === sub.id;
            return (
              <button
                key={sub.id}
                id={`filter-subject-${sub.id}`}
                onClick={() => onSubjectChange(sub.id === 'all' ? undefined : (sub.id as SubjectId))}
                className={`text-xs font-bold px-3 py-1.5 rounded-xl border-2 whitespace-nowrap transition-colors shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-[#4737C9] dark:border-[#99BF00]'
                    : 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00]'
                }`}
              >
                {sub.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Verified Mentor Directory Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold font-display text-[#191536] dark:text-[#FFFFFF] tabular-nums">
            Verified STEM Mentors ({sortedMentors.length})
          </h3>
          <span className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
            All mentors undergo identity &amp; pedagogy accreditation
          </span>
        </div>

        {sortedMentors.length === 0 ? (
          <div className="p-12 text-center bg-[#F7F5FF] dark:bg-[#18181F] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38]">
            <GraduationCap className="w-12 h-12 stroke-1 mx-auto mb-2 text-[#5F5A88] dark:text-[#9494A3]" />
            <p className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">No mentors match your filters</p>
            <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-1">Try clearing search filters or selecting another subject.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedMentors.map((mentor) => (
              <MentorCard
                key={mentor.id}
                mentor={mentor}
                onViewProfile={onViewProfile}
                onRequest={onRequestMentor}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
