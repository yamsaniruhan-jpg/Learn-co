import React, { useId, useRef } from 'react';
import { motion } from 'motion/react';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  variant?: 'pills' | 'underline' | 'segmented';
  className?: string;
  ariaLabel?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  variant = 'pills',
  className = '',
  ariaLabel = 'Tabs',
}) => {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const indicatorId = useId();

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    tabRefs.current[nextIndex]?.focus();
    onChange(tabs[nextIndex].id);
  };

  const tabProps = (tab: TabItem, index: number) => ({
    ref: (element: HTMLButtonElement | null) => {
      tabRefs.current[index] = element;
    },
    type: 'button' as const,
    role: 'tab',
    'aria-selected': activeTab === tab.id,
    tabIndex: activeTab === tab.id ? 0 : -1,
    onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => handleKeyDown(event, index),
    onClick: () => onChange(tab.id),
  });
  if (variant === 'segmented') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex p-1 bg-subtle rounded-xl border border-line overflow-x-auto ${className}`}
      >
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              {...tabProps(tab, index)}
              className={`relative flex-1 min-w-fit min-h-[40px] flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-extrabold transition-colors duration-150 select-none cursor-pointer ${
                isActive
                  ? 'text-white'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={`tabs-seg-${indicatorId}`}
                  aria-hidden="true"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-action elev-1"
                />
              )}
              {tab.icon && <span className="relative z-10 shrink-0">{tab.icon}</span>}
              <span className="relative z-10">{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`relative z-10 text-caption px-2 py-0.5 rounded-md font-black tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-progress-track text-ink'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'underline') {
    return (
      <div role="tablist" aria-label={ariaLabel} className={`flex border-b border-line overflow-x-auto gap-4 sm:gap-6 ${className}`}>
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              {...tabProps(tab, index)}
              className={`relative min-h-[44px] flex items-center gap-2 py-2.5 px-1 font-extrabold text-xs sm:text-sm whitespace-nowrap transition-colors select-none cursor-pointer ${
                isActive
                  ? 'text-brand-text dark:text-brand-text'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-caption px-1.5 py-0.5 rounded-md font-black tabular-nums ${
                    isActive
                      ? 'bg-action text-white'
                      : 'bg-subtle text-ink-soft'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
              {isActive && (
                <motion.span
                  layoutId={`tabs-line-${indicatorId}`}
                  aria-hidden="true"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-brand"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // Default bold buttons
  return (
    <div role="tablist" aria-label={ariaLabel} className={`flex flex-wrap gap-2 ${className}`}>
      {tabs.map((tab, index) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            {...tabProps(tab, index)}
            className={`relative min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold border transition-colors select-none cursor-pointer ${
              isActive
                ? 'border-action text-white'
                : 'bg-surface dark:bg-subtle text-ink-soft border-line hover:bg-subtle dark:hover:bg-hover hover:text-ink'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`tabs-pill-${indicatorId}`}
                aria-hidden="true"
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                className="absolute inset-0 rounded-[11px] bg-action elev-1"
              />
            )}
            {tab.icon && <span className="relative z-10 shrink-0">{tab.icon}</span>}
            <span className="relative z-10">{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`relative z-10 text-caption px-1.5 py-0.5 rounded-md font-black tabular-nums ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-subtle text-ink'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
