import React from 'react';

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number; // 0 to 100
  max?: number;
  variant?: 'primary' | 'secondary' | 'xp' | 'streak' | 'success' | 'warning' | 'purple';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export const Progress: React.FC<ProgressProps> = ({
  value,
  max = 100,
  variant = 'primary',
  size = 'md',
  showLabel = false,
  className = '',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  ...props
}) => {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  const sizeStyles = {
    xs: 'h-1.5',
    sm: 'h-2',
    md: 'h-3',
    lg: 'h-4',
  };

  const variantStyles = {
    primary: 'bg-[#6C5CE7] dark:bg-[#CCFF00]',
    secondary: 'bg-[#00B8A9] dark:bg-[#00D1C1]',
    xp: 'bg-[#FFB84D] dark:bg-[#FFC066]',
    streak: 'bg-[#FFB84D] dark:bg-[#FFC066]',
    success: 'bg-[#2FA87A] dark:bg-[#34D399]',
    warning: 'bg-[#FFB84D] dark:bg-[#FFC066]',
    purple: 'bg-[#6C5CE7] dark:bg-[#8577ED]',
  };

  return (
    <div className={`w-full ${className}`} {...props}>
      {showLabel && (
        <div className="flex justify-between items-center text-xs font-extrabold text-[#48436E] dark:text-[#B8B8C6] mb-1">
          <span>Progress</span>
          <span>{Math.round(percentage)}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
        aria-valuetext={`${Math.round(percentage)}%`}
        className={`w-full bg-[#D8D0F5] dark:bg-[#24242E] rounded-full overflow-hidden ${sizeStyles[size]}`}
      >
        <div
          aria-hidden="true"
          className={`h-full transition-all duration-300 rounded-full ${variantStyles[variant]}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
