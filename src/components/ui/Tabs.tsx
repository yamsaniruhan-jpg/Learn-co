import React, { useRef } from 'react';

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
              className={`flex-1 min-w-fit min-h-[40px] flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-extrabold transition-all duration-150 select-none cursor-pointer ${
                isActive
                  ? 'bg-action text-white elev-1'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-caption px-2 py-0.5 rounded-md font-black ${
                    isActive
                      ? 'bg-[#4737C9] dark:bg-canvas text-white dark:text-brand-text'
                      : 'bg-progress-track dark:bg-[#2A2A36] text-ink'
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
              className={`min-h-[44px] flex items-center gap-2 py-2.5 px-1 border-b-2 -mb-[2px] font-extrabold text-xs sm:text-sm whitespace-nowrap transition-colors select-none cursor-pointer ${
                isActive
                  ? 'border-brand text-brand-text dark:text-brand-text'
                  : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-caption px-1.5 py-0.5 rounded-md font-black ${
                    isActive
                      ? 'bg-action text-white'
                      : 'bg-subtle text-ink-soft'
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

  // Default bold buttons
  return (
    <div role="tablist" aria-label={ariaLabel} className={`flex flex-wrap gap-2 ${className}`}>
      {tabs.map((tab, index) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            {...tabProps(tab, index)}
            className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold border transition-all select-none cursor-pointer ${
              isActive
                ? 'bg-action border-action text-white elev-1'
                : 'bg-surface dark:bg-subtle text-ink-soft border-line hover:bg-subtle dark:hover:bg-hover hover:text-ink'
            }`}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`text-caption px-1.5 py-0.5 rounded-md font-black ${
                  isActive
                    ? 'bg-white dark:bg-canvas text-brand-text'
                    : 'bg-subtle dark:bg-[#2A2A36] text-ink'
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
