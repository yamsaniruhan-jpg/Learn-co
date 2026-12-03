import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  X,
  ArrowRight,
  Target,
  Sparkles,
  BookOpen,
  AlertTriangle,
  HelpCircle,
  CheckCircle2,
  FlaskConical,
  ShoppingBag,
  Users,
  Calendar,
} from 'lucide-react';

interface FloatingGuideButtonProps {
  activeTab: string;
  onNavigate: (tabId: string, context?: any) => void;
  copilotVisible?: boolean;
}

interface ContextualGuide {
  heading: string;
  summary: string;
  steps: string[];
  primaryAction: { label: string; tab: string; icon: React.ComponentType<{ className?: string }> };
}

function getGuideForTab(tab: string): ContextualGuide {
  switch (tab) {
    case 'learn':
      return {
        heading: 'Learn & Explore Path',
        summary: 'Pick a subject track, read the core visual idea, then test yourself right away.',
        steps: [
          'Choose a STEM subject track at the top.',
          'Read through the concept breakdown in normal readable format.',
          'Jump to Practice Arena to lock it in and earn XP.',
        ],
        primaryAction: { label: 'Practice This Topic', tab: 'practice', icon: Target },
      };
    case 'practice':
      return {
        heading: 'Practice Arena Steps',
        summary: 'Solve adaptive problems step by step to raise your mastery score and streak.',
        steps: [
          'Choose your subject and difficulty.',
          'Submit an answer — any miss is automatically saved to your Mistake Notebook.',
          'Tap the Copilot button if you want a gentle hint without giving away the answer.',
        ],
        primaryAction: { label: 'Open Mistake Notebook', tab: 'intelligence', icon: AlertTriangle },
      };
    case 'create':
      return {
        heading: 'Creator Studio Flow',
        summary: 'Turn your PDFs, text notes, or URLs into clean slides, flashcards, and printable PDFs.',
        steps: [
          'Upload a file or paste study text in Sources.',
          'Generate Slides, Lecture Notes, Flashcards, or Mind Maps.',
          'Click Save / Print PDF or Export to download clean normal-format handouts.',
        ],
        primaryAction: { label: 'View Study Dashboard', tab: 'dashboard', icon: CheckCircle2 },
      };
    case 'intelligence':
      return {
        heading: 'Mastery & Mistake Notebook',
        summary: 'Turn weak areas into strengths by reviewing and retrying past misses.',
        steps: [
          'Open the Mistake Notebook tab to inspect missed questions in clean Normal Format.',
          'Click Save / Print PDF to keep an offline study review sheet.',
          'Tap Practice Similar or Remediate to clear unresolved concepts.',
        ],
        primaryAction: { label: 'Start Practice Drill', tab: 'practice', icon: Target },
      };
    case 'marketplace':
      return {
        heading: 'Course Marketplace',
        summary: 'Browse, enroll in, or publish community courses with live cloud persistence.',
        steps: [
          'Filter by topic or search for a course you want.',
          'Enroll in one tap to unlock lessons and track progress.',
          'Want to teach? Use Publish Course to share your curriculum live.',
        ],
        primaryAction: { label: 'Meet Personal Mentor', tab: 'mentor', icon: Users },
      };
    case 'mentor':
      return {
        heading: 'Live Personal Mentor',
        summary: 'Get real-time diagnostics on your study velocity and schedule live review goals.',
        steps: [
          'Check your retention health and weakest concepts below.',
          'Launch a targeted revision drill or message your live mentor.',
          'Sync recommendations directly into your Study Planner.',
        ],
        primaryAction: { label: 'Open Study Planner', tab: 'planner', icon: Calendar },
      };
    case 'simulations':
      return {
        heading: 'Interactive 3D Labs',
        summary: 'Manipulate sliders and formulas in real time to build intuition before solving.',
        steps: [
          'Pick a Physics, Calculus, Linear Algebra, or Chemistry lab.',
          'Drag the parameter sliders to observe live behavior.',
          'Head back to Practice Arena once the visual pattern clicks.',
        ],
        primaryAction: { label: 'Go to Practice Arena', tab: 'practice', icon: Target },
      };
    case 'ami':
      return {
        heading: 'AMI Intelligence Suite',
        summary: 'Use Live Voice & Vision, 11 specialist agents, grounded research, Memory Vault, Workflows, and Scenario Simulator in one place.',
        steps: [
          'Start a Live Voice session with microphone + webcam or switch between 11 specialized AI Agents.',
          'Save long-term goals and preferences in the Memory Vault so every brief and search adapts automatically.',
          'Run Web Research, Vision/File breakdowns, and Workflow Plans linked straight to Learn.co tools.',
        ],
        primaryAction: { label: 'Open Zen Focus', tab: 'focus', icon: Sparkles },
      };
    default:
      return {
        heading: 'What to Do Next',
        summary: 'Follow this quick 3-step loop anytime to keep your streak and mastery growing.',
        steps: [
          '1. Pick a subject in Learn & Explore or upload your notes in Creator Studio.',
          '2. Solve a quick set in Practice Arena (every miss goes to Mistake Notebook).',
          '3. Review unresolved items or ask Omni Copilot beside this button.',
        ],
        primaryAction: { label: 'Start Practice Arena', tab: 'practice', icon: Target },
      };
  }
}

