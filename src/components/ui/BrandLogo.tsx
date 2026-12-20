import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md', showWordmark = true, className = '', wordmarkClassName = '',
}) => (
  <span className={`brand-lockup brand-${size} ${className}`}>
    <img src="/logo-mark.png" alt={showWordmark ? '' : 'LearnCo'} width="38" height="38" />
    {showWordmark && <span className={wordmarkClassName}>LearnCo</span>}
  </span>
);
