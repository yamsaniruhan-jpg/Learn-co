import React, { useState, useEffect } from 'react';
import {
  Minimize2,
  Maximize2,
  Play,
  Pause,
  RotateCcw,
  Edit3,
  X,
  BookOpen,
  Sparkles,
  Clock,
  Trash2,
} from 'lucide-react';

interface ZenFocusCanvasProps {
  isActive: boolean;
  onExit: () => void;
  children: React.ReactNode;
}

export const ZenFocusCanvas: React.FC<ZenFocusCanvasProps> = ({
  isActive,
  onExit,
  children,
}) => {
  // Pomodoro Timer State (25 minutes standard)
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isScratchpadOpen, setIsScratchpadOpen] = useState(false);
  const [scratchNotes, setScratchNotes] = useState(() => {
    return localStorage.getItem('learnco_zen_scratchpad') || '';
  });

  // Listen for Escape key to exit Zen mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isActive) {
        onExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, onExit]);

  // Pomodoro countdown timer
  useEffect(() => {
    if (!isRunning || !isActive) return;

    const interval = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, isActive]);

  const handleNotesChange = (val: string) => {
    setScratchNotes(val);
    localStorage.setItem('learnco_zen_scratchpad', val);
  };

  if (!isActive) return <>{children}</>;

  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;
  const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-40 bg-[#F7F5FF] dark:bg-[#09090B] text-[#191536] dark:text-[#FFFFFF] flex flex-col overflow-hidden animate-in fade-in duration-200">
      {/* Floating Minimalist Control Bar */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 p-2 px-3 rounded-2xl bg-[#FFFFFF] dark:bg-[#111114] border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_4px_0_#C4B9EE] dark:shadow-[0_4px_0_#252530] text-xs">
        {/* Timer Display */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECE8FF] dark:bg-[#18181F] border border-[#C8BFEB] dark:border-[#2C2C38] font-mono font-black text-[#191536] dark:text-[#FFFFFF] tabular-nums">
          <Clock className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
          <span>{timeFormatted}</span>
        </div>

        {/* Timer Play / Pause */}
        <button
          onClick={() => setIsRunning((prev) => !prev)}
          title={isRunning ? 'Pause Timer' : 'Start Focus Timer'}
          className="min-h-[36px] min-w-[36px] p-1.5 rounded-xl border-2 border-transparent hover:border-[#C8BFEB] dark:hover:border-[#2C2C38] hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] text-[#48436E] dark:text-[#B8B8C6] flex items-center justify-center transition-colors cursor-pointer"
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>

        {/* Timer Reset */}
        <button
          onClick={() => {
            setIsRunning(false);
            setTimerSeconds(25 * 60);
          }}
          title="Reset to 25 mins"
          className="min-h-[36px] min-w-[36px] p-1.5 rounded-xl border-2 border-transparent hover:border-[#C8BFEB] dark:hover:border-[#2C2C38] hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] text-[#48436E] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-5 bg-[#C8BFEB] dark:bg-[#2C2C38] mx-0.5" />

        {/* Scratchpad Toggle */}
        <button
          onClick={() => setIsScratchpadOpen((prev) => !prev)}
          className={`min-h-[36px] px-3 py-1 rounded-xl font-bold border-2 flex items-center gap-1.5 transition-all cursor-pointer ${
            isScratchpadOpen
              ? 'bg-[#6C5CE7] text-white border-[#4737C9] dark:bg-[#CCFF00] dark:text-[#09090B] dark:border-[#99BF00]'
              : 'border-transparent text-[#48436E] dark:text-[#B8B8C6] hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] hover:border-[#C8BFEB] dark:hover:border-[#2C2C38]'
          }`}
          title="Toggle Scratchpad & Derivation Notes"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Scratchpad</span>
        </button>

        <div className="w-px h-5 bg-[#C8BFEB] dark:bg-[#2C2C38] mx-0.5" />

        {/* Exit Zen Mode */}
        <button
          onClick={onExit}
          className="min-h-[36px] px-3 py-1 rounded-xl bg-[#FFE0E2] dark:bg-[#361116] hover:bg-[#FFD0D4] dark:hover:bg-[#4A181F] border-2 border-[#E86D72] dark:border-[#8F2833] text-rose-800 dark:text-rose-300 font-bold flex items-center gap-1 transition-colors cursor-pointer"
          title="Exit Zen Mode (or press Escape)"
        >
          <Minimize2 className="w-3 h-3" />
          <span>Exit Zen</span>
        </button>
      </div>

      {/* Main Study Canvas Stage */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8 pt-20">
        <div className="max-w-6xl mx-auto">
          {children}
        </div>
      </div>

      {/* Slide-out Scratchpad Drawer */}
      {isScratchpadOpen && (
        <div className="fixed right-4 bottom-4 top-20 w-80 sm:w-96 bg-[#FFFFFF] dark:bg-[#111114] rounded-2xl border-2 border-[#C8BFEB] dark:border-[#2C2C38] shadow-[0_6px_0_#C4B9EE] dark:shadow-[0_6px_0_#252530] p-4 flex flex-col z-50 animate-in slide-in-from-right-4 duration-200">
          <div className="flex items-center justify-between pb-2 border-b-2 border-[#ECE8FF] dark:border-[#2C2C38]">
            <div className="flex items-center gap-1.5 font-bold text-xs text-[#191536] dark:text-[#FFFFFF] uppercase tracking-wider">
              <Edit3 className="w-4 h-4 text-[#6C5CE7] dark:text-[#CCFF00]" />
              <span>Derivation Scratchpad</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => handleNotesChange('')}
                title="Clear notes"
                className="p-1.5 rounded-lg text-[#48436E] dark:text-[#9494A3] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsScratchpadOpen(false)}
                aria-label="Close scratchpad"
                className="p-1.5 rounded-lg text-[#48436E] dark:text-[#9494A3] hover:text-[#191536] dark:hover:text-[#FFFFFF] hover:bg-[#F7F5FF] dark:hover:bg-[#18181F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <textarea
            value={scratchNotes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Jot down rough calculations, variable substitution invariants, step-by-step limits..."
            className="flex-1 w-full bg-transparent p-2 text-xs font-mono text-[#191536] dark:text-[#FFFFFF] placeholder:text-[#5F5A88] dark:placeholder:text-[#9494A3] focus:outline-none resize-none mt-2"
          />

          <div className="pt-2 border-t-2 border-[#ECE8FF] dark:border-[#2C2C38] flex items-center justify-between text-[10px] text-[#48436E] dark:text-[#9494A3] tabular-nums">
            <span>Auto-saved to local memory</span>
            <span>{scratchNotes.length} chars</span>
          </div>
        </div>
      )}
    </div>
  );
};
