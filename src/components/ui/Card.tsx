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
      'bg-surface border border-line rounded-2xl elev-1',
    subtle:
      'bg-subtle border border-line rounded-2xl',
    elevated:
      'bg-surface border border-line rounded-2xl elev-2',
    interactive:
      'bg-surface border border-line rounded-2xl elev-1 hover:elev-2 hover:border-brand hover:-translate-y-0.5 transition-all duration-200 cursor-pointer',
    bordered:
      'bg-canvas border border-dashed border-tint-strong dark:border-line rounded-2xl',
  };

  return (
    <div className={`${variantStyles[variant]} ${paddingStyles[padding]} ${className}`} {...props}>
      {children}
    </div>
  );
};
