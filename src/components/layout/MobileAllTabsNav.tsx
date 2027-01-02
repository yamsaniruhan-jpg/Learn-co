import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Download, Grid2x2Plus, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { OfflineStorageManager } from '../../utils/offlineStorage';
import { ALL_APP_FEATURES, CATEGORY_ORDER, FEATURES_BY_ID, groupNavFeatures, NavFeature } from '../../utils/navigationFeatures';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { notify } from '../ui/Toast';

export type { NavFeature };
export { ALL_APP_FEATURES, CATEGORY_ORDER, groupNavFeatures };

export interface MobileAllTabsNavProps {
  activeTab: string;
  setActiveTab: (tabId: string) => void;
  dailyAllowanceRemaining: number;
  desktop?: boolean;
  onDismiss?: () => void;
}

const primary = ['dashboard', 'learn', 'copilot', 'practice'];

function MobileAllTabsNavInner({activeTab, setActiveTab, dailyAllowanceRemaining, desktop = false, onDismiss}: MobileAllTabsNavProps) {
  const { user, profile } = useAuth();
  const [isOpen, setIsOpen] = useState(desktop);
  const [syncing, setSyncing] = useState(false);
  const isAdmin = user?.role === 'admin' || profile?.role === 'admin';
  const visibleFeatures = ALL_APP_FEATURES.filter((feat) => feat.id !== 'admin' || isAdmin);
  const groupedFeatures = groupNavFeatures(visibleFeatures);
  const close = () => { setIsOpen(false); onDismiss?.(); };
  const select = (tab: string) => { setActiveTab(tab); close(); };
  async function downloadPack() {
    setSyncing(true);
    try {
      const pack = await OfflineStorageManager.downloadOlympiadPack();
      const synced = await OfflineStorageManager.syncPendingAttemptsToServer();
      notify(`${pack.questions.length} questions saved${synced ? ` · ${synced} answers synced` : ''}.`);
    } catch { notify('Could not save study pack. Check your connection and storage.', 'error'); }
    finally { setSyncing(false); }
  }
  return (
    <>
      {!desktop && <nav aria-label="Mobile feature navigation" className="mobile-rail">
        {primary.map(id => {
          const {shortLabel, icon: Icon} = FEATURES_BY_ID.get(id)!;
          const isActive = activeTab === id;
          return <button key={id} type="button" className="relative" onClick={() => select(id)} aria-current={isActive ? 'page' : undefined}>
            {isActive && (
              <motion.span
                layoutId="mobile-rail-active"
                aria-hidden="true"
                transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                className="mobile-rail-pill"
              />
            )}
            <Icon size={21} className="relative z-10"/><span className="relative z-10">{id === 'copilot' ? 'AI tutor' : shortLabel}</span>
          </button>;
        })}
        <button type="button" className="relative" onClick={() => setIsOpen(true)} aria-haspopup="dialog" aria-expanded={isOpen}
          aria-current={!primary.includes(activeTab) ? 'page' : undefined}>
          {!primary.includes(activeTab) && (
            <motion.span
              layoutId="mobile-rail-active"
              aria-hidden="true"
              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
              className="mobile-rail-pill"
            />
          )}
          <Grid2x2Plus size={21} className="relative z-10" /><span className="relative z-10">More</span>
        </button>
      </nav>}
      <Dialog isOpen={isOpen} onClose={close} title="All tools" maxWidth="4xl">
        <div className="tool-directory">
          {groupedFeatures.map(({category, features}) => (
            <section key={category}>
              <h3 className="micro text-ink-muted mb-2 px-2">{category}</h3>
              {features.map(({id, icon: Icon, label, description}) => (
                <button type="button" className="menu-item" key={id} onClick={() => select(id)}
                  aria-current={activeTab === id ? 'page' : undefined} title={description}>
                  <Icon size={18} /><span>{label}</span>
                </button>
              ))}
            </section>
          ))}
        </div>
        <div className="border-t border-line mt-5 pt-4 flex items-center flex-wrap gap-2">
          <span className="mr-auto text-xs text-ink-muted">{dailyAllowanceRemaining} practice questions left</span>
          <Button variant="outline" size="sm" disabled={syncing} onClick={downloadPack}
            leftIcon={syncing ? <Loader2 size={16} className="animate-spin"/> : <Download size={16}/>}>Offline pack</Button>
          <PWAInstallButton />
        </div>
      </Dialog>
    </>
  );
}

export const MobileAllTabsNav = React.memo(MobileAllTabsNavInner);
