import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'subtle' | 'elevated' | 'interactive' | 'bordered';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  padding = 'md',
  className = '',
  ...props
}) => {
  const paddingStyles = {
    none: 'p-0',
    sm: 'p-3 sm:p-4',
    md: 'p-4 sm:p-5',
    lg: 'p-5 sm:p-6',
  };

  // Soft modern surfaces: generous radius, quiet borders, layered elevation
  const variantStyles = {
    default:
      'bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] rounded-2xl elev-1',
    subtle:
      'bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] rounded-2xl',
    elevated:
      'bg-[#FFFFFF] dark:bg-[#141419] border border-[#D9D5F0] dark:border-[#3A3A4A] rounded-2xl elev-2',
    interactive:
      'bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] rounded-2xl elev-1 hover:elev-2 hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer',
    bordered:
      'bg-[#F5F5FB] dark:bg-[#101017] border border-dashed border-[#A79BE0] dark:border-[#3A3A4A] rounded-2xl',
  };

  return (
    <div className={`${variantStyles[variant]} ${paddingStyles[padding]} ${className}`} {...props}>
      {children}
    </div>
  );
};
