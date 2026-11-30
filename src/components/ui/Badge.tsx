import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'outline' | 'xp' | 'streak' | 'math' | 'cs' | 'physics' | 'chemistry' | 'biology' | 'english' | 'data_science' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
  dot = false,
  className = '',
  ...props
}) => {
  const sizeStyles = {
    sm: 'text-[11px] px-2.5 py-0.5 font-extrabold',
    md: 'text-xs px-3 py-1 font-extrabold',
    lg: 'text-sm px-3.5 py-1.5 font-black',
  };

  // 100% opaque high-contrast badges with bold border-2 borders
  const variantStyles = {
    default: 'bg-[#EAE5FC] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] border-2 border-[#C8BFEB] dark:border-[#323240]',
    primary: 'bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] border-2 border-[#4737C9] dark:border-[#99BF00]',
    success: 'bg-[#2FA87A] text-white border-2 border-[#1E7A57]',
    warning: 'bg-[#FFB84D] text-[#191536] border-2 border-[#D4830D]',
    error: 'bg-[#E53935] text-white border-2 border-[#B71C1C]',
    outline: 'bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#323240] text-[#191536] dark:text-[#FFFFFF]',
    xp: 'bg-[#FFB84D] text-[#191536] border-2 border-[#D4830D] font-black',
    streak: 'bg-[#FF9F43] text-[#191536] border-2 border-[#D47316] font-black',
    math: 'bg-[#6C5CE7] text-white border-2 border-[#4737C9]',
    cs: 'bg-[#00B8A9] text-white border-2 border-[#007D73]',
    physics: 'bg-[#2B59C3] text-white border-2 border-[#1D3E8A]',
    chemistry: 'bg-[#1D9A58] text-white border-2 border-[#136E3E]',
    biology: 'bg-[#C026D3] text-white border-2 border-[#86198F]',
    english: 'bg-[#7C3AED] text-white border-2 border-[#5B21B6]',
    data_science: 'bg-[#00B8D4] text-[#09090B] border-2 border-[#008399]',
    secondary: 'bg-[#F3F0FF] dark:bg-[#18181F] text-[#191536] dark:text-[#FFFFFF] border-2 border-[#C8BFEB] dark:border-[#323240]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md select-none whitespace-nowrap ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {dot && (
        <span className="w-1.5 h-1.5 bg-current shrink-0" />
      )}
      {children}
    </span>
  );
};
