import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface AnimatedNumberProps {
  value: number;
  suffix?: string;
  className?: string;
  locale?: string;
}

/** Layout-stable number transition: only visual properties animate. */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({ value, suffix = '', className = '', locale }) => {
  const reduceMotion = useReducedMotion();
  const formatted = Number.isFinite(value) ? value.toLocaleString(locale) : '0';
  return (
    <motion.span
      key={`${formatted}${suffix}`}
      className={`inline-block align-baseline tabular-nums ${className}`}
      initial={reduceMotion ? false : { opacity: 0.45, y: 5, filter: 'blur(2px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 28, mass: 0.55 }}
      aria-label={`${formatted}${suffix}`}
    >
      {formatted}{suffix}
    </motion.span>
  );
};
