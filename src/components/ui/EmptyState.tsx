import React from 'react';
import { HelpCircle } from 'lucide-react';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  action?: React.ReactNode;
  variant?: 'default' | 'error';
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  action,
  variant = 'default',
  className = '',
}) => {
  const isError = variant === 'error';
  return (
    <div
      role={isError ? 'alert' : undefined}
      className={`flex flex-col items-center justify-center p-8 sm:p-10 text-center rounded-2xl border-2 ${
        isError
          ? 'border-[#E86D72] dark:border-[#8F2833] bg-[#FFE0E2] dark:bg-[#2B1216]'
          : 'border-dashed border-[#9D91DB] dark:border-[#3A3A4A] bg-[#FFFFFF] dark:bg-[#111114]'
      } ${className}`}
    >
      <div
        className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center mb-4 ${
          isError
            ? 'bg-[#FFFFFF] dark:bg-[#3A161C] text-[#E53935] dark:text-[#FF8A8A] border-[#E86D72] dark:border-[#8F2833]'
            : 'bg-[#EAE5FC] dark:bg-[#18181F] text-[#6C5CE7] dark:text-[#CCFF00] border-[#C8BFEB] dark:border-[#323240]'
        }`}
      >
        {icon || <HelpCircle className="w-7 h-7" />}
      </div>
      <h3 className="text-base font-black text-[#191536] dark:text-[#FFFFFF] font-display">{title}</h3>
      <p className="text-xs sm:text-sm text-[#48436E] dark:text-[#B8B8C6] mt-1.5 max-w-sm leading-relaxed font-medium">
        {description}
      </p>
      {action ? (
        <div className="mt-5">{action}</div>
      ) : actionLabel && onAction ? (
        <div className="mt-5">
          <Button variant={isError ? 'destructive' : 'primary'} size="md" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
};
