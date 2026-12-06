import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  Settings as SettingsIcon,
  Flame,
  Zap,
  Award,
  BookOpen,
  Calendar,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Bot,
  Filter,
  Upload,
  Camera,
  Shield,
  Bell,
  Eye,
  Sliders,
  Sparkles,
  Layers,
  ArrowUpRight,
  TrendingUp,
  Clock,
  Lock,
  Download,
  FileText,
  Scale,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Bookmark,
  Trash2,
  Palette,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AuthClient } from '../../services/authClient';
import { AiToolsClient } from '../../services/aiToolsClient';
import { GamificationClient, GamificationSummaryResponse } from '../../services/gamificationClient';
import {
  UserProfile,
  UserGamification,
  UserSettings,
  UserStatistics,
  MistakeRecord,
  XPTransaction,
  SubjectId,
  SavedNote,
  SavedFlashcard,
  calculateLevelFromXp,
} from '../../types/auth';
import { Card } from '../ui/Card';
import { FormattedMathText } from '../common/FormattedMathText';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';
import { XPIndicator, StreakIndicator } from '../ui/GamificationIndicators';

interface ProfileViewProps {
  onOpenCopilotWithContext: (context: string) => void;
  initialTab?: 'analytics' | 'settings' | 'mistakes' | 'xp_trail' | 'library';
  initialSettingsSection?: 'account' | 'appearance' | 'learning' | 'notifications' | 'privacy';
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  onOpenCopilotWithContext,
  initialTab = 'analytics',
  initialSettingsSection = 'account',
}) => {
  const { user, profile, gamification, settings, updateProfile, updateSettings, uploadAvatar, refreshUserData, signOut } =
    useAuth();

  const [activeTab, setActiveTab] = useState<'analytics' | 'settings' | 'mistakes' | 'xp_trail' | 'library'>(
    initialTab
  );
  const [stats, setStats] = useState<UserStatistics | null>(null);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [xpTransactions, setXpTransactions] = useState<XPTransaction[]>([]);
  const [savedNotes, setSavedNotes] = useState<SavedNote[]>([]);
  const [savedFlashcards, setSavedFlashcards] = useState<SavedFlashcard[]>([]);
  const [gamSummary, setGamSummary] = useState<GamificationSummaryResponse | null>(null);
  const [mistakeFilter, setMistakeFilter] = useState<string>('all');
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);

  // Settings tab sub-section
  const [settingsSection, setSettingsSection] = useState<
    'account' | 'appearance' | 'learning' | 'notifications' | 'privacy'
  >(initialSettingsSection);

  // Form states for profile editing
  const [displayName, setDisplayName] = useState<string>(profile?.displayName || profile?.fullName || '');
  const [educationLevel, setEducationLevel] = useState<string>(profile?.educationLevel || '');
  const [targetExam, setTargetExam] = useState<string>(profile?.targetExam || '');
  const [targetScore, setTargetScore] = useState<string>(profile?.targetScore || '');
  const [examDate, setExamDate] = useState<string>(profile?.examDate || '');
  const [preferredStudyTime, setPreferredStudyTime] = useState<number>(
    profile?.preferredStudyTimeMinutes || 45
  );
  const [bio, setBio] = useState<string>(profile?.bio || '');
  const [institution, setInstitution] = useState<string>(profile?.institution || '');

  // Form states for settings
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(settings?.theme || 'system');
  const [notifications, setNotifications] = useState(
    settings?.notifications || {
      studyReminders: true,
      streakAlerts: true,
      achievementAlerts: true,
      mentorAlerts: true,
      copilotAlerts: true,
    }
  );
  const [privacy, setPrivacy] = useState<{
    profileVisibility: 'public' | 'cohort' | 'private';
    leaderboardVisibility: boolean;
    analyticsSharing: boolean;
  }>(
    settings?.privacy || {
      profileVisibility: 'public',
      leaderboardVisibility: true,
      analyticsSharing: true,
    }
  );
  const [learningPreferences, setLearningPreferences] = useState<{
    socraticGuidanceLevel: 'medium' | 'high' | 'low';
    showDetailedDerivations: boolean;
    timerVisible: boolean;
    soundEffects: boolean;
    preferredDifficulty?: 'beginner' | 'intermediate' | 'advanced';
  }>(
    settings?.learningPreferences || {
      socraticGuidanceLevel: 'high',
      showDetailedDerivations: true,
      timerVisible: true,
      soundEffects: true,
      preferredDifficulty: 'intermediate',
    }
  );

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load backend stats, personal library, and history
  useEffect(() => {
    async function loadData() {
      setIsLoadingData(true);
      try {
        const [statsRes, mistakesRes, xpRes, notesRes, cardsRes, gamRes] = await Promise.allSettled([
          AuthClient.getUserStatistics(),
          AuthClient.getMistakes(mistakeFilter),
          AuthClient.getXpHistory(),
          AiToolsClient.listSavedNotes(),
          AiToolsClient.listSavedFlashcards(),
          GamificationClient.getSummary(),
        ]);
        if (statsRes.status === 'fulfilled') setStats(statsRes.value);
        if (mistakesRes.status === 'fulfilled') {
          setMistakes(Array.isArray(mistakesRes.value) ? mistakesRes.value : []);
        }
        if (xpRes.status === 'fulfilled') {
          setXpTransactions(Array.isArray(xpRes.value) ? xpRes.value : []);
        }
        if (notesRes.status === 'fulfilled') setSavedNotes(notesRes.value);
        if (cardsRes.status === 'fulfilled') setSavedFlashcards(cardsRes.value);
        if (gamRes.status === 'fulfilled') setGamSummary(gamRes.value);
      } catch (err) {
        console.error('Failed to load user analytics', err);
      } finally {
        setIsLoadingData(false);
      }
    }
    loadData();
  }, [mistakeFilter]);

  // Sync state if profile changes
  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || profile.fullName || '');
      setEducationLevel(profile.educationLevel || '');
      setTargetExam(profile.targetExam || '');
      setTargetScore(profile.targetScore || '');
      setExamDate(profile.examDate || '');
      setPreferredStudyTime(profile.preferredStudyTimeMinutes || 45);
      setBio(profile.bio || '');
      setInstitution(profile.institution || '');
    }
  }, [profile]);

  useEffect(() => {
    if (settings) {
      setTheme(settings.theme);
      setNotifications(settings.notifications);
      setPrivacy(settings.privacy);
      setLearningPreferences(settings.learningPreferences);
    }
  }, [settings]);

  // Avatar Upload with validation (Max 2MB, PNG/JPEG/WEBP)
  const handleAvatarFile = (file: File) => {
    setAvatarError(null);
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setAvatarError('Invalid format. Please upload PNG, JPEG, or WebP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setAvatarError(`File size (${(file.size / (1024 * 1024)).toFixed(2)}MB) exceeds 2MB limit.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUri = e.target?.result as string;
      if (dataUri) {
        try {
          await uploadAvatar(dataUri);
          setSaveSuccessMsg('Profile image updated successfully.');
          setTimeout(() => setSaveSuccessMsg(null), 3000);
        } catch (err: any) {
          setAvatarError(err.message || 'Failed to upload photo.');
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportData = () => {
    const exportBundle = {
      exportedAt: new Date().toISOString(),
      student: {
        id: user?.id,
        email: user?.email,
      },
      profile,
      gamification,
      settings,
      statistics: stats,
      mistakes,
      xpTransactions,
    };
    const blob = new Blob([JSON.stringify(exportBundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `learnco-student-portfolio-${user?.id || 'export'}-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateProfile({
        displayName,
        fullName: displayName,
        educationLevel,
        targetExam,
        targetScore,
        examDate,
        preferredStudyTimeMinutes: preferredStudyTime,
        bio,
        institution,
      });

      await updateSettings({
        theme,
        notifications,
        privacy,
        learningPreferences,
      });

      setSaveSuccessMsg('Profile and settings updated successfully.');
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error('Failed to save profile', err);
    } finally {
      setIsSaving(false);
    }
  };

  const levelInfo = calculateLevelFromXp(gamification?.xp || 0);

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Top Profile Header Card */}
      <Card variant="elevated" padding="lg" className="relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {/* Avatar with Upload Hover Trigger */}
            <div className="relative group">
              <Avatar
                src={profile?.avatarUrl}
                name={profile?.displayName || profile?.fullName || 'Scholar'}
                size="xl"
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] object-cover"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 bg-[#191536] dark:bg-[#0B0B10] rounded-2xl flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-[10px] font-bold gap-1 border border-[#6C5CE7] dark:border-[#CCFF00]"
                title="Upload Profile Picture"
              >
                <Camera className="w-5 h-5" />
                <span>Change</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAvatarFile(file);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-[#191536] dark:text-[#FFFFFF] font-display">
                  {profile?.displayName || profile?.fullName || 'Learn.co Scholar'}
                </h1>
                <Badge variant="primary" size="sm">
                  {profile?.role ? profile.role.toUpperCase() : 'STUDENT'}
                </Badge>
                <span className="text-[11px] font-mono text-[#5F5A88] dark:text-[#9494A3]">
                  ID: {profile?.userId || profile?.id || 'guest'}
                </span>
              </div>

              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                {profile?.email} • Joined {profile?.joinedDate || 'August 2026'}
              </p>

              {profile?.institution && (
                <p className="text-xs text-[#6C5CE7] dark:text-[#CCFF00] font-semibold">
                  {profile.institution} • {profile.educationLevel}
                </p>
              )}

              {/* Protected Attributes Note */}
              <div className="flex items-center gap-1.5 text-[11px] text-[#48436E] dark:text-[#B8B8C6] pt-0.5">
                <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Verified Server-Authoritative Profile</span>
              </div>
            </div>
          </div>

          {/* Gamification Indicators */}
          <div className="flex items-center gap-3 self-stretch md:self-auto justify-between md:justify-end">
            <XPIndicator xp={gamification?.xp || 0} />
            <StreakIndicator streak={gamification?.currentStreak || 0} />
          </div>
        </div>

        {avatarError && (
          <div className="mt-4 p-3 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] text-xs font-semibold text-rose-800 dark:text-rose-200">
            {avatarError}
          </div>
        )}

        {saveSuccessMsg && (
          <div className="mt-4 p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}
      </Card>

      {/* Main Tab Navigation */}
      <div className="flex border-b-2 border-[#E4E2F2] dark:border-[#2A2A36] space-x-1 sm:space-x-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'analytics'
              ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
              : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Performance & Analytics</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'settings'
              ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
              : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
          }`}
        >
          <SettingsIcon className="w-4 h-4" />
          <span>Settings & Preferences</span>
        </button>

        <button
          onClick={() => setActiveTab('mistakes')}
          className={`py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'mistakes'
              ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
              : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
          <span className="tabular-nums">Mistake Notebook ({mistakes?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('xp_trail')}
          className={`py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'xp_trail'
              ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
              : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>XP & Streak Audit</span>
        </button>

        <button
          onClick={() => setActiveTab('library')}
          className={`py-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'library'
              ? 'border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
              : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span className="tabular-nums">Personal Library ({savedNotes.length + savedFlashcards.length})</span>
        </button>
      </div>

      {/* TAB 1: PERFORMANCE & ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card variant="bordered" padding="md" className="space-y-1">
              <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider block">
                Accuracy Rate
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
                  {stats?.accuracyPercentage ?? 0}%
                </span>
                <span className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                  ({stats?.correctAnswers || 0}/{stats?.completedAttempts || 0} verified)
                </span>
              </div>
              <span className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] block pt-1">
                Formula: Correct / Completed × 100
              </span>
            </Card>

            <Card variant="bordered" padding="md" className="space-y-1">
              <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider block">
                Total XP Earned
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
                  {gamification?.xp ?? 0} XP
                </span>
                <span className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                  Level {gamification?.level ?? 1}
                </span>
              </div>
              <span className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] block pt-1 tabular-nums">
                {levelInfo.xpRemainingToNextLevel} XP to Level {levelInfo.level + 1}
              </span>
            </Card>

            <Card variant="bordered" padding="md" className="space-y-1">
              <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider block">
                Daily Streak
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-orange-600 dark:text-orange-400 flex items-center gap-1 tabular-nums">
                  <Flame className="w-5 h-5 fill-orange-500 text-orange-500" />
                  {gamification?.currentStreak ?? 0}d
                </span>
                <span className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                  Max: {gamification?.longestStreak ?? 0}d
                </span>
              </div>
              <span className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] block pt-1 truncate">
                Timezone: {profile?.timezone || 'America/New_York'}
              </span>
            </Card>

            <Card variant="bordered" padding="md" className="space-y-1">
              <span className="text-[11px] font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider block">
                Study Time This Week
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                  {profile?.studyTimeMinutesThisWeek ?? 0}m
                </span>
                <span className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                  Target: {profile?.preferredStudyTimeMinutes || 30}m/d
                </span>
              </div>
              <span className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] block pt-1">
                {(profile?.studyTimeMinutesThisWeek ?? 0) > 0 ? 'On track for weekly goal' : 'Start first session today'}
              </span>
            </Card>
          </div>

          {/* Level Progression Card */}
          <Card variant="elevated" padding="md" className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FFF0C7] dark:bg-[#2F2107] border border-[#E6B84D] dark:border-[#996B15] text-amber-800 dark:text-amber-300 flex items-center justify-center font-black text-xs tabular-nums">
                  {levelInfo.level}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                    Scholar Progression (Level {levelInfo.level})
                  </h4>
                  <p className="text-[11px] text-[#5F5A88] dark:text-[#9494A3]">
                    Level Formula: <code>Level = ⌊√(XP / 25)⌋ + 1</code>
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
                {levelInfo.progressPercent}% to Level {levelInfo.level + 1}
              </span>
            </div>

            <div className="w-full h-3 rounded-md bg-[#ECECF6] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] overflow-hidden">
              <div
                className="h-full bg-[#6C5CE7] dark:bg-[#CCFF00] transition-all duration-500"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>

            <div className="flex justify-between text-[11px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
              <span>Current Level Base: {levelInfo.currentLevelMinXp} XP</span>
              <span>Next Level Unlock: {levelInfo.nextLevelMinXp} XP</span>
            </div>
          </Card>

          {/* Subject Mastery Performance Breakdown */}
          <Card variant="elevated" padding="lg" className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                Subject Accuracy & Question Distribution
              </h3>
              <Badge variant="default" size="sm">
                Live Data
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { name: 'Mathematics', key: 'math', icon: '📐' },
                { name: 'Computer Science', key: 'cs', icon: '💻' },
                { name: 'Physics', key: 'physics', icon: '⚡' },
                { name: 'Chemistry', key: 'chemistry', icon: '🧪' },
                { name: 'Biology', key: 'biology', icon: '🧬' },
                { name: 'English', key: 'english', icon: '📚' },
                { name: 'Data Science', key: 'data_science', icon: '🤖' },
              ].map((sub) => {
                const subStats = stats?.subjectBreakdown?.[sub.key as SubjectId] || {
                  attempted: 0,
                  correct: 0,
                  accuracy: 0,
                };
                return (
                  <div
                    key={sub.key}
                    className="p-3.5 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5">
                        <span>{sub.icon}</span>
                        <span>{sub.name}</span>
                      </span>
                      <span className="text-xs font-black text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
                        {subStats.accuracy}%
                      </span>
                    </div>

                    <div className="w-full h-2 rounded-sm bg-[#ECECF6] dark:bg-[#101017] overflow-hidden">
                      <div
                        className="h-full bg-[#6C5CE7] dark:bg-[#CCFF00]"
                        style={{ width: `${subStats.accuracy}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-[10px] text-[#5F5A88] dark:text-[#9494A3] tabular-nums">
                      <span>{subStats.correct} correct</span>
                      <span>{subStats.attempted} attempts</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: SETTINGS & PREFERENCES */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Settings Sub-navigation */}
          <Card variant="elevated" padding="sm" className="space-y-1 h-fit">
            {[
              { id: 'account', label: 'Account & Identity', icon: User },
              { id: 'appearance', label: 'Appearance & Theme', icon: Sliders },
              { id: 'learning', label: 'Curriculum & Goals', icon: BookOpen },
              { id: 'notifications', label: 'Notifications', icon: Bell },
              { id: 'privacy', label: 'Privacy & Visibility', icon: Eye },
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = settingsSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSettingsSection(item.id as any)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-2.5 cursor-pointer border ${
                    isSelected
                      ? 'bg-[#EDEDF8] dark:bg-[#22222B] border-[#6C5CE7] dark:border-[#CCFF00] text-[#6C5CE7] dark:text-[#CCFF00]'
                      : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#F0F0F9] dark:hover:bg-[#1B1B22]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="pt-2 border-t border-[#E4E2F2] dark:border-[#2A2A36] mt-2">
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs text-rose-600 dark:text-rose-400 justify-start"
                onClick={signOut}
              >
                Sign Out of Session
              </Button>
            </div>
          </Card>

          {/* Settings Content Area */}
          <div className="md:col-span-3">
            <Card variant="elevated" padding="lg">
              <form onSubmit={handleSaveProfile} className="space-y-6">
                {/* SECTION: ACCOUNT & IDENTITY */}
                {settingsSection === 'account' && (
                  <div className="space-y-4 animate-in fade-in">
                    <div className="border-b border-[#E4E2F2] dark:border-[#2A2A36] pb-3">
                      <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                        Personal & Account Information
                      </h3>
                      <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                        Update your public display identity and verified academic affiliations.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0]">
                          Display Name
                        </label>
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0] flex items-center justify-between">
                          <span>Email Address</span>
                          <span className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" /> Read-Only
                          </span>
                        </label>
                        <input
                          type="email"
                          disabled
                          value={profile?.email || ''}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#ECECF6] dark:bg-[#101017] text-[#5F5A88] dark:text-[#9494A3] cursor-not-allowed"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0]">
                          Institution / Organization
                        </label>
                        <input
                          type="text"
                          value={institution}
                          onChange={(e) => setInstitution(e.target.value)}
                          placeholder="e.g. Institute of Applied Sciences"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0]">
                          Timezone
                        </label>
                        <input
                          type="text"
                          value={profile?.timezone || 'America/New_York'}
                          disabled
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#ECECF6] dark:bg-[#101017] text-[#5F5A88] dark:text-[#9494A3] cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0]">
                        Bio & Research Focus
                      </label>
                      <textarea
                        rows={3}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="Share your learning focus or research areas..."
                        className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                      />
                    </div>
                  </div>
                )}

                {/* SECTION: APPEARANCE */}
                {settingsSection === 'appearance' && (
                  <div className="space-y-4 animate-in fade-in">
                    <div className="border-b border-[#E4E2F2] dark:border-[#2A2A36] pb-3">
                      <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                        Appearance & Interface Theme
                      </h3>
                      <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                        Choose your interface visual scheme for dark room and focused study sessions.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { id: 'light', label: 'Light Mode', desc: 'Crisp high-contrast day palette' },
                        { id: 'dark', label: 'Dark Mode', desc: 'Eye-safe deep obsidian dark mode' },
                        { id: 'system', label: 'System Match', desc: 'Syncs automatically with OS' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTheme(item.id as any)}
                          className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            theme === item.id
                              ? 'border-[#6C5CE7] dark:border-[#CCFF00] bg-[#EDEDF8] dark:bg-[#22222B] text-[#191536] dark:text-[#FFFFFF]'
                              : 'border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#48436E] dark:text-[#B8B8C6] hover:border-[#8C7DF2] dark:hover:border-[#525263]'
                          }`}
                        >
                          <span className="text-xs font-bold block mb-1">{item.label}</span>
                          <span className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] block">{item.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* SECTION: LEARNING & GOALS */}
                {settingsSection === 'learning' && (
                  <div className="space-y-4 animate-in fade-in">
                    <div className="border-b border-[#E4E2F2] dark:border-[#2A2A36] pb-3">
                      <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                        Curriculum & Examination Benchmarks
                      </h3>
                      <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                        Configure target exams, academic milestone dates, and study intensity.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0]">
                          Target Examination / Track
                        </label>
                        <input
                          type="text"
                          value={targetExam}
                          onChange={(e) => setTargetExam(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0]">
                          Target Score / Mastery Benchmark
                        </label>
                        <input
                          type="text"
                          value={targetScore}
                          onChange={(e) => setTargetScore(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0]">
                          Target Exam Date
                        </label>
                        <input
                          type="date"
                          value={examDate}
                          onChange={(e) => setExamDate(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF] focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0]">
                          Daily Study Session (Minutes)
                        </label>
                        <input
                          type="number"
                          min={15}
                          max={180}
                          step={15}
                          value={preferredStudyTime}
                          onChange={(e) => setPreferredStudyTime(Number(e.target.value))}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF] tabular-nums focus:outline-none focus:border-[#6C5CE7] dark:focus:border-[#CCFF00]"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-2">
                      <label className="text-xs font-semibold text-[#191536] dark:text-[#E2E0F0] block">
                        Preferred AI Explanation Difficulty
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() =>
                              setLearningPreferences({ ...learningPreferences, preferredDifficulty: lvl })
                            }
                            className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold capitalize border transition-colors cursor-pointer ${
                              (learningPreferences.preferredDifficulty || 'intermediate') === lvl
                                ? 'bg-[#6C5CE7] border-[#4737C9] text-white dark:bg-[#CCFF00] dark:border-[#99BF00] dark:text-[#0B0B10]'
                                : 'bg-[#F0F0F9] dark:bg-[#1B1B22] border-[#E4E2F2] dark:border-[#2A2A36] text-[#48436E] dark:text-[#B8B8C6]'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION: NOTIFICATIONS */}
                {settingsSection === 'notifications' && (
                  <div className="space-y-4 animate-in fade-in">
                    <div className="border-b border-[#E4E2F2] dark:border-[#2A2A36] pb-3">
                      <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                        Study Reminders & Streak Alerts
                      </h3>
                      <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                        Control real-time notifications for daily practice limits and streak preservation.
                      </p>
                    </div>

                    <div className="space-y-3">
                      {[
                        {
                          key: 'studyReminders',
                          title: 'Daily Study Reminders',
                          desc: 'Receive alerts when your daily study session is scheduled.',
                        },
                        {
                          key: 'streakAlerts',
                          title: 'Streak Freeze & Danger Warnings',
                          desc: 'Notify when your streak is within 4 hours of expiry.',
                        },
                        {
                          key: 'achievementAlerts',
                          title: 'Milestone & Level-Up Celebrations',
                          desc: 'Receive badges and level achievements in real-time.',
                        },
                        {
                          key: 'copilotAlerts',
                          title: 'Copilot Socratic Suggestions',
                          desc: 'Proactive diagnostic tips when struggling on weak concepts.',
                        },
                      ].map((item) => {
                        const isChecked = (notifications as any)[item.key];
                        return (
                          <label
                            key={item.key}
                            className="p-3.5 rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] flex items-center justify-between cursor-pointer"
                          >
                            <div className="space-y-0.5 pr-4">
                              <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF] block">
                                {item.title}
                              </span>
                              <span className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] block">{item.desc}</span>
                            </div>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) =>
                                setNotifications({ ...notifications, [item.key]: e.target.checked })
                              }
                              className="w-4 h-4 accent-[#6C5CE7] dark:accent-[#CCFF00] rounded-sm cursor-pointer shrink-0"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* SECTION: PRIVACY, POLICY & PLATFORM RULES */}
                {settingsSection === 'privacy' && (
                  <div className="space-y-6 animate-in fade-in">
                    {/* Header */}
                    <div className="border-b border-[#E4E2F2] dark:border-[#2A2A36] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] flex items-center gap-2">
                          <ShieldCheck className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                          <span>Privacy Governance, Policy & Student Rules</span>
                        </h3>
                        <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                          Complete transparent specification of student data rights, academic honor code, and system rules.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleExportData}
                        className="px-3 py-1.5 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] hover:bg-[#EDEDF8] dark:hover:bg-[#23232C] border border-[#E4E2F2] dark:border-[#2A2A36] text-[#191536] dark:text-[#FFFFFF] font-bold text-xs flex items-center gap-1.5 transition-colors self-start sm:self-auto cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                        <span>Export My Data (.json)</span>
                      </button>
                    </div>

                    {/* Granular Visibility & Privacy Controls */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider">
                        1. Granular Visibility Controls
                      </h4>

                      {/* Profile Visibility Tier */}
                      <div className="p-3.5 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                            Profile Visibility Mode
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#EDEDF8] dark:bg-[#1A2107] border border-[#A99DF5] dark:border-[#6A8500] text-[#6C5CE7] dark:text-[#CCFF00] font-bold uppercase">
                            {privacy.profileVisibility}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6]">
                          Controls whether cohort peers can view your badges, solved diagnostics, and STEM trajectory.
                        </p>
                        <div className="grid grid-cols-3 gap-2 pt-1">
                          {(['public', 'cohort', 'private'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setPrivacy({ ...privacy, profileVisibility: mode })}
                              className={`py-1.5 px-2.5 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer border ${
                                privacy.profileVisibility === mode
                                  ? 'bg-[#6C5CE7] border-[#4737C9] text-white dark:bg-[#CCFF00] dark:border-[#99BF00] dark:text-[#0B0B10]'
                                  : 'bg-[#FFFFFF] dark:bg-[#141419] text-[#48436E] dark:text-[#B8B8C6] border-[#E4E2F2] dark:border-[#2A2A36] hover:border-[#8C7DF2]'
                              }`}
                            >
                              {mode === 'private' ? 'Anonymous' : mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Public Leaderboard Toggle */}
                      <label className="p-3.5 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] flex items-center justify-between cursor-pointer">
                        <div className="space-y-0.5 pr-4">
                          <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF] block">
                            Public Leaderboard Enrollment & Standings
                          </span>
                          <span className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] block">
                            When enabled, your rank, verified streak days, and XP appear on the cohort leaderboard. Disabling will mask your name as &quot;Anonymous Scholar&quot; while maintaining your private progression.
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={privacy.leaderboardVisibility}
                          onChange={(e) =>
                            setPrivacy({ ...privacy, leaderboardVisibility: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#6C5CE7] dark:accent-[#CCFF00] rounded-sm cursor-pointer shrink-0"
                        />
                      </label>

                      {/* Diagnostic Analytics Sharing */}
                      <label className="p-3.5 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] flex items-center justify-between cursor-pointer">
                        <div className="space-y-0.5 pr-4">
                          <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF] block">
                            Diagnostic Mistake History Sharing for Socratic Calibration
                          </span>
                          <span className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] block">
                            Permits the Socratic AI tutor to inspect prior incorrect attempts to construct targeted derivation hints without revealing final answers.
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={privacy.analyticsSharing}
                          onChange={(e) =>
                            setPrivacy({ ...privacy, analyticsSharing: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#6C5CE7] dark:accent-[#CCFF00] rounded-sm cursor-pointer shrink-0"
                        />
                      </label>
                    </div>

                    {/* Official Privacy Policy Standards */}
                    <div className="space-y-3 pt-2">
                      <h4 className="text-xs font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />
                        <span>2. Official Student Privacy Policy & Data Guarantees</span>
                      </h4>

                      <div className="space-y-2.5">
                        <div className="p-3.5 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-[#DDF7ED] dark:bg-[#0D2E23] text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                              Zero Commercial Data Brokering Guarantee
                            </span>
                          </div>
                          <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                            Learn.co never sells, licenses, rents, or monetizes student email addresses, problem attempt histories, or study session audio. All telemetry is strictly utilized for diagnostic concept derivation and personalized pedagogical remediation.
                          </p>
                        </div>

                        <div className="p-3.5 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-[#EDEDF8] dark:bg-[#1A2107] text-[#6C5CE7] dark:text-[#CCFF00] font-bold text-xs">
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                              AI Query Isolation & Secure Proxying
                            </span>
                          </div>
                          <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                            Interactions with Google Gemini AI models are strictly executed via secure server-side proxy routes. No client-side API keys or user session tokens are exposed to third-party scripts. Raw prompts do not feed public training sets.
                          </p>
                        </div>

                        <div className="p-3.5 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-[#E2EEFF] dark:bg-[#0F243D] text-sky-700 dark:text-sky-300 font-bold text-xs">
                              <Scale className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                              FERPA & COPPA Educational Alignment
                            </span>
                          </div>
                          <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                            Educational progress metrics, question logs, and focus session records are encrypted at rest and in transit. Students and educational mentors retain the right to audit, export, or permanently purge their data records at any time.
                          </p>
                        </div>

                        <div className="p-3.5 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-[#FFF0C7] dark:bg-[#2F2107] text-amber-800 dark:text-amber-300 font-bold text-xs">
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                              Zero-Knowledge Password Security & Cookie Discipline
                            </span>
                          </div>
                          <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                            User passwords are automatically hashed with HMAC-SHA256 and salted. Plaintext passwords are never stored or logged. Local storage is strictly reserved for session continuity and active streak caching—never for ad tracking.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Academic Code of Conduct & System Rules */}
                    <div className="space-y-3 pt-2">
                      <h4 className="text-xs font-bold text-[#5F5A88] dark:text-[#9494A3] uppercase tracking-wider flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5 text-amber-500" />
                        <span>3. Platform Rules & Academic Code of Conduct</span>
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {[
                          {
                            title: '⚖️ Rule 1: Authentic Derivations',
                            body: 'All practice submissions must reflect genuine student problem-solving. Automated scripts, scrapers, or bot solvers are strictly prohibited and trigger automatic streak resets.',
                          },
                          {
                            title: '🎯 Rule 2: 25-Questions Daily Limit',
                            body: 'Learn.co enforces a strict 25 question/day quota to eliminate cognitive fatigue and prioritize deep concept retention over superficial volume grinding.',
                          },
                          {
                            title: '🧠 Rule 3: Spaced Retrieval Invariant',
                            body: 'Logged errors are queued into the Mistake Notebook and automatically resurfaced on Ebbinghaus intervals (Day 3, 7, 14, 30) for verified neurological consolidation.',
                          },
                          {
                            title: '🤝 Rule 4: Mentorship & Cohort Respect',
                            body: 'Peer interactions, study room communications, and shared creator materials must adhere to collegial academic decorum and constructive collaboration.',
                          },
                          {
                            title: '🔒 Rule 5: Credential Isolation & Secure Sign-In',
                            body: 'Upon sign-in, user credentials and email accounts are securely persisted to the authenticated backend database. Each scholar is enrolled in the cohort leaderboard with protected ranking records.',
                          },
                          {
                            title: '🤖 Rule 6: Socratic AI Tutoring Integrity',
                            body: 'The Socratic AI Copilot is bound to first-principles guidance. It generates pedagogical hints and conceptual scaffolding rather than leaking raw exam solutions without derivation.',
                          },
                          {
                            title: '📦 Rule 7: Data Portability & Complete Erasure',
                            body: 'Scholars maintain unconditional sovereignty over their academic data. You can download a complete JSON telemetry export at any time or request immediate permanent account purge.',
                          },
                          {
                            title: '🏅 Rule 8: Fair Play in 30-Tier Leaderboard',
                            body: 'Streak days and XP advancement must be earned through verified daily diagnostic sessions. Weekly division resets ensure dynamic, meritocratic progression across all 30 sub-stages.',
                          },
                        ].map((rule) => (
                          <div
                            key={rule.title}
                            className="p-3.5 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] space-y-1"
                          >
                            <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF] flex items-center gap-1.5">
                              <span>{rule.title}</span>
                            </span>
                            <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                              {rule.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Save Button */}
                <div className="pt-4 border-t border-[#E4E2F2] dark:border-[#2A2A36] flex items-center justify-between">
                  <span className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
                    Changes are automatically verified and synced to server.
                  </span>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={isSaving}
                    rightIcon={<CheckCircle2 className="w-4 h-4" />}
                  >
                    {isSaving ? 'Saving...' : 'Save Settings'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: MISTAKE NOTEBOOK */}
      {activeTab === 'mistakes' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#FFFFFF] dark:bg-[#141419] p-4 rounded-2xl border border-[#E4E2F2] dark:border-[#2A2A36]">
            <div>
              <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                Active Mistake Notebook ({mistakes?.length || 0})
              </h3>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                Questions answered incorrectly in diagnostic practice. Re-test to clear misconceptions.
              </p>
            </div>

            {/* Subject Filter Chips */}
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'math', 'cs', 'physics', 'chemistry', 'biology', 'english', 'data_science'] as const).map((sub) => (
                <button
                  key={sub}
                  onClick={() => setMistakeFilter(sub)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer border ${
                    mistakeFilter === sub
                      ? 'bg-[#6C5CE7] border-[#4737C9] text-white dark:bg-[#CCFF00] dark:border-[#99BF00] dark:text-[#0B0B10]'
                      : 'bg-[#F0F0F9] dark:bg-[#1B1B22] border-[#E4E2F2] dark:border-[#2A2A36] text-[#48436E] dark:text-[#B8B8C6] hover:border-[#8C7DF2]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>

          {(mistakes?.length || 0) === 0 ? (
            <Card variant="bordered" padding="lg" className="text-center py-12 space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h4 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                Mistake Notebook is Clear!
              </h4>
              <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] max-w-sm mx-auto">
                No unresolved mistakes recorded for this filter. High-accuracy mastery maintained.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {mistakes.map((mistake) => (
                <Card key={mistake.id} variant="elevated" padding="md" className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Badge variant={mistake.subjectId} size="sm">
                        {mistake.subjectId.toUpperCase()}
                      </Badge>
                      <span className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                        {mistake.topicId}
                      </span>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      leftIcon={<Bot className="w-3.5 h-3.5 text-[#6C5CE7] dark:text-[#CCFF00]" />}
                      className="text-xs text-[#6C5CE7] dark:text-[#CCFF00]"
                      onClick={() =>
                        onOpenCopilotWithContext(
                          `Let's analyze my mistake on this question: "${mistake.questionText}". My answer was "${mistake.userAnswer}", but the correct answer is "${mistake.correctAnswer}". Guide me through where my reasoning broke down.`
                        )
                      }
                    >
                      Ask Copilot
                    </Button>
                  </div>

                  <div className="text-xs sm:text-sm font-semibold text-[#191536] dark:text-[#FFFFFF]">
                    <FormattedMathText text={mistake.questionText} preferNormalText />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] border border-[#E86D72] dark:border-[#8F2833] text-rose-900 dark:text-rose-200">
                      <strong className="block text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400">
                        Your Submitted Answer
                      </strong>
                      <FormattedMathText text={String(mistake.userAnswer)} inline preferNormalText />
                    </div>

                    <div className="p-3 rounded-xl bg-[#DDF7ED] dark:bg-[#0D2E23] border border-[#34B88A] dark:border-[#1E6F54] text-emerald-900 dark:text-emerald-200">
                      <strong className="block text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                        Authoritative Correct Answer
                      </strong>
                      <FormattedMathText text={String(mistake.correctAnswer)} inline preferNormalText />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] text-xs text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
                    <strong className="block text-[10px] uppercase font-bold text-[#5F5A88] dark:text-[#9494A3] mb-0.5">
                      Analytical Explanation:
                    </strong>
                    <FormattedMathText text={mistake.explanation} preferNormalText />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: XP & AUDIT TRAIL */}
      {activeTab === 'xp_trail' && (
        <div className="space-y-4">
          <Card variant="elevated" padding="md" className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E2F2] dark:border-[#2A2A36] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#191536] dark:text-[#FFFFFF]">
                  Server Authoritative XP Ledger
                </h3>
                <p className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                  Every XP credit is cryptographically verified server-side (+5 XP per correct question).
                </p>
              </div>
              <Badge variant="primary" size="sm">
                Audited & Immutable
              </Badge>
            </div>

            <div className="space-y-2">
              {(xpTransactions?.length || 0) === 0 ? (
                <p className="text-xs text-[#5F5A88] dark:text-[#9494A3] py-4 text-center">No XP transactions logged yet.</p>
              ) : (
                (xpTransactions || []).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#191536] dark:text-[#FFFFFF]">
                          {tx.reason === 'QUESTION_CORRECT'
                            ? 'Diagnostic Question Solved'
                            : tx.reason === 'INITIAL_BONUS'
                            ? 'Welcome Orientation Credit'
                            : tx.reason}
                        </span>
                        <span className="text-[10px] font-mono text-[#5F5A88] dark:text-[#9494A3]">ID: {tx.id}</span>
                      </div>
                      <span className="text-[11px] text-[#5F5A88] dark:text-[#9494A3] block">
                        {new Date(tx.timestamp).toLocaleString()}
                      </span>
                    </div>

                    <span className="text-sm font-black text-amber-600 dark:text-amber-400 flex items-center gap-1 tabular-nums">
                      <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      +{tx.amount} XP
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: PERSONAL LIBRARY, AVATARS & STUDY THEMES */}
      {activeTab === 'library' && (
        <div className="space-y-6">
          {gamSummary && (
            <Card variant="elevated" padding="md" className="space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#E4E2F2] dark:border-[#2A2A36] pb-3">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                  <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
                    Unlocked Scholar Avatars & Study Themes
                  </h3>
                </div>
                <span className="text-xs font-mono text-[#5F5A88] dark:text-[#9494A3]">
                  Lv {gamSummary.gamification.level}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] uppercase tracking-wider">
                    Avatars
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {gamSummary.avatars.map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        disabled={!av.unlocked}
                        onClick={async () => {
                          await GamificationClient.selectAvatar(av.id);
                          const updated = await GamificationClient.getSummary();
                          setGamSummary(updated);
                          await refreshUserData();
                          setSaveSuccessMsg(`Equipped avatar: ${av.name}`);
                        }}
                        className={`min-h-[48px] p-2.5 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                          av.selected
                            ? 'border-[#6C5CE7] dark:border-[#CCFF00] bg-[#EDEDF8] dark:bg-[#22222B]'
                            : av.unlocked
                            ? 'border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] cursor-pointer hover:border-[#6C5CE7]'
                            : 'border-[#E4E2F2] dark:border-[#2A2A36] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <img
                          src={av.avatarUrl}
                          alt={av.name}
                          className="w-7 h-7 rounded-lg shrink-0 bg-white dark:bg-[#141419]"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-[#191536] dark:text-[#FFFFFF] truncate">
                            {av.name}
                          </div>
                          <div className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] truncate">
                            {av.selected ? 'Equipped' : av.unlocked ? av.title : av.unlockRequirement}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#48436E] dark:text-[#B8B8C6] uppercase tracking-wider">
                    Study Themes
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {gamSummary.themes.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        disabled={!th.unlocked}
                        onClick={async () => {
                          await GamificationClient.selectTheme(th.id);
                          const updated = await GamificationClient.getSummary();
                          setGamSummary(updated);
                          await refreshUserData();
                          setSaveSuccessMsg(`Applied study theme: ${th.name}`);
                        }}
                        className={`min-h-[48px] p-2.5 rounded-xl border text-left transition-colors ${
                          th.selected
                            ? 'border-[#6C5CE7] dark:border-[#CCFF00] bg-[#EDEDF8] dark:bg-[#22222B]'
                            : th.unlocked
                            ? 'border-[#E4E2F2] dark:border-[#2A2A36] bg-[#F0F0F9] dark:bg-[#1B1B22] cursor-pointer hover:border-[#6C5CE7]'
                            : 'border-[#E4E2F2] dark:border-[#2A2A36] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: th.previewPrimary }}
                          />
                          <span className="text-xs font-black text-[#191536] dark:text-[#FFFFFF] truncate">
                            {th.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#5F5A88] dark:text-[#9494A3] mt-0.5 truncate">
                          {th.selected ? 'Active' : th.unlocked ? 'Click to apply' : th.unlockRequirement}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Saved Notes */}
          <Card variant="elevated" padding="md" className="space-y-3">
            <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
              Saved Study Notes ({savedNotes.length})
            </h3>
            {savedNotes.length === 0 ? (
              <p className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
                No saved notes yet. Generate and save structured study notes in AI Tools Studio.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedNotes.map((note) => (
                  <div
                    key={note.id}
                    className="p-3.5 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] uppercase text-[#6C5CE7] dark:text-[#CCFF00]">
                          {note.subjectId} · {note.difficulty}
                        </span>
                        <h4 className="text-xs font-black text-[#191536] dark:text-[#FFFFFF] truncate">
                          {note.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await AiToolsClient.deleteNote(note.id);
                          setSavedNotes((prev) => prev.filter((n) => n.id !== note.id));
                        }}
                        aria-label={`Delete note ${note.title}`}
                        className="p-1.5 rounded-lg text-[#5F5A88] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] line-clamp-3">
                      {note.summary || note.markdownNotes}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Saved Flashcards */}
          <Card variant="elevated" padding="md" className="space-y-3">
            <h3 className="text-sm font-black text-[#191536] dark:text-[#FFFFFF]">
              Saved Flashcards ({savedFlashcards.length})
            </h3>
            {savedFlashcards.length === 0 ? (
              <p className="text-xs text-[#5F5A88] dark:text-[#9494A3]">
                No saved flashcards yet. Create cards in Saved Library or save concepts from Knowledge Tree.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedFlashcards.map((card) => (
                  <div
                    key={card.id}
                    className="p-3.5 rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase text-[#6C5CE7] dark:text-[#CCFF00]">
                        {card.subjectId} · Rep {card.repetitions}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await AiToolsClient.deleteFlashcard(card.id);
                          setSavedFlashcards((prev) => prev.filter((c) => c.id !== card.id));
                        }}
                        aria-label={`Delete flashcard ${card.front}`}
                        className="p-1.5 rounded-lg text-[#5F5A88] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-xs font-bold text-[#191536] dark:text-[#FFFFFF]">
                      Q: {card.front}
                    </div>
                    <div className="text-xs text-[#48436E] dark:text-[#B8B8C6]">
                      A: {card.back}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
