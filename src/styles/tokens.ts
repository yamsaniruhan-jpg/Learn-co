/**
 * JavaScript design values for consumers that cannot use CSS custom properties.
 * The shared UI palette lives in src/index.css. Keep overlapping values aligned;
 * this file duplicates values rather than importing CSS at runtime.
 */

export const DESIGN_TOKENS = {
  brand: {
    name: 'LearnCo',
    tagline: 'Your AI learning workspace',
    version: '2.0.0',
  },
  colors: {
    // Matches `--color-brand*` in src/index.css. The old indigo ramp was wrong.
    primary: {
      DEFAULT: '#6C5CE7',
      soft: '#8577ED',
      deep: '#5B4BC4',
      dark: '#A393FF', // the app lightens the brand colour in dark mode
    },
    // Semantic surfaces, mirroring the CSS custom properties in index.css.
    surface: {
      canvas: '#F7F8FC',
      surface: '#FFFFFF',
      subtle: '#F4F5FA',
      canvasDark: '#101119',
      surfaceDark: '#191B27',
      subtleDark: '#222536',
    },
    text: {
      primary: '#181B2E',
      secondary: '#545B72',
      muted: '#6A7085',
      primaryDark: '#FFFFFF',
      secondaryDark: '#C1C5D8',
    },
    border: {
      subtle: '#EDEFF5',
      strong: '#CDD1E0',
      dark: '#2F3347',
    },
    status: {
      success: '#0A7E5E',
      error: '#C8324F',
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
    sm: '4px',
    md: '8px',
    lg: '10px',
    xl: '13px',
    '2xl': '18px',
    full: '9999px',
  },
  typography: {
    // These are the fonts actually used in index.css.
    fontFamily: {
      sans: ['DM Sans', 'system-ui', '-apple-system', 'sans-serif'],
      display: ['DM Sans', 'system-ui', '-apple-system', 'sans-serif'],
      mono: ['ui-monospace', 'monospace'],
    },
    fontSizes: {
      caption: '0.75rem',
      xs: '0.8125rem',
      sm: '0.90625rem',
      base: '1rem',      // 16px
      lg: '1.125rem',    // 18px
      xl: '1.25rem',     // 20px
      '2xl': '1.5rem',   // 24px
      '3xl': '1.875rem', // 30px
      '4xl': '2.25rem',  // 36px
      '5xl': '3rem',     // 48px
    },
  },
  // Soft layered elevation — mirrors `--elev-*` in src/index.css.
  shadows: {
    sm: '0 2px 5px rgb(33 38 74 / 3%), 0 1px 2px rgb(33 38 74 / 2%)',
    card: '0 5px 20px rgb(33 38 74 / 6%), 0 1px 3px rgb(33 38 74 / 3%)',
    elevated: '0 18px 60px rgb(27 28 63 / 14%), 0 4px 12px rgb(27 28 63 / 7%)',
    modal: '0 18px 60px rgb(27 28 63 / 14%), 0 4px 12px rgb(27 28 63 / 7%)',
    glow: '0 5px 12px rgb(103 77 232 / 20%)',
    glowXp: '0 4px 12px rgba(255, 184, 77, 0.35), 0 12px 28px rgba(255, 184, 77, 0.2)',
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