export const FloatingGuideButton: React.FC<FloatingGuideButtonProps> = ({
  activeTab,
  onNavigate,
  copilotVisible = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const guide = getGuideForTab(activeTab);
  const PrimaryIcon = guide.primaryAction.icon;

  // Position cleanly to the left of the floating Copilot button without overlapping
  const buttonPositionClass = copilotVisible
    ? 'bottom-20 md:bottom-6 right-20 md:right-24'
    : 'bottom-20 md:bottom-6 right-4 md:right-6';

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen]);

  const quickDestinations = [
    { id: 'learn', label: 'Learn', icon: BookOpen, tint: 'bg-[#EAE5FC] text-[#6C5CE7] dark:bg-[#18181F] dark:text-[#8577ED]' },
    { id: 'practice', label: 'Practice', icon: Target, tint: 'bg-amber-50 text-amber-600 dark:bg-[#2F2107] dark:text-amber-300' },
    { id: 'create', label: 'Creator', icon: Sparkles, tint: 'bg-teal-50 text-teal-600 dark:bg-[#0B2C2A] dark:text-teal-300' },
    { id: 'intelligence', label: 'Mistakes', icon: AlertTriangle, tint: 'bg-rose-50 text-rose-600 dark:bg-[#361116] dark:text-rose-300' },
    { id: 'simulations', label: '3D Labs', icon: FlaskConical, tint: 'bg-sky-50 text-sky-600 dark:bg-[#102442] dark:text-sky-300' },
    { id: 'marketplace', label: 'Courses', icon: ShoppingBag, tint: 'bg-emerald-50 text-emerald-600 dark:bg-[#0D2E23] dark:text-emerald-300' },
  ];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`fixed ${buttonPositionClass} h-14 px-3.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] hover:bg-[#ECE8FF] dark:hover:bg-[#1E1E26] text-[#6C5CE7] dark:text-[#FFFFFF] border-2 border-[#6C5CE7] dark:border-[#CCFF00] shadow-[0_4px_0_#6C5CE7] dark:shadow-[0_4px_0_#CCFF00] flex items-center justify-center gap-2 z-40 transition-all hover:scale-105 cursor-pointer`}
        aria-label="Open Next-Step Guide"
        aria-haspopup="dialog"
        aria-controls={isOpen ? 'next-step-guide' : undefined}
        aria-expanded={isOpen}
        title="Step-by-step Guide: What to do next"
      >
        <div className="w-8 h-8 rounded-xl bg-[#ECE8FF] dark:bg-[#26204A] border border-[#C8BFEB] dark:border-[#5547B8] flex items-center justify-center shrink-0">
          <Compass className="w-5 h-5 text-[#6C5CE7] dark:text-[#CCFF00]" />
        </div>
        <span className="hidden sm:inline text-xs font-extrabold tracking-tight pr-0.5">
          Guide
        </span>
      </button>

      {isOpen && (
        <div
          id="next-step-guide"
          ref={popoverRef}
          className="fixed bottom-36 md:bottom-24 right-4 md:right-6 w-[calc(100vw-2rem)] sm:w-96 max-h-[70vh] overflow-y-auto overscroll-contain rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] z-50 animate-in fade-in slide-in-from-bottom-3 duration-150"
          role="dialog"
          aria-label="What to Do Next Guide"
        >
          {/* Branded Header */}
          <div className="bg-[#191536] dark:bg-[#18181F] border-b-2 border-[#6C5CE7] dark:border-[#2C2C38] text-white p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#01000E] p-1 border-2 border-[#6C5CE7] dark:border-[#CCFF00] shrink-0">
                <img
                  src="/logo-mark.png"
                  alt="LearnCo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h3 className="font-black text-sm leading-tight">{guide.heading}</h3>
                <p className="text-[11px] text-[#D7D0FF] dark:text-[#B8B8C6] font-medium">
                  Clear next steps for this screen
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-9 h-9 min-h-[44px] min-w-[44px] rounded-xl bg-[#312A60] dark:bg-[#252530] hover:bg-[#5645D4] dark:hover:bg-[#2C2C38] border-2 border-[#6C5CE7] dark:border-[#3A3A4A] flex items-center justify-center text-white transition cursor-pointer"
              aria-label="Close guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-4">
            <p className="text-xs text-[#48436E] dark:text-[#B8B8C6] leading-relaxed">
              {guide.summary}
            </p>

            {/* Clear 1-2-3 Steps */}
            <div className="space-y-2">
              {guide.steps.map((stepText, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] border-2 border-[#C8BFEB] dark:border-[#2C2C38]"
                >
                  <span className="w-6 h-6 rounded-lg bg-[#6C5CE7] dark:bg-[#CCFF00] text-white dark:text-[#09090B] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="text-xs text-[#191536] dark:text-[#FFFFFF] font-medium leading-snug">
                    {stepText.replace(/^\d+\.\s*/, '')}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick Symbol Buttons */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#48436E] dark:text-[#B8B8C6] px-1">
                Quick Jump Symbols
              </span>
              <div className="grid grid-cols-3 gap-2">
                {quickDestinations.map((dest) => {
                  const Icon = dest.icon;
                  const isCurrent = activeTab === dest.id;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => {
                        onNavigate(dest.id);
                        setIsOpen(false);
                      }}
                      className={`min-h-[44px] p-2.5 rounded-xl border-2 flex flex-col items-center justify-center gap-1.5 transition cursor-pointer ${
                        isCurrent
                          ? 'border-[#6C5CE7] dark:border-[#CCFF00] bg-[#ECE8FF] dark:bg-[#26204A]'
                          : 'border-[#C8BFEB] dark:border-[#2C2C38] hover:border-[#6C5CE7] dark:hover:border-[#CCFF00] bg-[#FFFFFF] dark:bg-[#18181F]'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${dest.tint}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-bold text-[#191536] dark:text-[#FFFFFF]">
                        {dest.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer CTA Row */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onNavigate(guide.primaryAction.tab);
                  setIsOpen(false);
                }}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4BC4] border-2 border-[#4737C9] text-white dark:bg-[#CCFF00] dark:hover:bg-[#B8E600] dark:border-[#99BF00] dark:text-[#09090B] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-[0_3px_0_#4737C9] dark:shadow-[0_3px_0_#99BF00] transition cursor-pointer"
              >
                <PrimaryIcon className="w-4 h-4 shrink-0" />
                <span>{guide.primaryAction.label}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('user-guide');
                  setIsOpen(false);
                }}
                className="min-h-[44px] py-2.5 px-3.5 rounded-xl bg-[#F7F5FF] dark:bg-[#18181F] hover:bg-[#ECE8FF] dark:hover:bg-[#1E1E26] border-2 border-[#C8BFEB] dark:border-[#2C2C38] text-[#4737C9] dark:text-[#CCFF00] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                title="Open the complete interactive platform manual"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Full Manual</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
