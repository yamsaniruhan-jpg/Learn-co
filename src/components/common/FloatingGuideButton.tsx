import React from 'react';
import { useDialogA11y } from '../../hooks/useDialogA11y';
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
  Shapes,
  AudioLines,
  Swords,
} from 'lucide-react';

interface FloatingGuideButtonProps {
  activeTab: string;
  isOpen?: boolean;
  onOpen?: () => void;
  onNavigate: (tabId: string, context?: any) => void;
  onClose: () => void;
  onTakeTour: () => void;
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
        summary: 'Use Live Voice & Vision, 11 specialist agents, grounded research, Memory Vault, Workflows, and Scenario Simulator.',
        steps: [
          'Start a Live Voice session (or Guest Voice Turn), choose a voice persona, and optionally enable Cam or "Hey AMI".',
          'Switch between 11 AI Agents, cited Web Research, or Vision & Files — Copy any result or Pin it to Memory Vault.',
          'Build confirmation-gated Workflows or forecast study trajectories in Scenario Sim; search/filter entries in Memory Vault.',
        ],
        primaryAction: { label: 'Open AI Tools', tab: 'ai-tools', icon: Shapes },
      };
    case 'ai-tools':
      return {
        heading: 'AI Tools Suite',
        summary: 'Run 6 difficulty-calibrated AI generators with 0-credit cache reuse and 1-click Save to My Library.',
        steps: [
          'Pick Beginner, Intermediate, or Advanced difficulty at the top right (all 6 tools adapt to your level).',
          'Use AI Teacher, Doubt Solver, Quiz Generator, Notes Maker, Revision Assistant (tap weak-topic chips), or Test Evaluator.',
          'Click Copy, Save to My Notes / Feedback, or Save Flashcard to build your personal revision deck.',
        ],
        primaryAction: { label: 'Open My Library', tab: 'saved', icon: BookOpen },
      };
    case 'achievers':
      return {
        heading: 'Achievers RPG Hub',
        summary: 'Turn daily study goals, workouts, coding challenges, quizzes, and flashcards into RPG Boss strikes and XP.',
        steps: [
          'Pick a Hero Class and claim your Daily Chest in Boss Arena, then complete Solo Quests or 45s Timed Sieges.',
          'Add Goals & Mon–Sun Schedule blocks, log Workouts/Form Checks, ask 6 Named Mentors, or clear 5 STEM Mini Games.',
          'Scan textbook notes for the +20% Insight Buff, code in 6 languages, and drill SM-2 Flashcards with Space and 1–4 keys.',
        ],
        primaryAction: { label: 'Try 3D Simulations', tab: 'simulations', icon: FlaskConical },
      };
    default:
      return {
        heading: 'What to Do Next',
        summary: 'Follow this quick 3-step loop anytime to keep your streak and mastery growing.',
        steps: [
          '1. Pick a subject in Learn & Explore or upload your notes in Creator Studio.',
          '2. Solve a quick set in Practice Arena (every miss goes to Mistake Notebook).',
          '3. Review unresolved items or ask your AI tutor for a hint.',
        ],
        primaryAction: { label: 'Start Practice Arena', tab: 'practice', icon: Target },
      };
  }
}

