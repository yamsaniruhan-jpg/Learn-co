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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Translucent backdrop for depth (no blur) */}
      <div
        className="fixed inset-0 bg-[#16132A]/70 dark:bg-[#050507]/80"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Container */}
      <div
        ref={dialogRef}
        className={`relative w-full ${maxWidthStyles[maxWidth]} bg-[#FFFFFF] dark:bg-[#141419] rounded-2xl border border-[#D9D5F0] dark:border-[#3A3A4A] elev-3 overflow-hidden z-10 my-8`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        aria-label={title ? undefined : 'Dialog'}
        tabIndex={-1}
      >
        {/* Header */}
        {(title || description) && (
          <div className="flex items-start justify-between p-6 pb-4 border-b border-[#ECECF6] dark:border-[#23232D]">
            <div>
              {title && (
                <h3
                  id={titleId}
                  className="text-lg font-black text-[#191536] dark:text-[#FFFFFF] tracking-tight font-display"
                >
                  {title}
                </h3>
              )}
              {description && (
                <p id={descriptionId} className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-1 font-semibold">
                  {description}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl border border-transparent hover:border-[#E4E2F2] dark:hover:border-[#3A3A4A] text-[#48436E] hover:text-[#191536] dark:text-[#B8B8C6] dark:hover:text-[#FFFFFF] hover:bg-[#ECECF6] dark:hover:bg-[#1B1B22] transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
