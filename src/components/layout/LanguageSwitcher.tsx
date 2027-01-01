import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Loader2, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../../i18n/languages';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ compact = false }) => {
  const { language, isTranslating, setLanguageCode, setCustomLanguage, aiTranslateUi, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [customInput, setCustomInput] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [query]);

  const handleApplyCustom = async () => {
    const clean = customInput.trim();
    if (!clean) return;
    await setCustomLanguage(clean);
    setCustomInput('');
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t('topbar.language', 'Language')}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border border-line bg-surface hover:bg-hover text-xs font-medium text-ink flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? '' : 'px-3'
        }`}
      >
        {isTranslating ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-text" />
        ) : (
          <Globe className="w-3.5 h-3.5 text-ink-soft" />
        )}
        <span data-no-translate className={compact ? 'hidden sm:inline' : ''}>{language.nativeName}</span>
        <ChevronDown className="w-3 h-3 text-ink-muted" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute end-0 mt-2 w-72 rounded-xl bg-surface border border-line shadow-lg p-2.5 z-[90] space-y-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('topbar.allLanguages', 'All languages')}
            className="w-full px-3 py-1.5 rounded-lg border border-line bg-subtle text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand"
          />

          <div className="max-h-56 overflow-y-auto space-y-0.5 pr-1">
            {filtered.map((lang) => {
              const active = lang.code === language.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setLanguageCode(lang.code);
                    setOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg text-start text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active ? 'bg-tint text-brand-text font-medium' : 'hover:bg-hover text-ink'
                  }`}
                >
                  <span data-no-translate className="truncate">
                    {lang.nativeName}{' '}
                    <span className="text-ink-muted">· {lang.name}</span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="border-t border-line pt-2 space-y-2">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleApplyCustom()}
                placeholder={t('topbar.customLanguage', 'Any other language...')}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-line bg-subtle text-xs text-ink placeholder:text-ink-muted"
              />
              <button
                type="button"
                onClick={handleApplyCustom}
                disabled={isTranslating || !customInput.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-action hover:bg-action-hover disabled:opacity-50 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Use
              </button>
            </div>
            {language.code !== 'en' && (
              <button
                type="button"
                onClick={() => void aiTranslateUi()}
                disabled={isTranslating}
                className="w-full px-2.5 py-1.5 rounded-lg border border-line bg-subtle hover:bg-hover text-xs font-medium text-brand-text flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isTranslating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{t('topbar.translateUI', 'Translate UI')} → <span data-no-translate>{language.nativeName}</span></span>
              </button>
            )}
            {isTranslating && (
              <p className="text-[11px] text-ink-muted text-center flex items-center justify-center gap-1.5 pt-0.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Translating...</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
