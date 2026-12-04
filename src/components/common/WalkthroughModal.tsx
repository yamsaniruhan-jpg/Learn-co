import React, { useState } from 'react';
import { Compass, Sparkles, BookOpen, Bot, ArrowRight, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { useDialogA11y } from '../../hooks/useDialogA11y';

interface WalkthroughModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tabId: string) => void;
}

export const WalkthroughModal: React.FC<WalkthroughModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const [step, setStep] = useState(0);
  const titleId = React.useId();
  const descriptionId = React.useId();
  const dialogRef = useDialogA11y(isOpen, onClose);

  if (!isOpen) return null;

  const steps = [
    {
      title: 'Welcome to Learn.co',
      desc: 'Master STEM with gamified interactive practice.',
      icon: Compass,
      tab: 'dashboard',
    },
    {
      title: 'Practice Arena',
      desc: 'Solve adaptive questions and earn XP.',
      icon: BookOpen,
      tab: 'practice',
    },
    {
      title: 'Omni Co-Pilot',
      desc: 'Get Socratic AI hints instantly.',
      icon: Bot,
      tab: 'copilot',
    },
    {
      title: 'Creator Studio',
      desc: 'Build custom study notes and quizzes.',
      icon: Sparkles,
      tab: 'create',
    },
  ];

  const current = steps[step];
  const IconComponent = current.icon;

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      onClose();
    }
  };

  const handleAction = () => {
    onNavigate(current.tab);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#16132A] dark:bg-[#050507] p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="bg-[#FFFFFF] dark:bg-[#141419] border border-[#E4E2F2] dark:border-[#2A2A36] rounded-2xl p-6 sm:p-8 max-w-md w-full elev-3 relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#F0F0F9] dark:bg-[#1B1B22] border border-[#E4E2F2] dark:border-[#2A2A36] text-[#48436E] dark:text-[#B8B8C6] hover:text-[#191536] dark:hover:text-[#FFFFFF] hover:bg-[#EDEDF8] dark:hover:bg-[#22222B] cursor-pointer"
          aria-label="Close walkthrough"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mt-2">
          {step === 0 ? (
            <div className="w-20 h-20 rounded-2xl bg-[#01000E] border border-[#6C5CE7] dark:border-[#CCFF00] flex items-center justify-center p-2 mb-5 elev-2">
              <img
                src="/logo-mark.png"
                alt="LearnCo Logo"
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-[#EDEDF8] dark:bg-[#1B1B22] border border-[#6C5CE7] dark:border-[#CCFF00] flex items-center justify-center text-[#6C5CE7] dark:text-[#CCFF00] mb-5">
              <IconComponent className="w-10 h-10" />
            </div>
          )}

          <h3 id={titleId} className="text-xl font-black text-[#191536] dark:text-[#FFFFFF] mb-2">
            {current.title}
          </h3>
          <p id={descriptionId} className="text-sm text-[#48436E] dark:text-[#B8B8C6] max-w-xs mb-8">
            {current.desc}
          </p>

          <div className="flex items-center gap-2 mb-8" role="group" aria-label={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((_, idx) => (
              <div
                key={idx}
                aria-hidden="true"
                className={`h-2 rounded-lg transition-all ${
                  idx === step ? 'w-8 bg-[#6C5CE7] dark:bg-[#CCFF00]' : 'w-2 bg-[#E4E2F2] dark:bg-[#2A2A36]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3 w-full">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl border border-[#E4E2F2] dark:border-[#2A2A36] text-[#48436E] dark:text-[#B8B8C6] font-bold text-sm hover:bg-[#F0F0F9] dark:hover:bg-[#1B1B22] min-h-[48px] cursor-pointer"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={handleAction}
              className="flex-1 py-3 px-4 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] border border-[#4737C9] text-white dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] dark:border-[#99BF00] dark:text-[#0B0B10] font-bold text-sm min-h-[48px] elev-1 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{step === steps.length - 1 ? 'Start' : 'Explore'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
