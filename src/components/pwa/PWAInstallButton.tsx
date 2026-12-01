import React, { useEffect, useRef, useState } from 'react';
import { usePWAInstall } from './usePWAInstall';
import { OfflineStorageManager } from '../../utils/offlineStorage';
import {
  Download,
  Smartphone,
  X,
  ExternalLink,
  CheckCircle2,
  Copy,
  Check,
  Wifi,
  Share,
  MoreVertical,
} from 'lucide-react';

export const PWAInstallButton: React.FC<{
  compact?: boolean;
  compactLabel?: string;
  label?: string;
  className?: string;
}> = ({ compact, compactLabel, label, className }) => {
  const { isInstallable, isInstalled, isIOS, isMobile, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [syncingPack, setSyncingPack] = useState(false);
  const [packMessage, setPackMessage] = useState<string | null>(() => {
    const existing = OfflineStorageManager.getMobileHomeScreenPackageStatus();
    if (!existing) return null;
    const filesLabel = existing.filesCachedCount > 0 ? `${existing.filesCachedCount} app files & ` : '';
    return `Stored ${filesLabel}${existing.questionsCount} problems (${existing.approxSizeKb} KB) + Home Screen icon on device.`;
  });
  const [swReady, setSwReady] = useState(false);
  const preparedThisSessionRef = useRef(false);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const swSupported =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const appOriginUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://learn-co.ai.studio/';

  const runHomeScreenFileSync = async (alsoSyncAttempts = false) => {
    setSyncingPack(true);
    try {
      const status = await OfflineStorageManager.prepareMobileHomeScreenPackage();
      const synced = alsoSyncAttempts ? await OfflineStorageManager.syncPendingAttemptsToServer() : 0;
      const filesLabel = status.filesCachedCount > 0 ? `${status.filesCachedCount} app files & ` : '';
      setPackMessage(
        `Stored ${filesLabel}${status.questionsCount} problems (${status.approxSizeKb} KB) + Home Screen icon on device${synced > 0 ? ` • synced ${synced} attempts` : ''}.`
      );
      preparedThisSessionRef.current = true;
    } catch {
      setPackMessage('Could not cache the study pack. Please check storage and try again.');
    } finally {
      setSyncingPack(false);
    }
  };

  useEffect(() => {
    if (!showInstallGuide) return;
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowInstallGuide(false);
    };
    window.addEventListener('keydown', handleKey);

    if (swSupported) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => setSwReady(Boolean(reg?.active || reg?.installing || reg?.waiting)))
        .catch(() => setSwReady(false));
    }

    if (!preparedThisSessionRef.current) {
      void runHomeScreenFileSync(false);
    }

    return () => {
      window.removeEventListener('keydown', handleKey);
      triggerRef.current?.focus();
    };
  }, [showInstallGuide, swSupported]);

  const handleClick = async () => {
    if (!preparedThisSessionRef.current) {
      void runHomeScreenFileSync(false);
    }
    if (isInstallable) {
      const result = await install();
      if (result === 'accepted' || result === 'dismissed') return;
    }
    setShowInstallGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appOriginUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  if (isInstalled) return null;

  const buttonLabel = label || (isMobile ? 'Add to mobile' : 'Install App');

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleClick}
        aria-label={isMobile ? 'Add LearnCo to mobile' : 'Install LearnCo'}
        className={
          className ||
          (compact
            ? 'w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg border-2 border-[#4737C9] dark:border-[#99BF00] bg-[#6C5CE7] hover:bg-[#5645D4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] text-[11px] font-black transition-colors cursor-pointer whitespace-nowrap'
            : 'flex items-center justify-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-lg border-2 border-[#4737C9] dark:border-[#99BF00] bg-[#6C5CE7] hover:bg-[#5645D4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] text-white dark:text-[#09090B] text-xs font-black shadow-[0_2px_0_#4737C9] dark:shadow-[0_2px_0_#80A300] transition-colors cursor-pointer whitespace-nowrap')
        }
        title="Add LearnCo directly to your Home Screen"
      >
        {isIOS || isMobile ? (
          <Smartphone className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
        ) : (
          <Download className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
        )}
        {compact ? (compactLabel ? <span>{compactLabel}</span> : null) : <span>{buttonLabel}</span>}
      </button>

      {showInstallGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#16132A] dark:bg-[#050507] p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-label="Add LearnCo to Home Screen"
        >
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] p-6 shadow-[0_6px_0_#191536] dark:shadow-[0_6px_0_#000000] border-2 border-[#2D2A4A] dark:border-[#3A3A4A] space-y-5 text-left">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#09090B] flex items-center justify-center border-2 border-[#6C5CE7] dark:border-[#CCFF00] overflow-hidden shrink-0">
                  <img
                    src="/icons/icon-192.png"
                    alt="LearnCo Home Screen Icon"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] font-display">
                    {isMobile ? 'Add LearnCo to your mobile' : 'Add LearnCo to Home Screen'}
                  </h3>
                  <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
                    Stores app files &amp; places the LearnCo icon on your Home Screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                ref={closeRef}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] cursor-pointer shrink-0"
                aria-label="Close install instructions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Live App Readiness Indicators */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[#F3F0FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center gap-2 text-[11px] font-bold text-[#191536] dark:text-[#FFFFFF]">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${isInstallable || isInstalled ? 'text-[#2FA87A]' : 'text-[#D97706]'}`} />
                <span>{isInstallable ? '1-Tap Install Ready' : 'Use Browser Install'}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F3F0FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] flex items-center gap-2 text-[11px] font-bold text-[#191536] dark:text-[#FFFFFF]">
                <Wifi className={`w-4 h-4 shrink-0 ${swReady || swSupported ? 'text-[#2FA87A]' : 'text-[#5F5A88]'}`} />
                <span>{swReady ? 'Service Worker Active' : swSupported ? 'Offline Cache Ready' : 'Offline Unsupported'}</span>
              </div>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  const res = await install();
                  if (res === 'accepted') setShowInstallGuide(false);
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#00B8A9] hover:bg-[#00998C] border-2 border-[#007D73] text-white font-black text-xs flex items-center justify-center gap-2 shadow-[0_3px_0_#007D73] cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>Add Directly to Home Screen Now</span>
              </button>
            )}

            {isInIframe && (
              <div className="p-3.5 rounded-xl bg-[#FFF6E0] dark:bg-[#2F2107] border-2 border-[#FFB84D] dark:border-[#996B15] text-xs text-[#6B4000] dark:text-[#FCD34D] space-y-2.5">
                <p className="font-black flex items-center gap-1.5">
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span>Open Outside Embedded Preview to Install</span>
                </p>
                <p className="leading-relaxed font-medium">
                  Browsers block Home Screen install prompts inside an embedded preview frame. Open LearnCo in a standalone browser tab first, then tap Add to Home Screen.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={appOriginUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4830D] hover:bg-[#B87009] text-white font-bold text-xs transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open in New Tab
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#D4830D] text-[#6B4000] dark:text-[#FCD34D] font-bold text-xs cursor-pointer transition-colors"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#2FA87A]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Link Copied' : 'Copy App Link'}</span>
                  </button>
                </div>
              </div>
            )}

            <p className="text-xs font-medium text-[#48436E] dark:text-[#B8B8C6]">
              This adds LearnCo straight to your Home Screen or Desktop Apps — not an APK or file download. Signing in and loading fresh cloud drills still require a connection.
            </p>

            {isIOS ? (
              <ol className="text-xs sm:text-sm text-[#191536] dark:text-[#FFFFFF] space-y-2.5 bg-[#F3F0FF] dark:bg-[#18181F] p-4 rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] leading-relaxed">
                <li className="flex items-start gap-2">
                  <Share className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00] shrink-0 mt-0.5" />
                  <span>
                    1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                  </span>
                </li>
                <li>
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  3. Tap <strong>Add</strong>. Then launch LearnCo directly from your Home Screen.
                </li>
              </ol>
            ) : (
              <div className="space-y-2.5 text-xs text-[#191536] dark:text-[#FFFFFF]">
                <div className="p-3.5 rounded-xl bg-[#F3F0FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1">
                  <p className="font-black text-[#008C81] dark:text-[#00D1C1] flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Android (Chrome / Edge / Samsung Internet)</span>
                  </p>
                  <p className="text-[#48436E] dark:text-[#B8B8C6] leading-relaxed font-medium">
                    Tap the browser menu (<MoreVertical className="w-3 h-3 inline" />) &rarr; <strong>Add to Home screen</strong> &rarr; <strong>Install</strong> to place LearnCo directly on your Home Screen.
                  </p>
                </div>
                {!isMobile && (
                  <div className="p-3.5 rounded-xl bg-[#F3F0FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] space-y-1">
                    <p className="font-black text-[#6C5CE7] dark:text-[#CCFF00]">
                      Desktop Direct App Install (Chrome / Edge)
                    </p>
                    <p className="text-[#48436E] dark:text-[#B8B8C6] leading-relaxed font-medium">
                      Click the <strong>Install</strong> icon on the right side of the address bar, or open menu (&vellip;) &rarr; <strong>Cast, save, and share</strong> &rarr; <strong>Install LearnCo</strong>.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2 text-xs text-[#191536] dark:text-[#FFFFFF]">
              <button
                type="button"
                disabled={syncingPack}
                onClick={async () => {
                  setPackMessage(null);
                  await runHomeScreenFileSync(true);
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#00B8A9] hover:bg-[#00998C] border-2 border-[#007D73] px-4 py-2 font-black text-white disabled:bg-[#ECE8FF] dark:disabled:bg-[#18181F] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed cursor-pointer"
              >
                {syncingPack ? 'Storing files & Home Screen pack...' : 'Cache & Sync Offline Study Pack'}
              </button>
              {packMessage && <p role="status" className="text-[11px] font-bold text-[#2FA87A]">{packMessage}</p>}
              <p className="text-[11px] text-[#48436E] dark:text-[#B8B8C6]">Saved practice may need a connection and an active session to sync.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="w-full py-2.5 min-h-[44px] rounded-xl bg-[#6C5CE7] hover:bg-[#5645D4] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] border-2 border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] font-black text-sm transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
