import React, { useState } from 'react';
import { Compass, Sparkles, BookOpen, Bot, ArrowRight, X, Shapes, AudioLines, Swords } from 'lucide-react';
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
      title: 'Welcome to LearnCo',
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
    {
      title: 'AI Tools Suite',
      desc: 'Teach concepts, solve doubts, build quizzes, revise weak topics & grade written answers.',
      icon: Shapes,
      tab: 'ai-tools',
    },
    {
      title: 'AMI Assistant',
      desc: 'Live voice & vision, 11 specialist agents, cited web research, Memory Vault & workflows.',
      icon: AudioLines,
      tab: 'ami',
    },
    {
      title: 'Achievers Hub',
      desc: 'Battle RPG bosses with goals, workouts, 6 mentors, mini-games, 6-lang coding & flashcards.',
      icon: Swords,
      tab: 'achievers',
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="bg-surface border border-line rounded-2xl p-6 sm:p-8 max-w-md w-full elev-3 relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-subtle border border-line text-ink-soft hover:text-ink hover:bg-tint dark:hover:bg-hover cursor-pointer"
          aria-label="Close walkthrough"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mt-2">
          {step === 0 ? (
            <div className="w-20 h-20 rounded-2xl bg-[#01000E] border border-brand flex items-center justify-center p-2 mb-5 elev-2">
              <img
                src="/logo-mark.png"
                alt="LearnCo Logo"
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-tint dark:bg-subtle border border-brand flex items-center justify-center text-brand-text mb-5">
              <IconComponent className="w-10 h-10" />
            </div>
          )}

          <h3 id={titleId} className="text-xl font-black text-ink mb-2">
            {current.title}
          </h3>
          <p id={descriptionId} className="text-sm text-ink-soft max-w-xs mb-8">
            {current.desc}
          </p>

          <div className="flex items-center gap-2 mb-8" role="group" aria-label={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((_, idx) => (
              <div
                key={idx}
                aria-hidden="true"
                className={`h-2 rounded-lg transition-all ${
                  idx === step ? 'w-8 bg-action' : 'w-2 bg-[#E4E2F2] dark:bg-[#2A2A36]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2.5 w-full">
            <button
              type="button"
              onClick={step > 0 ? () => setStep((s) => s - 1) : onClose}
              className="py-3 px-4 rounded-xl border border-line text-ink-soft font-bold text-sm hover:bg-subtle min-h-[48px] cursor-pointer"
            >
              {step > 0 ? 'Back' : 'Skip'}
            </button>
            {step < steps.length - 1 && (
              <button
                type="button"
                onClick={handleAction}
                className="py-3 px-4 rounded-xl border border-brand bg-tint text-brand-text font-bold text-sm hover:bg-tint-strong min-h-[48px] cursor-pointer"
              >
                Explore
              </button>
            )}
            <button
              type="button"
              onClick={step < steps.length - 1 ? handleNext : handleAction}
              className="flex-1 py-3 px-4 rounded-xl bg-action hover:bg-action-hover border border-action text-white dark:hover:bg-action-hover dark:border-action dark:text-white font-bold text-sm min-h-[48px] elev-1 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{step === steps.length - 1 ? 'Start Learning' : 'Next'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
