import React, { useState, useEffect, useRef } from 'react';
import {
  Search, Bell, Sun, Moon, Zap, User, LogOut, HelpCircle, Sparkles,
  PanelRight, LogIn, Maximize2, Minimize2, WifiOff, ChevronDown, Presentation,
  SlidersHorizontal, Home, ArrowRight, AudioLines,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';
import { Avatar } from '../ui/Avatar';
import { DAILY_PRACTICE_LIMIT, calculateLevelFromXp } from '../../types/auth';
import { useNetworkStatus } from '../../utils/offlineStorage';
import { AIUsageIndicator } from '../common/AIUsageIndicator';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { getGuestQuotaRemaining, GUEST_LIMITS, GUEST_QUOTA_UPDATED_EVENT } from '../../utils/guestMode';
import { notify } from '../ui/Toast';
import { useLanguage } from '../../i18n/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { AnimatedNumber } from '../ui/AnimatedNumber';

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
  onOpenStreak?: () => void;
  onOpenTour?: () => void;
  onSettings?: () => void;
  onExitGuest?: () => void;
  onOpenGuide?: () => void;
}

function NavbarInner({
  activeTab, setActiveTab, onOpenSearch, onOpenNotifications, unreadNotificationsCount = 0,
  onToggleContextPanel, isDarkMode, onToggleTheme, onOpenProfile, onOpenAuthModal,
  onOpenFlashCheck, onToggleZenMode, isZenMode, onOpenStreak, onOpenTour, onSettings,
  onExitGuest, onOpenGuide,
}: NavbarProps) {
  const { user, profile, gamification, isAuthenticated, signOut } = useAuth();
  const { isOnline } = useNetworkStatus();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [quota, setQuota] = useState(getGuestQuotaRemaining);
  const [streakPop, setStreakPop] = useState(false);
  const prevStreakRef = useRef<number | null>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const name = isAuthenticated ? (profile?.displayName || profile?.fullName || user?.name || user?.email?.split('@')[0] || 'Learner') : 'Alex';
  const streak = isAuthenticated ? (gamification?.currentStreak ?? 0) : 0;
  const xp = gamification?.xp ?? 0;
  const remaining = Math.max(0, DAILY_PRACTICE_LIMIT - (gamification?.dailyQuestionsSolvedToday ?? 0));

  useEffect(() => {
    if (prevStreakRef.current !== null && streak > prevStreakRef.current) {
      setStreakPop(true);
      const tmr = window.setTimeout(() => setStreakPop(false), 700);
      prevStreakRef.current = streak;
      return () => window.clearTimeout(tmr);
    }
    prevStreakRef.current = streak;
  }, [streak]);

  useEffect(() => {
    const onStreakEvent = () => {
      setStreakPop(true);
      window.setTimeout(() => setStreakPop(false), 700);
    };
    window.addEventListener('learnco_streak_updated', onStreakEvent);
    return () => window.removeEventListener('learnco_streak_updated', onStreakEvent);
  }, []);

  useEffect(() => {
    if (!open) return;
    const sync = () => setQuota(getGuestQuotaRemaining());
    sync();
    const closeOutside = (e: Event) => {
      if (!accountRef.current?.contains(e.target as Node)) setOpen(false);
    };
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !accountRef.current?.querySelector('[role="dialog"]')) {
        setOpen(false);
        btnRef.current?.focus();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(accountRef.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]') ?? []);
        if (!items.length) return;
        e.preventDefault();
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        items[(current < 0 ? e.key === 'ArrowDown' ? 0 : items.length - 1 : (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length)].focus();
      }
    }
    window.addEventListener(GUEST_QUOTA_UPDATED_EVENT, sync);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener(GUEST_QUOTA_UPDATED_EVENT, sync);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function option(label: string, Icon: typeof User, onClick?: () => void) {
    if (!onClick) return null;
    return <button type="button" className="menu-item" role="menuitem" onClick={() => {
      setOpen(false); btnRef.current?.focus(); onClick();
    }}><Icon size={17}/>{label}</button>;
  }

  async function logOut() {
    try { await signOut(); setActiveTab('dashboard'); }
    catch { notify('Unable to sign out. Check your connection and try again.', 'error'); }
  }

  return (
    <header className="workspace-header">
      <div className="topbar">
        <button type="button" onClick={() => setActiveTab('dashboard')} className="mobile-brand" aria-label="Go to dashboard"><BrandLogo size="md" /></button>
        <button type="button" onClick={onOpenSearch} className="search-launch h-11 w-11" aria-label="Open search" aria-keyshortcuts="Control+k Meta+k">
          <Search size={19}/><span>{t('topbar.searchPlaceholder', 'Search courses, lessons, tools...')}</span><kbd>⌘ K</kbd>
        </button>
        <div className="topbar-actions">
          {!isOnline && <span role="status" aria-label="Offline mode" className="flex items-center gap-1 text-xs text-ink-muted"><WifiOff size={16}/><span className="hidden sm:inline">Offline</span></span>}
          {isAuthenticated && <>
            <div className="hidden xl:flex text-xs font-semibold gap-2 text-ink-soft me-2 tabular-nums" title="Practice questions remaining today"><span>Quota</span><span>{remaining}/{DAILY_PRACTICE_LIMIT}</span></div>
            <button type="button" className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-subtle" onClick={() => setActiveTab('gamification')}><img src="/illustrations/bolt.webp" decoding="async" alt="" className="size-5 object-contain"/><div className="hidden xl:block font-bold text-sm tabular-nums"><AnimatedNumber value={xp} suffix=" XP" /></div></button>
          </>}
          <button type="button" className={`streak-chip ${streakPop ? 'streak-pop' : ''}`} onClick={onOpenStreak} title="Open streak calendar">
            <img src="/illustrations/fire.webp" width="20" height="21" decoding="async" alt="" className={streak > 0 ? 'streak-flame-live' : ''} />
            <span><AnimatedNumber value={streak} /><span className="streak-label"> {t('topbar.dayStreak', 'day streak')}</span></span>
          </button>
          <span className="topbar-divider" />
          <LanguageSwitcher compact />
          <button className="icon-button" type="button" aria-label="Toggle theme" onClick={onToggleTheme} title={isDarkMode ? 'Light mode' : 'Dark mode'}>
            {isDarkMode ? <Sun size={21}/> : <Moon size={21}/>}
          </button>
          <button className="icon-button relative" type="button" onClick={onOpenNotifications} title="Notifications"
            aria-label={`Notifications${unreadNotificationsCount ? ` (${unreadNotificationsCount} unread)` : ''}`}>
            <Bell size={21}/>{unreadNotificationsCount > 0 && <span className="inbox-dot" />}
          </button>
          <div ref={accountRef} className="account-menu">
            <button ref={btnRef} className="account-toggle" type="button" aria-label="User menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
              <Avatar name={name} src={isAuthenticated ? profile?.avatarUrl : '/illustrations/alex.webp'} size="md" />
              <ChevronDown size={16} className="hidden sm:block" />
            </button>
            {open && <div className="menu-surface account-dropdown">
              <div className="px-3 pt-2 pb-3 text-xs text-ink-muted border-b border-line mb-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-extrabold text-ink text-sm truncate">{name}{!isAuthenticated && ' · Guest preview'}</p>
                  {isAuthenticated && <span className="micro px-1.5 py-0.5 rounded bg-tint text-brand-text shrink-0">Lv {calculateLevelFromXp(xp).level}</span>}
                </div>
                {isAuthenticated ? <p className="truncate mt-0.5">{user?.email}</p> : <>
                  <p className="mt-0.5">Sample progress. Not saved to an account.</p>
                  <p className="mt-2 text-caption tabular-nums">{quota.practiceRemaining}/{GUEST_LIMITS.practiceQuestions} practice questions · {quota.doubtsRemaining}/{GUEST_LIMITS.doubts} tutor questions · {quota.creationsRemaining}/{GUEST_LIMITS.creations} studio creations</p>
                </>}
              </div>
              <div role="menu" aria-label="My account">
                {!isAuthenticated && option('Sign in or create account', LogIn, onOpenAuthModal)}
                {option('My profile', User, onOpenProfile)}
                {option('Settings', SlidersHorizontal, onSettings)}
                {option('60-second quiz', Zap, onOpenFlashCheck)}
                {option(isZenMode ? 'Exit focus mode' : 'Focus mode', isZenMode ? Minimize2 : Maximize2, onToggleZenMode)}
                {activeTab !== 'copilot' && option('Quick AI chat', Sparkles, () => window.dispatchEvent(new Event('learnco:open-copilot')))}
                {option('Study companion', PanelRight, onToggleContextPanel)}
                {option('AMI voice & vision', AudioLines, () => setActiveTab('ami'))}
                {option('Help with this page', HelpCircle, onOpenGuide)}
                {option('Take a tour', Presentation, onOpenTour)}
                {isAuthenticated ? option('Sign out', LogOut, logOut) : option('About LearnCo · Exit guest mode', Home, onExitGuest)}
              </div>
              <div className="mt-1 pt-2 px-1 flex flex-wrap gap-2 border-t border-line">
                <PWAInstallButton compact />{isAuthenticated && <AIUsageIndicator userTier={user?.subscription}/>}
              </div>
            </div>}
          </div>
        </div>
      </div>
    </header>
  );
}

export const Navbar = React.memo(NavbarInner);
