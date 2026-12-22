import React, { useId } from 'react';
import { X } from 'lucide-react';
import { useDialogA11y } from '../../hooks/useDialogA11y';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'lg',
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const maxWidthStyles = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Translucent backdrop for depth (no blur) */}
      <button
        type="button"
        className="fixed inset-0 bg-scrim cursor-default"
        onClick={onClose}
        aria-label="Close dialog"
        tabIndex={-1}
      />

      {/* Modal Container */}
      <div
        ref={dialogRef}
        className={`relative w-full ${maxWidthStyles[maxWidth]} bg-surface rounded-2xl border border-line elev-3 flex flex-col max-h-[90dvh] z-10 animate-in`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        aria-label={title ? undefined : 'Dialog'}
        tabIndex={-1}
      >
        {/* Keep a visible close control even for dialogs without a heading. */}
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 pb-4 border-b border-line">
          <div className="min-w-0">
            {title && (
                <h3
                  id={titleId}
                  className="text-lg font-black text-ink tracking-tight font-display"
                >
                  {title}
                </h3>
              )}
              {description && (
                <p id={descriptionId} className="text-xs text-ink-soft mt-1 font-semibold">
                  {description}
                </p>
            )}
            {!title && !description && <span className="sr-only">Dialog</span>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mt-1 -mr-1 rounded-xl border border-transparent hover:border-line text-ink-soft hover:text-ink hover:bg-subtle transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
