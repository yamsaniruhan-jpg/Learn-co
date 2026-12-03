import React, { forwardRef, useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, rightIcon, className = '', id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || (label ? `${label.toLowerCase().replace(/\s+/g, '-')}-${generatedId}` : undefined);
    const errorId = error && inputId ? `${inputId}-error` : undefined;
    const helperId = helperText && !error && inputId ? `${inputId}-helper` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-extrabold uppercase tracking-wider text-[#191536] dark:text-[#FFFFFF]">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3.5 text-[#48436E] dark:text-[#B8B8C6] pointer-events-none flex items-center">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId || helperId}
            className={`w-full min-h-[44px] rounded-xl border-2 bg-[#FFFFFF] dark:bg-[#18181F] px-4 py-2.5 text-sm font-semibold text-[#191536] dark:text-[#FFFFFF] transition-all placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none focus:ring-2 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00] focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] disabled:bg-[#EAE5FC] dark:disabled:bg-[#111114] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed ${
              leftIcon ? 'pl-10' : ''
            } ${rightIcon ? 'pr-10' : ''} ${
              error
                ? 'border-[#E53935] focus:border-[#E53935] focus:ring-[#E53935]'
                : 'border-[#C8BFEB] dark:border-[#323240]'
            } ${className}`}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3.5 text-[#48436E] dark:text-[#B8B8C6] flex items-center">{rightIcon}</div>
          )}
        </div>
        {error && <p id={errorId} role="alert" className="text-xs text-[#E53935] dark:text-[#FF6B6B] font-extrabold">{error}</p>}
        {!error && helperText && (
          <p id={helperId} className="text-xs text-[#48436E] dark:text-[#B8B8C6] font-semibold">{helperText}</p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, className = '', id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || (label ? `${label.toLowerCase().replace(/\s+/g, '-')}-${generatedId}` : undefined);
    const errorId = error && inputId ? `${inputId}-error` : undefined;
    const helperId = helperText && !error && inputId ? `${inputId}-helper` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-extrabold uppercase tracking-wider text-[#191536] dark:text-[#FFFFFF]">
            {label}
          </label>
        )}
        <textarea
          id={inputId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId || helperId}
          className={`w-full min-h-[96px] rounded-xl border-2 bg-[#FFFFFF] dark:bg-[#18181F] p-3.5 text-sm font-semibold text-[#191536] dark:text-[#FFFFFF] transition-all placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none focus:ring-2 focus:ring-[#6C5CE7] dark:focus:ring-[#CCFF00] focus:border-[#6C5CE7] dark:focus:border-[#CCFF00] disabled:bg-[#EAE5FC] dark:disabled:bg-[#111114] disabled:text-[#5F5A88] dark:disabled:text-[#9494A3] disabled:border-[#C8BFEB] dark:disabled:border-[#2C2C38] disabled:cursor-not-allowed ${
            error
              ? 'border-[#E53935] focus:border-[#E53935] focus:ring-[#E53935]'
              : 'border-[#C8BFEB] dark:border-[#323240]'
          } ${className}`}
          {...props}
        />
        {error && <p id={errorId} role="alert" className="text-xs text-[#E53935] dark:text-[#FF6B6B] font-extrabold">{error}</p>}
        {!error && helperText && (
          <p id={helperId} className="text-xs text-[#48436E] dark:text-[#B8B8C6] font-semibold">{helperText}</p>
        )}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';
