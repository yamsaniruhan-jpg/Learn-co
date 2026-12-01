import React from 'react';
import {
  Star,
  CheckCircle2,
  Calendar,
  Clock,
  Award,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { MentorProfile } from '../../types/mentorship';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface MentorCardProps {
  mentor: MentorProfile;
  matchScore?: number;
  matchReasons?: string[];
  onViewProfile: (mentor: MentorProfile) => void;
  onRequest: (mentor: MentorProfile) => void;
}

export const MentorCard: React.FC<MentorCardProps> = ({
  mentor,
  matchScore,
  matchReasons,
  onViewProfile,
  onRequest,
}) => {
  const getSubjectColor = (subj: string) => {
    switch (subj) {
      case 'math':
        return 'bg-[#E2EEFF] dark:bg-[#13203A] text-blue-800 dark:text-blue-300 border-[#6EA2F7] dark:border-[#2B5AA6]';
      case 'cs':
        return 'bg-[#ECE8FF] dark:bg-[#1E1E26] text-[#4737C9] dark:text-[#CCFF00] border-[#A99DF5] dark:border-[#2C2C38]';
      case 'physics':
        return 'bg-[#FFF0C7] dark:bg-[#2F2107] text-amber-800 dark:text-amber-300 border-[#E6B84D] dark:border-[#996B15]';
      case 'chemistry':
        return 'bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-800 dark:text-emerald-300 border-[#34B88A] dark:border-[#1E6F54]';
      case 'biology':
        return 'bg-[#FFE0E2] dark:bg-[#361116] text-rose-800 dark:text-rose-300 border-[#E86D72] dark:border-[#8F2833]';
      default:
        return 'bg-[#F7F5FF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38]';
    }
  };

  const getSubjectLabel = (subj: string) => {
    switch (subj) {
      case 'math':
        return 'Mathematics';
      case 'cs':
        return 'Computer Science & AI';
      case 'physics':
        return 'Physics';
      case 'chemistry':
        return 'Chemistry';
      case 'biology':
        return 'Biology';
      default:
        return subj;
    }
  };

  return (
    <Card
      id={`mentor-card-${mentor.id}`}
      variant="default"
      padding="md"
      className="flex flex-col justify-between bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] shadow-[0_3px_0_#DDD6FE] dark:shadow-[0_3px_0_#202028] transition-colors group relative overflow-hidden"
    >
      {/* Optional AI Match Banner */}
      {matchScore !== undefined && (
        <div className="absolute top-0 right-0 left-0 bg-[#DDF7ED] dark:bg-[#0D2E23] border-b-2 border-[#34B88A] dark:border-[#1E6F54] px-3 py-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1 tabular-nums">
            <Sparkles className="w-3 h-3" />
            <span>AI Match Score: {matchScore}%</span>
          </span>
          <span className="text-[10px] font-medium text-[#48436E] dark:text-[#B8B8C6] truncate max-w-[160px]">
            {matchReasons && matchReasons[0]}
          </span>
        </div>
      )}

      <div className={`space-y-3.5 ${matchScore !== undefined ? 'pt-6' : ''}`}>
        {/* Mentor Header */}
        <div className="flex items-start gap-3.5">
          <div className="relative shrink-0">
            <img
              src={mentor.avatarUrl}
              alt={mentor.name}
              className="w-13 h-13 rounded-xl object-cover border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
            />
            {mentor.isVerified && (
              <span
                title="Verified Learn.co Educator"
                className="absolute -bottom-1 -right-1 p-0.5 bg-emerald-600 text-white rounded-full border-2 border-[#FFFFFF] dark:border-[#111114]"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <h3 className="font-bold font-display text-base text-[#191536] dark:text-[#FFFFFF] truncate group-hover:text-[#6C5CE7] dark:group-hover:text-[#CCFF00] transition-colors">
                {mentor.name}
              </h3>
              <div className="flex items-center gap-1 shrink-0 bg-[#FFF0C7] dark:bg-[#2F2107] border-2 border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-lg text-xs font-bold tabular-nums">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                <span>{mentor.rating.toFixed(2)}</span>
                <span className="text-[10px] text-[#48436E] dark:text-[#B8B8C6] font-normal">({mentor.reviewCount})</span>
              </div>
            </div>

            <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6] line-clamp-1 mt-0.5">
              {mentor.headline}
            </p>

            <div className="flex items-center gap-2 mt-1.5 text-[11px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
              <span className="flex items-center gap-1">
                <Award className="w-3 h-3" />
                <span>{mentor.teachingExperienceYears}y teaching</span>
              </span>
              <span>•</span>
              <span>{mentor.sessionsCompleted} sessions</span>
            </div>
          </div>
        </div>

        {/* Bio snippet */}
        <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] line-clamp-2 leading-relaxed">
          {mentor.bio}
        </p>

        {/* Subject badges */}
        <div className="flex flex-wrap gap-1.5">
          {mentor.subjects.map((sub) => (
            <span
              key={sub}
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border-2 ${getSubjectColor(sub)}`}
            >
              {getSubjectLabel(sub)}
            </span>
          ))}
        </div>

        {/* Key Areas of Expertise */}
        <div className="space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F5A88] dark:text-[#9494A3] block">
            Focus Areas
          </span>
          <div className="flex flex-wrap gap-1">
            {mentor.areasOfExpertise.slice(0, 2).map((exp, i) => (
              <span
                key={i}
                className="text-[11px] font-medium bg-[#F7F5FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#E2E0F0] px-2 py-0.5 rounded-lg truncate max-w-full"
              >
                {exp}
              </span>
            ))}
            {mentor.areasOfExpertise.length > 2 && (
              <span className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] px-1 py-0.5 tabular-nums">
                +{mentor.areasOfExpertise.length - 2} more
              </span>
            )}
          </div>
        </div>

        {/* Availability & Cadence */}
        <div className="pt-2 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center justify-between text-[11px] text-[#48436E] dark:text-[#B8B8C6]">
          <div className="flex items-center gap-1">
            <Calendar className="w-3 h-3 text-[#5F5A88] dark:text-[#9494A3]" />
            <span className="truncate max-w-[140px]">
              {mentor.availability.days.slice(0, 2).join(', ')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 tabular-nums">
            {mentor.acceptingNewMentees ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-bold">
                Available ({Math.max(0, mentor.maxMentees - mentor.activeMenteesCount)} spots)
              </span>
            ) : (
              <span className="text-[#5F5A88] dark:text-[#9494A3] font-medium">Roster full</span>
            )}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-3.5 mt-3.5 border-t-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center gap-2">
        <Button
          id={`btn-view-mentor-${mentor.id}`}
          variant="outline"
          size="sm"
          className="flex-1 text-xs"
          onClick={() => onViewProfile(mentor)}
        >
          View Profile
        </Button>

        <Button
          id={`btn-request-mentor-${mentor.id}`}
          variant="primary"
          size="sm"
          disabled={!mentor.acceptingNewMentees}
          className="flex-1 text-xs flex items-center justify-center gap-1"
          onClick={() => onRequest(mentor)}
        >
          <span>Request</span>
          <ArrowRight className="w-3 h-3" />
        </Button>
      </div>
    </Card>
  );
};
