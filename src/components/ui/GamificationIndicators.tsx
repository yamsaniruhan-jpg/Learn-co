import React, { useState } from 'react';
import { Zap, Flame, ShieldCheck } from 'lucide-react';
import { DifficultyLevel } from '../../types';
import { StreakModal } from '../common/StreakModal';

export const XPIndicator: React.FC<{ xp: number; showIcon?: boolean; className?: string; size?: 'sm' | 'md' | 'lg' }> = ({
  xp,
  showIcon = true,
  className = '',
  size = 'md',
}) => {
  const sizeStyles = {
    sm: 'text-xs px-2.5 py-1 min-h-[36px] gap-1.5',
    md: 'text-xs sm:text-sm px-3.5 py-1.5 min-h-[40px] gap-2',
    lg: 'text-base px-4 py-2 min-h-[44px] gap-2.5 font-bold',
  };

  return (
    <div
      className={`inline-flex items-center rounded-lg bg-[#FFB84D] border-2 border-[#D4830D] text-[#191536] font-black tabular-nums shadow-[0_2px_0_#D4830D] select-none whitespace-nowrap ${sizeStyles[size]} ${className}`}
    >
      {showIcon && <Zap className="w-3.5 h-3.5 fill-[#191536] text-[#191536] shrink-0" />}
      <span>{xp.toLocaleString()} XP</span>
    </div>
  );
};

export const StreakIndicator: React.FC<{
  streak: number;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onClick?: () => void;
}> = ({
  streak,
  className = '',
  size = 'md',
  interactive = true,
  onClick,
}) => {
  const [showModal, setShowModal] = useState(false);

  const sizeStyles = {
    sm: 'text-xs px-2.5 py-1 min-h-[36px] gap-1.5',
    md: 'text-xs sm:text-sm px-3.5 py-1.5 min-h-[40px] gap-2',
    lg: 'text-base px-4 py-2 min-h-[44px] gap-2.5 font-bold',
  };

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else if (interactive) {
      setShowModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Click to view daily streak details & rules"
        className={`inline-flex items-center rounded-lg bg-[#FFFFFF] dark:bg-[#18181F] border-2 border-[#FFB84D] text-[#191536] dark:text-[#FFFFFF] font-black tabular-nums shadow-[0_2px_0_#D4830D] select-none whitespace-nowrap transition-transform hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer ${sizeStyles[size]} ${className}`}
      >
        <Flame className="w-3.5 h-3.5 fill-[#FF9F43] text-[#FF9F43] shrink-0" />
        <span>{streak}d Streak</span>
      </button>

      {showModal && <StreakModal isOpen={showModal} onClose={() => setShowModal(false)} />}
    </>
  );
};

export const MasteryIndicator: React.FC<{ score: number; className?: string; showLabel?: boolean }> = ({
  score,
  className = '',
  showLabel = true,
}) => {
  let color = 'text-white bg-[#E53935] border-[#B71C1C]';
  let label = 'Developing';

  if (score >= 80) {
    color = 'text-white bg-[#2FA87A] border-[#1E7A57]';
    label = 'Mastered';
  } else if (score >= 60) {
    color = 'text-white bg-[#6C5CE7] border-[#4737C9]';
    label = 'Proficient';
  } else if (score >= 40) {
    color = 'text-[#191536] bg-[#FFB84D] border-[#D4830D]';
    label = 'Practicing';
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums border-2 whitespace-nowrap ${color} ${className}`}
    >
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
      <span>{score}%</span>
      {showLabel && <span>· {label}</span>}
    </div>
  );
};

export const DifficultyBadge: React.FC<{ difficulty: DifficultyLevel; className?: string }> = ({
  difficulty,
  className = '',
}) => {
  const config = {
    easy: { label: 'Easy', bg: 'bg-[#2FA87A] text-white border-[#1E7A57]' },
    easy_medium: { label: 'Easy-Med', bg: 'bg-[#00B8A9] text-white border-[#007D73]' },
    medium: { label: 'Medium', bg: 'bg-[#6C5CE7] text-white border-[#4737C9]' },
    medium_hard: { label: 'Med-Hard', bg: 'bg-[#FFB84D] text-[#191536] border-[#D4830D]' },
    hard: { label: 'Hard', bg: 'bg-[#E53935] text-white border-[#B71C1C]' },
  };

  const item = config[difficulty] || config.medium;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-black border-2 ${item.bg} ${className}`}
    >
      {item.label}
    </span>
  );
};
