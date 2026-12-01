import React, { useEffect, useState } from 'react';
import { safeAvatarUrl } from '../../utils/avatarSafety';

export interface AvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  status?: 'online' | 'offline' | 'busy';
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  size = 'md',
  className = '',
  status,
}) => {
  const safeSrc = safeAvatarUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | undefined>();
  useEffect(() => setFailedSrc(undefined), [safeSrc]);
  const sizeStyles = {
    sm: 'w-7 h-7 text-xs',
    md: 'w-9 h-9 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-lg',
  };

  const getInitials = (text: string) => {
    return text
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  return (
    <div className={`relative inline-flex select-none shrink-0 ${className}`}>
      {safeSrc && failedSrc !== safeSrc ? (
        <img
          src={safeSrc}
          alt={name}
          onError={() => setFailedSrc(safeSrc)}
          className={`${sizeStyles[size]} rounded-full object-cover border-2 border-[#FFFFFF] dark:border-[#111114]`}
        />
      ) : (
        <div
          className={`${sizeStyles[size]} rounded-full bg-[#6C5CE7] dark:bg-[#1E1E26] border-2 border-[#4737C9] dark:border-[#CCFF00] text-white dark:text-[#CCFF00] font-bold flex items-center justify-center`}
        >
          {getInitials(name)}
        </div>
      )}
      {status && (
        <span
          className={`absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full border-2 border-[#FFFFFF] dark:border-[#111114] ${
            status === 'online'
              ? 'bg-emerald-500'
              : status === 'busy'
              ? 'bg-amber-500'
              : 'bg-slate-400'
          }`}
        />
      )}
    </div>
  );
};