export const FloatingGuideButton: React.FC<FloatingGuideButtonProps> = ({
  activeTab,
  isOpen = false,
  onOpen,
  onNavigate,
  onClose,
  onTakeTour,
}) => {
  const popoverRef = useDialogA11y(isOpen, onClose);
  const guide = getGuideForTab(activeTab);
  const PrimaryIcon = guide.primaryAction.icon;

  const quickDestinations = [
    { id: 'learn', label: 'Learn', icon: BookOpen, tint: 'bg-subtle text-brand-text dark:text-brand-text' },
    { id: 'practice', label: 'Practice', icon: Target, tint: 'bg-amber-50 text-amber-600 dark:bg-[#2F2107] dark:text-amber-300' },
    { id: 'create', label: 'Creator', icon: Sparkles, tint: 'bg-teal-50 text-teal-600 dark:bg-[#0B2C2A] dark:text-teal-300' },
    { id: 'ami', label: 'AMI AI', icon: AudioLines, tint: 'bg-indigo-50 text-indigo-600 dark:bg-[#191536] dark:text-indigo-300' },
    { id: 'ai-tools', label: 'AI Tools', icon: Shapes, tint: 'bg-violet-50 text-violet-600 dark:bg-[#231942] dark:text-violet-300' },
    { id: 'achievers', label: 'Achievers', icon: Swords, tint: 'bg-lime-100 text-lime-800 dark:bg-[#232D00] dark:text-lime-300' },
    { id: 'intelligence', label: 'Mistakes', icon: AlertTriangle, tint: 'bg-rose-50 text-rose-600 dark:bg-[#361116] dark:text-rose-300' },
    { id: 'simulations', label: '3D Labs', icon: FlaskConical, tint: 'bg-sky-50 text-sky-600 dark:bg-[#102442] dark:text-sky-300' },
    { id: 'marketplace', label: 'Courses', icon: ShoppingBag, tint: 'bg-emerald-50 text-emerald-600 dark:bg-[#0D2E23] dark:text-emerald-300' },
  ];

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open study guide"
        aria-haspopup="dialog"
        aria-expanded={false}
        aria-controls="next-step-guide"
        title="Study guide & quick navigation"
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-3 right-3 md:right-3 z-30 min-h-[38px] px-3 py-1.5 rounded-full bg-surface/95 backdrop-blur-md text-ink border border-line-strong hover:border-brand elev-1 flex items-center gap-2 text-xs font-bold transition cursor-pointer opacity-90 hover:opacity-100"
      >
        <span className="w-5 h-5 rounded-full bg-tint text-brand-text flex items-center justify-center shrink-0">
          <Compass className="w-3.5 h-3.5" />
        </span>
        <span>Guide</span>
      </button>
    );
  }

  return (
    <div className="overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div
          id="next-step-guide"
          ref={popoverRef}
          className="fixed bottom-4 right-4 md:right-6 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-surface border border-line elev-3 z-50 animate-in fade-in slide-in-from-bottom-3 duration-150"
          role="dialog" aria-modal="true"
          aria-label="What to Do Next Guide"
        >
          {/* Branded Header */}
          <div className="bg-[#191536] dark:bg-subtle border-b-2 border-brand dark:border-line text-white p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#01000E] p-1 border border-brand shrink-0">
                <img
                  src="/logo-mark.png"
                  alt="LearnCo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h3 className="font-black text-sm leading-tight">{guide.heading}</h3>
                <p className="text-caption text-[#D7D0FF] dark:text-ink-soft font-medium">
                  Clear next steps for this screen
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onClose()}
              className="w-9 h-9 min-h-[44px] min-w-[44px] rounded-xl bg-[#312A60] dark:bg-[#252530] hover:bg-action-hover dark:hover:bg-[#2A2A36] border border-brand dark:border-line flex items-center justify-center text-white transition cursor-pointer"
              aria-label="Close guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-4">
            <p className="text-xs text-ink-soft leading-relaxed">
              {guide.summary}
            </p>

            {/* Clear 1-2-3 Steps */}
            <div className="space-y-2">
              {guide.steps.map((stepText, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl bg-subtle border border-line"
                >
                  <span className="w-6 h-6 rounded-lg bg-action text-white text-caption font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="text-xs text-ink font-medium leading-snug">
                    {stepText.replace(/^\d+\.\s*/, '')}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick Symbol Buttons */}
            <div className="space-y-1.5">
              <span className="text-caption font-black uppercase tracking-wider text-ink-soft px-1">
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
                        onClose();
                      }}
                      className={`min-h-[44px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition cursor-pointer ${
                        isCurrent
                          ? 'border-brand bg-tint'
                          : 'border-line hover:border-brand bg-surface dark:bg-subtle'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${dest.tint}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-caption font-bold text-ink">
                        {dest.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="button" className="text-link" onClick={onTakeTour}><Compass size={18}/> Take a tour</button>
          {/* Footer CTA Row */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onNavigate(guide.primaryAction.tab);
                  onClose();
                }}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-action hover:bg-action-hover border border-action text-white dark:hover:bg-action-hover dark:border-action dark:text-white text-xs font-extrabold flex items-center justify-center gap-1.5 elev-1 transition cursor-pointer"
              >
                <PrimaryIcon className="w-4 h-4 shrink-0" />
                <span>{guide.primaryAction.label}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('user-guide');
                  onClose();
                }}
                className="min-h-[44px] py-2.5 px-3.5 rounded-xl bg-subtle hover:bg-tint dark:hover:bg-hover border border-line text-brand-text text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                title="Open the complete interactive platform manual"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Help center</span>
              </button>
            </div>
          </div>
        </div>
    </div>
  );
};
