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
        className={`flex p-1 bg-[#EAE5FC] dark:bg-[#18181F] rounded-xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] overflow-x-auto ${className}`}
      >
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              {...tabProps(tab, index)}
              className={`flex-1 min-w-fit min-h-[40px] flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-extrabold transition-all duration-150 select-none cursor-pointer ${
                isActive
                  ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] shadow-[0_2px_0_#4737C9] dark:shadow-[0_2px_0_#80A300]'
                  : 'text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
              }`}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-md font-black ${
                    isActive
                      ? 'bg-[#4737C9] dark:bg-[#09090B] text-white dark:text-[#CCFF00]'
                      : 'bg-[#D8D0F5] dark:bg-[#2C2C38] text-[#191536] dark:text-[#FFFFFF]'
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
      <div role="tablist" aria-label={ariaLabel} className={`flex border-b-2 border-[#C8BFEB] dark:border-[#2C2C38] overflow-x-auto gap-4 sm:gap-6 ${className}`}>
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              {...tabProps(tab, index)}
              className={`min-h-[44px] flex items-center gap-2 py-2.5 px-1 border-b-2 -mb-[2px] font-extrabold text-xs sm:text-sm whitespace-nowrap transition-colors select-none cursor-pointer ${
                isActive
                  ? 'border-[#6C5CE7] text-[#6C5CE7] dark:border-[#CCFF00] dark:text-[#CCFF00]'
                  : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
              }`}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-black ${
                    isActive
                      ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B]'
                      : 'bg-[#EAE5FC] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6]'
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
            className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold border-2 transition-all select-none cursor-pointer ${
              isActive
                ? 'bg-[#6C5CE7] dark:bg-[#CCFF00] border-[#4737C9] dark:border-[#99BF00] text-white dark:text-[#09090B] shadow-[0_3px_0_#4737C9] dark:shadow-[0_3px_0_#80A300]'
                : 'bg-[#FFFFFF] dark:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] border-[#C8BFEB] dark:border-[#2C2C38] hover:bg-[#EAE5FC] dark:hover:bg-[#22222C] hover:text-[#191536] dark:hover:text-[#FFFFFF]'
            }`}
          >
            {tab.icon && <span className="shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md font-black ${
                  isActive
                    ? 'bg-white dark:bg-[#09090B] text-[#6C5CE7] dark:text-[#CCFF00]'
                    : 'bg-[#EAE5FC] dark:bg-[#2C2C38] text-[#191536] dark:text-[#FFFFFF]'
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
