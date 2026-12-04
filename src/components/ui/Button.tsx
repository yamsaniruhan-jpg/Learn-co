import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'xp' | 'success';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  ...props
}) => {
  // Soft tactile buttons: quiet borders, layered elevation, gentle hover lift
  const baseStyles =
    'inline-flex items-center justify-center font-extrabold tracking-tight rounded-xl transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:bg-[#EDEDF8] dark:disabled:bg-[#1B1B22] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#E4E2F2] dark:disabled:border-[#2A2A36] disabled:shadow-none disabled:cursor-not-allowed select-none active:translate-y-0.5 active:shadow-none cursor-pointer';

  const sizeStyles = {
    sm: 'text-xs px-3.5 py-2 min-h-[38px] gap-1.5',
    md: 'text-sm px-4.5 py-2.5 min-h-[44px] gap-2',
    lg: 'text-base px-6 py-3 min-h-[48px] gap-2.5',
  };

  const variantStyles = {
    primary:
      'bg-[#6C5CE7] hover:bg-[#5B4BC4] border border-[#4737C9] dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] dark:border-[#99BF00] text-white dark:text-[#0B0B10] elev-brand-soft hover:-translate-y-0.5 hover:elev-brand focus-visible:outline-[#6C5CE7] dark:focus-visible:outline-[#CCFF00]',
    secondary:
      'bg-[#00B8A9] hover:bg-[#00998C] border border-[#007D73] text-white elev-1 hover:-translate-y-0.5 hover:elev-2 focus-visible:outline-[#00B8A9]',
    outline:
      'border border-[#E4E2F2] dark:border-[#3A3A4A] bg-[#FFFFFF] dark:bg-[#1B1B22] hover:bg-[#ECECF6] dark:hover:bg-[#22222B] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] text-[#191536] dark:text-[#FFFFFF] elev-1 hover:-translate-y-0.5 hover:elev-2 focus-visible:outline-[#6C5CE7] dark:focus-visible:outline-[#CCFF00]',
    ghost:
      'bg-transparent border border-transparent hover:bg-[#ECECF6] dark:hover:bg-[#22222B] text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF]',
    destructive:
      'bg-[#E53935] hover:bg-[#C62828] border border-[#B71C1C] text-white elev-1 hover:-translate-y-0.5 hover:elev-2 focus-visible:outline-[#E53935]',
    xp: 'bg-[#FFB84D] hover:bg-[#F5A32B] border border-[#D4830D] text-[#191536] font-black elev-1 hover:-translate-y-0.5 hover:elev-2 focus-visible:outline-[#FFB84D]',
    success:
      'bg-[#2FA87A] hover:bg-[#248A63] border border-[#1C6E4E] text-white elev-1 hover:-translate-y-0.5 hover:elev-2 focus-visible:outline-[#2FA87A]',
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      data-loading={isLoading ? 'true' : undefined}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
};
