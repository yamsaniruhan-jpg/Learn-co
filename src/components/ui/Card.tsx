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
    sm: 'p-2.5 sm:p-3.5',
    md: 'p-3.5 sm:p-5',
    lg: 'p-4 sm:p-6',
  };

  // Bold, 100% opaque architectural surfaces with crisp border-2 outlines and solid offset depth
  const variantStyles = {
    default:
      'bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl shadow-[0_2px_0_#D8D0F5] dark:shadow-[0_2px_0_#1C1C24]',
    subtle:
      'bg-[#EAE5FC] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl',
    elevated:
      'bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#2D2A4A] dark:border-[#3A3A4A] rounded-xl shadow-[0_4px_0_#D0C6F2] dark:shadow-[0_4px_0_#20202A]',
    interactive:
      'bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] rounded-xl shadow-[0_3px_0_#D8D0F5] dark:shadow-[0_3px_0_#1C1C24] hover:shadow-[0_5px_0_#6C5CE7] dark:hover:shadow-[0_5px_0_#CCFF00] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer',
    bordered:
      'bg-[#F3F0FF] dark:bg-[#0E0E12] border-2 border-dashed border-[#9D91DB] dark:border-[#3A3A4A] rounded-xl',
  };

  return (
    <div className={`${variantStyles[variant]} ${paddingStyles[padding]} ${className}`} {...props}>
      {children}
    </div>
  );
};
