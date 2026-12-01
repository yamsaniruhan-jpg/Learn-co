/**
 * JavaScript design values for consumers that cannot use CSS custom properties.
 * The shared UI palette lives in src/index.css. Keep overlapping values aligned;
 * this file duplicates values rather than importing CSS at runtime.
 */

export const DESIGN_TOKENS = {
  brand: {
    name: 'Learn.co',
    tagline: 'Intelligent STEM Learning Operating System',
    version: '2.0.0',
  },
  colors: {
    // Matches `--color-brand*` in src/index.css. The old indigo ramp was wrong.
    primary: {
      DEFAULT: '#6C5CE7',
      soft: '#8577ED',
      deep: '#5B4BC4',
      dark: '#8577ED', // the app lightens the brand colour in dark mode
    },
    // Semantic surfaces, mirroring the CSS custom properties in index.css.
    surface: {
      canvas: '#F3F0FF',
      surface: '#FFFFFF',
      subtle: '#EAE5FC',
      canvasDark: '#09090B',
      surfaceDark: '#111114',
      subtleDark: '#18181F',
    },
    text: {
      primary: '#191536',
      secondary: '#48436E',
      muted: '#5F5A88',
      primaryDark: '#FFFFFF',
      secondaryDark: '#B8B8C6',
    },
    border: {
      subtle: '#D8D1F5',
      strong: '#9D91DB',
      dark: '#2C2C38',
    },
    status: {
      success: '#2FA87A',
      error: '#E53935',
      warning: '#FFB84D',
      accent: '#00B8A9',
    },
    accent: {
      cyan: '#06b6d4',
      emerald: '#10b981',
      amber: '#f59e0b',
      rose: '#f43f5e',
      violet: '#8b5cf6',
      orange: '#f97316',
    },
    gamification: {
      xpGold: '#f59e0b',
      xpGoldLight: '#fef3c7',
      streakFlame: '#f97316',
      streakFlameLight: '#ffedd5',
      masteryEmerald: '#10b981',
      masteryEmeraldLight: '#d1fae5',
    },
    subjects: {
      math: {
        primary: '#4f46e5',
        light: '#eef2ff',
        border: '#c7d2fe',
        label: 'Mathematics',
      },
      cs: {
        primary: '#f59e0b',
        light: '#fffbeb',
        border: '#fde68a',
        label: 'Computer Science',
      },
      physics: {
        primary: '#0284c7',
        light: '#f0f9ff',
        border: '#bae6fd',
        label: 'Physics',
      },
      chemistry: {
        primary: '#059669',
        light: '#ecfdf5',
        border: '#a7f3d0',
        label: 'Chemistry',
      },
      biology: {
        primary: '#e11d48',
        light: '#fff1f2',
        border: '#fecdd3',
        label: 'Biology',
      },
    },
  },
  spacing: {
    0: '0px',
    1: '4px',
    2: '8px',
    3: '12px',
    4: '16px',
    5: '20px',
    6: '24px',
    8: '32px',
    10: '40px',
    12: '48px',
    16: '64px',
    20: '80px',
  },
  borderRadius: {
    none: '0px',
    sm: '6px',
    md: '10px',
    lg: '14px',
    xl: '18px',
    '2xl': '24px',
    full: '9999px',
  },
  typography: {
    // These are the fonts actually loaded in index.html.
    fontFamily: {
      sans: ['Nunito', 'Poppins', 'system-ui', '-apple-system', 'sans-serif'],
      display: ['Poppins', 'Nunito', 'system-ui', '-apple-system', 'sans-serif'],
      mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
    },
    fontSizes: {
      xs: '0.75rem',     // 12px
      sm: '0.875rem',    // 14px
      base: '1rem',      // 16px
      lg: '1.125rem',    // 18px
      xl: '1.25rem',     // 20px
      '2xl': '1.5rem',   // 24px
      '3xl': '1.875rem', // 30px
      '4xl': '2.25rem',  // 36px
      '5xl': '3rem',     // 48px
    },
  },
  shadows: {
    sm: '0 2px 0 #D8D0F5',
    card: '0 4px 0 #D0C6F2',
    elevated: '0 6px 0 #C4B9EE',
    modal: '0 8px 0 #B6A9E8',
    glow: '0 4px 0 #4B3CC4',
    glowXp: '0 4px 0 #D97706',
  },
  transitions: {
    fast: '150ms cubic-bezier(0.4, 0, 0.2, 1)',
    standard: '250ms cubic-bezier(0.4, 0, 0.2, 1)',
    slow: '400ms cubic-bezier(0.4, 0, 0.2, 1)',
  },
  breakpoints: {
    mobile: '320px',
    tablet: '768px',
    laptop: '1024px',
    desktop: '1280px',
    wide: '1536px',
  },
};
