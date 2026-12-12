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
          <label htmlFor={inputId} className="block text-xs font-bold text-ink">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3.5 text-ink-soft pointer-events-none flex items-center">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId || helperId}
            className={`w-full min-h-[44px] rounded-xl border bg-surface dark:bg-subtle px-4 py-2.5 text-sm font-semibold text-ink transition-all placeholder:text-ink-muted dark:placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand disabled:bg-subtle dark:disabled:bg-surface disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed ${
              leftIcon ? 'pl-10' : ''
            } ${rightIcon ? 'pr-10' : ''} ${
              error
                ? 'border-[#E53935] focus:border-[#E53935] focus:ring-[#E53935]'
                : 'border-line'
            } ${className}`}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3.5 text-ink-soft flex items-center">{rightIcon}</div>
          )}
        </div>
        {error && <p id={errorId} role="alert" className="text-xs text-[#E53935] dark:text-[#FF6B6B] font-extrabold">{error}</p>}
        {!error && helperText && (
          <p id={helperId} className="text-xs text-ink-soft font-semibold">{helperText}</p>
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
          <label htmlFor={inputId} className="block text-xs font-bold text-ink">
            {label}
          </label>
        )}
        <textarea
          id={inputId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId || helperId}
          className={`w-full min-h-[96px] rounded-xl border bg-surface dark:bg-subtle p-3.5 text-sm font-semibold text-ink transition-all placeholder:text-ink-muted dark:placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand disabled:bg-subtle dark:disabled:bg-surface disabled:text-ink-muted disabled:border-line disabled:cursor-not-allowed ${
            error
              ? 'border-[#E53935] focus:border-[#E53935] focus:ring-[#E53935]'
              : 'border-line'
          } ${className}`}
          {...props}
        />
        {error && <p id={errorId} role="alert" className="text-xs text-[#E53935] dark:text-[#FF6B6B] font-extrabold">{error}</p>}
        {!error && helperText && (
          <p id={helperId} className="text-xs text-ink-soft font-semibold">{helperText}</p>
        )}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';
