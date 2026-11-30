import React, { useEffect } from 'react';
import { X } from 'lucide-react';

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
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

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
      {/* 100% Solid Opaque Backdrop (Zero translucency, zero blur) */}
      <div
        className="fixed inset-0 bg-[#16132A] dark:bg-[#050507]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Container: Bold Solid Opaque Surface */}
      <div
        className={`relative w-full ${maxWidthStyles[maxWidth]} bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#2D2A4A] dark:border-[#3A3A4A] shadow-[0_8px_0_#0B0914] dark:shadow-[0_8px_0_#000000] overflow-hidden z-10 my-8`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'dialog-title' : undefined}
      >
        {/* Header */}
        {(title || description) && (
          <div className="flex items-start justify-between p-6 pb-4 border-b-2 border-[#EAE5FC] dark:border-[#24242E]">
            <div>
              {title && (
                <h3
                  id="dialog-title"
                  className="text-lg font-black text-[#191536] dark:text-[#FFFFFF] tracking-tight font-display"
                >
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] mt-1 font-semibold">
                  {description}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl border-2 border-transparent hover:border-[#C8BFEB] dark:hover:border-[#3A3A4A] text-[#48436E] hover:text-[#191536] dark:text-[#B8B8C6] dark:hover:text-[#FFFFFF] hover:bg-[#EAE5FC] dark:hover:bg-[#18181F] transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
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
