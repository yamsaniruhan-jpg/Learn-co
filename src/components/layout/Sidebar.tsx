import { createPortal } from 'react-dom';
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { PanelLeftClose, PanelLeftOpen, Settings2, LayoutGrid, ChevronRight, LogIn, CircleHelp, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { calculateLevelFromXp } from '../../types/auth';
import { FEATURES_BY_ID } from '../../utils/navigationFeatures';
import { BrandLogo } from '../ui/BrandLogo';
import { Progress } from '../ui/Progress';
import { MobileAllTabsNav } from './MobileAllTabsNav';
import { useLanguage } from '../../i18n/LanguageContext';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tabId: string) => void;
  dailyAllowanceRemaining: number;
  onSettings: () => void;
  onSignIn: () => void;
  onOpenGuide: () => void;
}

const primary = ['dashboard', 'learn', 'copilot', 'practice', 'planner', 'intelligence'];
const tools = ['create', 'study-studio', 'saved', 'focus', 'study-rooms'];

function SidebarInner({ activeTab, setActiveTab, dailyAllowanceRemaining, onSettings, onSignIn, onOpenGuide }: SidebarProps) {
  const { isAuthenticated, user, gamification } = useAuth();
  const { t } = useLanguage();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('learnco:compact') === 'true'; } catch { return false; }
  });
  const [moreOpen, setMoreOpen] = useState(false);
  const xp = gamification?.xp ?? 0;
  const level = calculateLevelFromXp(xp);
  const extra = ![...primary, ...tools, 'profile'].includes(activeTab) ? FEATURES_BY_ID.get(activeTab) : undefined;
  function item(id: string) {
    const { icon: Icon, label } = FEATURES_BY_ID.get(id)!;
    const translated = t(`nav.${id}`, label);
    const active = activeTab === id;
    return (
      <button key={id} type="button" aria-current={active ? 'page' : undefined}
        className="rail-item" title={translated} aria-label={translated} onClick={() => setActiveTab(id)}>
        {active && (
          <motion.span
            layoutId="sidebar-active-pill"
            aria-hidden="true"
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="sidebar-active-pill"
          />
        )}
        <Icon size={20} className="relative z-10" /><span className="relative z-10">{translated}</span>
        {id === 'copilot' && <span className="rail-ai relative z-10">AI</span>}
      </button>
    );
  }
  return (
    <aside className="study-rail" data-compact={collapsed}>
      <div className="rail-top">
        <button type="button" className="rail-logo" onClick={() => setActiveTab('dashboard')} aria-label="LearnCo home"><BrandLogo size="lg" /></button>
        <button type="button" className="icon-button rail-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => {
            setCollapsed(!collapsed);
            try { localStorage.setItem('learnco:compact', String(!collapsed)); } catch { /* temporary preference */ }
          }}>
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <div className="rail-content scrollbar-hide">
        <nav aria-label="Workspace" className="rail-nav">{primary.map(item)}</nav>
        <div className="rail-divider" />
        <span className="rail-caption">{t('nav.studyTools', 'Study tools')}</span>
        <nav aria-label="Study tools" className="rail-nav">
          {tools.map(item)}
          <button type="button" className="rail-item" aria-label={t('nav.moreTools', 'More tools')} title={t('nav.moreTools', 'More tools')} aria-haspopup="dialog"
            aria-expanded={moreOpen} onClick={() => setMoreOpen(true)}>
            <LayoutGrid size={20}/><span>{t('nav.moreTools', 'More tools')}</span><ChevronRight className="ms-auto rail-more rtl:rotate-180" size={16}/>
          </button>
          {extra && item(extra.id)}
        </nav>
        <div className="rail-bottom">
          {isAuthenticated ? (
            <button className="rail-card" type="button" onClick={() => setActiveTab('gamification')} title={`${xp} XP · Level ${level.level}`}>
              <img src="/illustrations/trophy.webp" width="39" height="39" decoding="async" alt=""/>
              <strong>Level {level.level}</strong>
              <span>{xp.toLocaleString()} / {level.nextLevelMinXp.toLocaleString()} XP</span>
              <Progress aria-label="Progress to next level" value={level.progressPercent} size="xs" className="mt-3" />
            </button>
          ) : (
            <button className="rail-card" type="button" onClick={onSignIn} title="Sign in to LearnCo">
              <img src="/illustrations/rocket.webp" width="46" height="46" decoding="async" alt="" />
              <strong>Guest preview</strong><span>Explore with sample data.</span>
              <span className="rail-login">Sign in to save progress <ArrowRight size={14} /></span>
            </button>
          )}
          <button type="button" className="rail-item" onClick={onSettings} title={t('nav.settings', 'Settings')} aria-label={t('nav.settings', 'Settings')} aria-current={activeTab === 'profile' ? 'page' : undefined}><Settings2 size={20} /><span>{t('nav.settings', 'Settings')}</span></button>
          <button type="button" className="rail-item" onClick={onOpenGuide} title={t('nav.help', 'Help & support')} aria-label={t('nav.help', 'Help & support')}><CircleHelp size={20} /><span>{t('nav.help', 'Help & support')}</span></button>
          {!isAuthenticated && <button type="button" className="rail-item rail-compact-signin" onClick={onSignIn} aria-label={t('topbar.signIn', 'Sign in')} title={t('topbar.signIn', 'Sign in')}><LogIn size={20}/></button>}
        </div>
      </div>
      {moreOpen && createPortal(<MobileAllTabsNav desktop activeTab={activeTab} setActiveTab={setActiveTab}
        dailyAllowanceRemaining={dailyAllowanceRemaining} onDismiss={() => setMoreOpen(false)} />, document.body)}
    </aside>
  );
}

export const Sidebar = React.memo(SidebarInner);
