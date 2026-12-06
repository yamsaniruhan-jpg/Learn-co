import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Library,
  Target,
  Calendar,
  Sparkles,
  Bot,
  Compass,
  BarChart3,
  Award,
  Trophy,
  ShieldCheck,
  FileCode2,
  ChevronLeft,
  ChevronRight,
  Zap,
  LogIn,
  LogOut,
  User,
  Clock,
  HelpCircle,
  FlaskConical,
  Users,
  TrendingUp,
  Mic,
  RefreshCw,
  ShoppingBag,
  ChevronDown,
  MoreHorizontal,
  Swords,
  Cpu,
  GitBranch,
  BookMarked,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { calculateLevelFromXp } from '../../types/auth';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tabId: string) => void;
  dailyAllowanceRemaining: number;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  action?: () => void;
  color?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  dailyAllowanceRemaining,
}) => {
  const { isAuthenticated, user, profile, gamification, signOut } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const userXp = gamification?.xp ?? 0;
  const levelInfo = calculateLevelFromXp(userXp);
  const isAdmin = user?.role === 'admin' || profile?.role === 'admin';

  // Primary 1-word calm side rail
  const primaryNav: NavItem[] = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'learn', label: 'Learn', icon: BookOpen },
    { id: 'practice', label: 'Practice', icon: Target, badge: dailyAllowanceRemaining > 0 ? dailyAllowanceRemaining : undefined },
    { id: 'copilot', label: 'Doubts', icon: Bot },
    { id: 'ami', label: 'AMI AI', icon: Sparkles, badge: 'LIVE' },
  ];

  const secondaryNav: NavItem[] = [
    { id: 'ai-tools', label: 'AI Tools', icon: Cpu, badge: '6' },
    { id: 'knowledge-tree', label: 'Knowledge Tree', icon: GitBranch },
    { id: 'create', label: 'Create', icon: Sparkles },
    { id: 'planner', label: 'Plan', icon: Calendar },
    { id: 'focus', label: 'Focus', icon: Clock },
    { id: 'mentor', label: 'Mentor', icon: Compass },
    { id: 'achievers', label: 'Achievers RPG', icon: Swords, badge: 'RPG' },
    { id: 'leaderboard', label: 'Ranks', icon: Trophy },
    { id: 'concepts', label: 'Concepts', icon: Library },
    { id: 'saved', label: 'Saved & Cards', icon: BookMarked },
    { id: 'simulations', label: 'Simulations', icon: FlaskConical },
    { id: 'study-rooms', label: 'Study Rooms', icon: Users },
    { id: 'voice-exam', label: 'Voice Exam', icon: Mic },
    { id: 'marketplace', label: 'Courses', icon: ShoppingBag },
    { id: 'intelligence', label: 'Mistakes', icon: BarChart3 },
    { id: 'forecaster', label: 'Forecaster', icon: TrendingUp },
    { id: 'gamification', label: 'Badges', icon: Award },
    { id: 'offline-sync', label: 'Offline Sync', icon: RefreshCw },
    { id: 'user-guide', label: 'Guide', icon: HelpCircle },
    ...(isAdmin ? [{ id: 'admin', label: 'Admin', icon: ShieldCheck }] : []),
    { id: 'docs', label: 'Docs', icon: FileCode2 },
  ];

  const isSecondaryActive = secondaryNav.some((item) => item.id === activeTab);
  const [showMoreTools, setShowMoreTools] = useState<boolean>(isSecondaryActive);

  useEffect(() => {
    if (isSecondaryActive) setShowMoreTools(true);
  }, [isSecondaryActive]);

  const accountNav: NavItem[] = [
    { id: 'profile', label: 'Profile', icon: User },
    {
      id: 'auth',
      label: isAuthenticated ? 'Account' : 'Sign In',
      icon: LogIn,
    },
    ...(isAuthenticated
      ? [
          {
            id: 'signout',
            label: 'Sign Out',
            icon: LogOut,
            color: 'text-[#F25F5C] dark:text-[#FA7270]',
            action: async () => {
              await signOut();
              setActiveTab('auth');
            },
          },
        ]
      : []),
  ];

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          if (item.action) {
            item.action();
          } else {
            setActiveTab(item.id);
          }
        }}
        title={isCollapsed ? item.label : undefined}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-extrabold border transition-colors select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C5CE7] dark:focus-visible:outline-[#CCFF00] ${
          isActive
            ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#0B0B10] elev-brand-soft'
            : 'border-transparent text-[#191536] dark:text-[#FFFFFF] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] hover:bg-[#ECECF6] dark:hover:bg-[#1B1B22]'
        }`}
      >
        <Icon
          className={`w-4.5 h-4.5 shrink-0 ${
            isActive
              ? 'text-white dark:text-[#0B0B10]'
              : item.color
              ? item.color
              : 'text-[#48436E] dark:text-[#B8B8C6]'
          }`}
        />
        {!isCollapsed && (
          <span className={`flex-1 text-left truncate ${!isActive && item.color ? item.color : ''}`}>
            {item.label}
          </span>
        )}
        {!isCollapsed && item.badge !== undefined && (
          <span
            className={`text-[11px] px-2 py-0.5 rounded font-mono font-black tabular-nums shrink-0 ${
              isActive
                ? 'bg-[#4737C9] dark:bg-[#0B0B10] text-white dark:text-[#CCFF00]'
                : 'bg-[#ECECF6] dark:bg-[#1B1B22] text-[#6C5CE7] dark:text-[#CCFF00]'
            }`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      aria-label="Sidebar Navigation"
      className={`hidden md:flex flex-col border-r border-[#E4E2F2] dark:border-[#2A2A36] bg-[#FFFFFF] dark:bg-[#141419] transition-all duration-200 shrink-0 ${
        isCollapsed ? 'w-20 p-2.5' : 'w-60 p-3.5'
      }`}
    >
      <div className="flex-1 overflow-y-auto space-y-3.5 pr-0.5">
        {!isCollapsed && (
          <div className="px-2 pt-0.5 text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#5F5A88] dark:text-[#9494A3]">
            Workspace
          </div>
        )}
        <div className="space-y-1">{primaryNav.map(renderNavItem)}</div>

        <div className="pt-2.5 border-t-2 border-[#ECECF6] dark:border-[#23232D]">
          <button
            type="button"
            onClick={() => setShowMoreTools((prev) => !prev)}
            aria-expanded={showMoreTools}
            aria-controls="sidebar-more-tools"
            className="w-full min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl micro font-extrabold text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#ECECF6] dark:hover:bg-[#1B1B22] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 truncate">
              <MoreHorizontal className="w-4 h-4 shrink-0" />
              {!isCollapsed && <span>More Tools</span>}
            </span>
            {!isCollapsed && (
              <ChevronDown
                className={`w-4 h-4 transition-transform ${showMoreTools ? 'rotate-180' : ''}`}
              />
            )}
          </button>

          {showMoreTools && (
            <div id="sidebar-more-tools" className="mt-1 space-y-1">
              {secondaryNav.map(renderNavItem)}
            </div>
          )}
        </div>

        <div className="pt-2.5 border-t-2 border-[#ECECF6] dark:border-[#23232D] space-y-1">
          {accountNav.map(renderNavItem)}
        </div>
      </div>

      {/* Compact Level & XP Footer */}
      {!isCollapsed ? (
        <div className="my-2.5 p-3 rounded-xl bg-[#F5F5FB] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 fill-[#FFB84D] text-[#FFB84D]" />
              <span className="text-xs font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
                Level {levelInfo.level}
              </span>
            </div>
            <span className="text-xs font-mono font-black text-[#6C5CE7] dark:text-[#CCFF00] tabular-nums">
              {userXp.toLocaleString()} XP
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={`Level ${levelInfo.level} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(levelInfo.progressPercent)}
            className="w-full h-2 bg-[#E6E3F5] dark:bg-[#2A2A36] rounded-sm overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="h-full bg-[#6C5CE7] dark:bg-[#CCFF00] rounded-sm transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, levelInfo.progressPercent))}%` }}
            />
          </div>
        </div>
      ) : (
        <div
          className="my-2 flex flex-col items-center justify-center p-2 rounded-xl bg-[#F5F5FB] dark:bg-[#1B1B22] text-[#191536] dark:text-[#FFFFFF] border border-[#E4E2F2] dark:border-[#2A2A36] text-[10px] font-black tabular-nums"
          title={`${userXp} XP (Level ${levelInfo.level})`}
        >
          <Zap className="w-3.5 h-3.5 fill-[#FFB84D] text-[#FFB84D]" />
          <span>L{levelInfo.level}</span>
        </div>
      )}

      <div className="mb-2">
        <PWAInstallButton compact={isCollapsed} />
      </div>

      <div className="pt-2 border-t-2 border-[#ECECF6] dark:border-[#23232D] flex items-center justify-between">
        {!isCollapsed && (
          <div className="flex items-center gap-2 text-xs text-[#48436E] dark:text-[#B8B8C6] font-bold truncate">
            <span className="truncate">
              {isAuthenticated ? `${profile?.displayName || user?.name || 'Scholar'}` : 'Guest'}
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#48436E] hover:text-[#191536] dark:text-[#9E9EA9] dark:hover:text-[#F4F4F6] hover:bg-[#F5F5FB] dark:hover:bg-[#16161C] transition-colors mx-auto md:mx-0 cursor-pointer"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>
      </div>
    </aside>
  );
};
