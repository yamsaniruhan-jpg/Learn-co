import React, { useState, useEffect } from 'react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  Zap,
  User,
  LogOut,
  HelpCircle,
  Sparkles,
  PanelRight,
  LogIn,
  Maximize2,
  Minimize2,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';
import { Avatar } from '../ui/Avatar';
import { XPIndicator, StreakIndicator } from '../ui/GamificationIndicators';
import { DAILY_PRACTICE_LIMIT } from '../../types/auth';
import { useNetworkStatus } from '../../utils/offlineStorage';
import { AIUsageIndicator } from '../common/AIUsageIndicator';
import { PWAInstallButton } from '../common/PWAInstallButton';
import {
  getGuestQuotaRemaining,
  GUEST_LIMITS,
  GUEST_QUOTA_UPDATED_EVENT,
} from '../../utils/guestMode';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tabId: string) => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  unreadNotificationsCount?: number;
  onToggleContextPanel?: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  onOpenAuthModal: () => void;
  onOpenFlashCheck?: () => void;
  onToggleZenMode?: () => void;
  isZenMode?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenSearch,
  onOpenNotifications,
  unreadNotificationsCount = 2,
  onToggleContextPanel,
  isDarkMode,
  onToggleTheme,
  onOpenProfile,
  onOpenAuthModal,
  onOpenFlashCheck,
  onToggleZenMode,
  isZenMode = false,
}) => {
  const { user, profile, gamification, isAuthenticated, signOut } = useAuth();
  const { isOnline } = useNetworkStatus();
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [guestPracticeRemaining, setGuestPracticeRemaining] = useState(
    () => getGuestQuotaRemaining().practiceRemaining
  );

  useEffect(() => {
    if (!showUserDropdown) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowUserDropdown(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showUserDropdown]);

  useEffect(() => {
    const sync = () => setGuestPracticeRemaining(getGuestQuotaRemaining().practiceRemaining);
    sync();
    window.addEventListener(GUEST_QUOTA_UPDATED_EVENT, sync);
    return () => window.removeEventListener(GUEST_QUOTA_UPDATED_EVENT, sync);
  }, []);

  const solvedToday = gamification?.dailyQuestionsSolvedToday ?? 0;
  const activeLimit = isAuthenticated ? DAILY_PRACTICE_LIMIT : GUEST_LIMITS.practiceQuestions;
  const allowanceRemaining = isAuthenticated
    ? Math.max(0, DAILY_PRACTICE_LIMIT - solvedToday)
    : guestPracticeRemaining;

  return (
    <header className="sticky top-0 z-30 w-full bg-[#FFFFFF] dark:bg-[#111114] border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] transition-colors">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Brand Logo & Command Search */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            aria-label="Go to dashboard"
            className="shrink-0 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C5CE7] dark:focus-visible:outline-[#CCFF00]"
          >
            <BrandLogo size="sm" className="sm:hidden" wordmarkClassName="hidden min-[480px]:flex" />
            <BrandLogo size="md" className="hidden sm:flex" />
          </button>

          {/* Quick Command Palette Button on Desktop */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg border-2 border-[#C8BFEB] dark:border-[#2C2C38] bg-[#F3F0FF] dark:bg-[#09090B] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF] transition-colors text-xs font-bold w-48 lg:w-60 justify-between cursor-pointer min-h-[38px]"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-[#5F5A88] dark:text-[#9494A3] shrink-0" />
              <span className="truncate">Search modules...</span>
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-extrabold bg-[#FFFFFF] dark:bg-[#18181F] rounded border border-[#C8BFEB] dark:border-[#2C2C38] text-[#191536] dark:text-[#FFFFFF]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right: Clean 3-part Utility Cluster */}
        <div className="flex min-w-0 flex-nowrap items-center justify-end gap-1 min-[400px]:gap-1.5 sm:gap-2">
          {/* Mobile Search Icon Trigger */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="md:hidden h-11 w-11 flex items-center justify-center rounded-lg text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#F3F0FF] dark:hover:bg-[#18181F] shrink-0 cursor-pointer"
            aria-label="Open search"
          >
            <Search className="w-4.5 h-4.5" />
          </button>

          {/* Offline Mode Indicator */}
          {!isOnline && (
            <div
              role="status"
              aria-label="Offline mode"
              className="flex h-10 w-10 sm:w-auto items-center justify-center gap-1.5 sm:px-2.5 rounded-lg bg-[#FFB84D] text-[#191536] border-2 border-[#D4830D] text-xs font-black whitespace-nowrap"
              title="Offline Mode: studying from local cached curriculum and offline attempts"
            >
              <WifiOff className="w-3.5 h-3.5 text-[#191536]" />
              <span className="hidden sm:inline">Offline</span>
            </div>
          )}

          {/* Quick Studio Actions */}
          <div className="hidden md:flex items-center gap-1.5">
            {onOpenFlashCheck && (
              <button
                onClick={onOpenFlashCheck}
                className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFFFF] dark:bg-[#18181F] hover:bg-[#FFF6E0] dark:hover:bg-[#22222C] border-2 border-[#D4830D] text-[#191536] dark:text-[#FFFFFF] text-xs font-extrabold transition-colors cursor-pointer min-h-[36px] whitespace-nowrap"
                title="Start 60-second Spaced Retention Flash Check (+15 XP)"
              >
                <Zap className="w-3.5 h-3.5 fill-[#FFB84D] text-[#FFB84D]" />
                <span>Flash Check</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('ami')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 text-xs font-extrabold transition-colors cursor-pointer min-h-[36px] whitespace-nowrap ${
                activeTab === 'ami'
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B]'
                  : 'bg-[#FFFFFF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#22222C] border-[#6C5CE7] dark:border-[#CCFF00]'
              }`}
              title="Open AMI Intelligence Suite (Live Voice, 11 Agents, Research, Vision, Memory & Workflows)"
            >
              <Sparkles className={`w-3.5 h-3.5 ${activeTab === 'ami' ? '' : 'text-[#6C5CE7] dark:text-[#CCFF00]'}`} />
              <span>AMI AI</span>
            </button>

            <button
              onClick={() => setActiveTab('user-guide')}
              className={`hidden 2xl:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 text-xs font-extrabold transition-colors cursor-pointer min-h-[36px] whitespace-nowrap ${
                activeTab === 'user-guide' || activeTab === 'guide'
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B]'
                  : 'bg-[#FFFFFF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#22222C] border-[#C8BFEB] dark:border-[#2C2C38]'
              }`}
              title="Open Platform User Guide & Manual"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#00B8A9]" />
              <span>Guide</span>
            </button>
          </div>

          <span className="hidden xl:block w-px h-5 bg-[#D8D1F5] dark:bg-[#2C2C38] mx-0.5" aria-hidden="true" />

          {/* Telemetry & Gamification Cluster */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EAE5FC] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] text-xs font-extrabold border-2 border-[#C8BFEB] dark:border-[#2C2C38] min-h-[36px] tabular-nums font-mono whitespace-nowrap">
              <span className="text-[10px] uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6]">Quota</span>
              <span className="text-[#6C5CE7] dark:text-[#CCFF00] font-black">
                {allowanceRemaining}/{activeLimit}
              </span>
            </div>

            <div className="hidden 2xl:block">
              <AIUsageIndicator userTier={user?.subscription} />
            </div>

            <div className="hidden min-[400px]:block sm:hidden shrink-0">
              <StreakIndicator streak={gamification?.currentStreak ?? 0} size="sm" className="!px-2 !py-1 !text-[11px]" />
            </div>
            <div className="hidden sm:block">
              <StreakIndicator streak={gamification?.currentStreak ?? 0} size="sm" />
            </div>

            <div className="hidden xl:block">
              <XPIndicator xp={gamification?.xp ?? 0} size="sm" />
            </div>
          </div>

          <span className="hidden sm:block w-px h-5 bg-[#D8D1F5] dark:bg-[#2C2C38] mx-0.5" aria-hidden="true" />

          {/* Install, Utility Icons & Account */}
          <div className="flex items-center gap-1 shrink-0">
            <div className="sm:hidden shrink-0">
              <PWAInstallButton compact compactLabel="App" />
            </div>
            <div className="hidden sm:block shrink-0">
              <PWAInstallButton />
            </div>

            {onToggleZenMode && (
              <button
                onClick={onToggleZenMode}
                className="hidden xl:flex h-10 w-10 items-center justify-center rounded-lg text-[#48436E] dark:text-[#B8B8C6] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] transition-colors cursor-pointer"
                title={isZenMode ? "Exit Zen Mode" : "Enter Distraction-Free Zen Study Canvas (Esc to exit)"}
                aria-label="Toggle Zen Focus Mode"
              >
                {isZenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative h-11 w-11 sm:h-10 sm:w-10 flex items-center justify-center rounded-lg text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] transition-colors cursor-pointer shrink-0"
              aria-label={unreadNotificationsCount > 0 ? `Notifications, ${unreadNotificationsCount} unread` : 'Notifications'}
            >
              <Bell className="w-4.5 h-4.5" />
              {unreadNotificationsCount > 0 && (
                <span aria-hidden="true" className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#6C5CE7] dark:bg-[#CCFF00] ring-2 ring-[#FFFFFF] dark:ring-[#111114]" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] transition-colors cursor-pointer shrink-0"
              aria-label="Toggle theme"
            >
              {isDarkMode ? (
                <Sun className="w-4.5 h-4.5 text-[#FFB84D]" />
              ) : (
                <Moon className="w-4.5 h-4.5 text-[#48436E]" />
              )}
            </button>

            {onToggleContextPanel && (
              <button
                type="button"
                onClick={onToggleContextPanel}
                aria-label="Toggle study companion"
                className="hidden xl:flex h-10 w-10 items-center justify-center rounded-lg text-[#48436E] dark:text-[#B8B8C6] hover:text-[#6C5CE7] dark:hover:text-[#CCFF00] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] transition-colors cursor-pointer"
                title="Toggle Study Companion"
              >
                <PanelRight className="w-4.5 h-4.5" />
              </button>
            )}

            {isAuthenticated && profile ? (
              <div className="relative ml-0.5">
                <button
                  type="button"
                  onClick={() => setShowUserDropdown((prev) => !prev)}
                  className="flex items-center gap-2 p-1 min-h-[44px] min-w-[44px] justify-center rounded-lg hover:ring-2 hover:ring-[#6C5CE7] dark:hover:ring-[#CCFF00] transition-all cursor-pointer"
                  aria-expanded={showUserDropdown}
                  aria-haspopup="menu"
                  aria-label="User menu"
                >
                  <Avatar
                    src={profile.avatarUrl}
                    name={profile.displayName || profile.fullName}
                    size="sm"
                    status="online"
                  />
                </button>

              {showUserDropdown && (
                <>
                  <div
                    className="fixed inset-0 z-40 bg-transparent"
                    onClick={() => setShowUserDropdown(false)}
                  />
                  <div role="menu" aria-label="Account" className="absolute right-0 mt-2 w-64 bg-[#FFFFFF] dark:bg-[#111114] rounded-xl border-2 border-[#2D2A4A] dark:border-[#3A3A4A] shadow-[0_6px_0_#D0C6F2] dark:shadow-[0_6px_0_#000000] py-2 z-50 animate-in fade-in-50 zoom-in-95">
                    <div className="px-4 py-2.5 border-b-2 border-[#EAE5FC] dark:border-[#24242E]">
                      <p className="text-xs font-black text-[#191536] dark:text-[#FFFFFF] truncate">
                        {profile.displayName || profile.fullName}
                      </p>
                      <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6] truncate">
                        {profile.email}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10px] uppercase font-mono font-extrabold px-2 py-0.5 rounded bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]">
                          Level {gamification?.level || 1} Scholar
                        </span>
                        <span className="text-[10px] font-mono font-black text-[#D4830D] dark:text-[#FFB84D]">
                          {gamification?.xp || 0} XP
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserDropdown(false);
                          onOpenProfile();
                        }}
                        role="menuitem"
                        className="w-full text-left px-4 py-2.5 text-xs font-extrabold text-[#191536] dark:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] flex items-center gap-2 cursor-pointer min-h-[40px]"
                      >
                        <User className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                        Profile & Performance
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserDropdown(false);
                          setActiveTab('gamification');
                        }}
                        role="menuitem"
                        className="w-full text-left px-4 py-2.5 text-xs font-extrabold text-[#191536] dark:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] flex items-center gap-2 cursor-pointer min-h-[40px]"
                      >
                        <Zap className="w-4 h-4 text-[#FFB84D]" />
                        Leaderboard & XP
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserDropdown(false);
                          setActiveTab('ami');
                        }}
                        role="menuitem"
                        className="w-full text-left px-4 py-2.5 text-xs font-extrabold text-[#191536] dark:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] flex items-center gap-2 cursor-pointer min-h-[40px]"
                      >
                        <Sparkles className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
                        AMI Intelligence Suite
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserDropdown(false);
                          setActiveTab('user-guide');
                        }}
                        role="menuitem"
                        className="w-full text-left px-4 py-2.5 text-xs font-extrabold text-[#191536] dark:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] flex items-center gap-2 cursor-pointer min-h-[40px]"
                      >
                        <HelpCircle className="w-4 h-4 text-[#00B8A9]" />
                        User Guide & Quotas
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserDropdown(false);
                          onOpenAuthModal();
                        }}
                        role="menuitem"
                        className="w-full text-left px-4 py-2.5 text-xs font-extrabold text-[#191536] dark:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] flex items-center gap-2 cursor-pointer min-h-[40px]"
                      >
                        <LogIn className="w-4 h-4 text-[#48436E] dark:text-[#B8B8C6]" />
                        Switch / Sign In Account
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserDropdown(false);
                          signOut();
                        }}
                        role="menuitem"
                        className="w-full text-left px-4 py-2.5 text-xs font-extrabold text-[#E53935] dark:text-[#FF8A8A] hover:bg-[#FFE0E2] dark:hover:bg-[#361116] flex items-center gap-2 cursor-pointer border-t-2 border-[#EAE5FC] dark:border-[#24242E] mt-1 min-h-[40px]"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-lg border-2 border-[#4737C9] dark:border-[#99BF00] bg-[#6C5CE7] hover:bg-[#5645D4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] font-black text-xs shadow-[0_2px_0_#4737C9] dark:shadow-[0_2px_0_#80A300] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
          </div>
        </div>
      </div>
    </header>
  );
};
