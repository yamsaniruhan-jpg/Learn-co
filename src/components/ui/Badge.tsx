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
    sm: 'text-caption px-2.5 py-0.5 font-extrabold',
    md: 'text-xs px-3 py-1 font-extrabold',
    lg: 'text-sm px-3.5 py-1.5 font-black',
  };

  // 100% opaque high-contrast badges with bold border borders
  const variantStyles = {
    default: 'bg-subtle text-ink border border-line',
    primary: 'bg-action text-white border border-action',
    success: 'bg-[#2FA87A] text-white border border-[#1E7A57]',
    warning: 'bg-[#FFB84D] text-ink border border-[#D4830D]',
    error: 'bg-[#E53935] text-white border border-[#B71C1C]',
    outline: 'bg-surface border border-line text-ink',
    xp: 'bg-[#FFB84D] text-ink border border-[#D4830D] font-black',
    streak: 'bg-[#FF9F43] text-ink border border-[#D47316] font-black',
    math: 'bg-action text-white border border-action',
    cs: 'bg-[#00B8A9] text-white border border-[#007D73]',
    physics: 'bg-[#2B59C3] text-white border border-[#1D3E8A]',
    chemistry: 'bg-[#1D9A58] text-white border border-[#136E3E]',
    biology: 'bg-[#C026D3] text-white border border-[#86198F]',
    english: 'bg-[#7C3AED] text-white border border-[#5B21B6]',
    data_science: 'bg-[#00B8D4] text-white border border-[#008399]',
    secondary: 'bg-canvas dark:bg-subtle text-ink border border-line',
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
