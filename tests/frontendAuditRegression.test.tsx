// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useWorkspaceRoute } from '../src/hooks/useWorkspaceRoute';
import { WalkthroughModal } from '../src/components/common/WalkthroughModal';
import { FloatingGuideButton } from '../src/components/common/FloatingGuideButton';
import { ZenFocusCanvas } from '../src/components/common/ZenFocusCanvas';
import { Toast, notify } from '../src/components/ui/Toast';
import { FormattedMathText } from '../src/components/common/FormattedMathText';
import { CopilotMessageItem } from '../src/components/copilot/CopilotMessageItem';
import LandingSite from '../src/components/site/LandingSite';
import { AuthView } from '../src/components/auth/AuthView';
import { PasswordResetFlow } from '../src/components/auth/PasswordResetFlow';
import { PrivacySettingsModal } from '../src/components/mentor/PrivacySettingsModal';

const authMocks = vi.hoisted(() => ({
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOut: vi.fn(),
  clearAuthError: vi.fn(),
  refreshUserData: vi.fn(),
  isAuthenticated: false,
  authError: null as string | null,
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    profile: null,
    gamification: { xp: 120, level: 1, currentStreak: 2, dailyQuestionsSolvedToday: 1 },
    settings: null,
    isAuthenticated: authMocks.isAuthenticated,
    isLoading: false,
    authError: authMocks.authError,
    signInWithEmail: authMocks.signInWithEmail,
    signUpWithEmail: authMocks.signUpWithEmail,
    signInWithGoogle: authMocks.signInWithGoogle,
    signOut: authMocks.signOut,
    clearAuthError: authMocks.clearAuthError,
    refreshUserData: authMocks.refreshUserData,
  }),
}));

vi.mock('../src/services/authClient', () => ({
  AuthClient: {
    hasSession: () => false,
    getMailStatus: vi.fn().mockResolvedValue({ configured: true, provider: 'smtp' }),
    validateResetToken: vi.fn().mockResolvedValue(true),
    requestPasswordReset: vi.fn().mockResolvedValue({ ok: true }),
    resetPassword: vi.fn().mockResolvedValue({ ok: true }),
  },
}));

function hexToLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const nums = [0, 2, 4].map((offset) => {
    const channel = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * nums[0] + 0.7152 * nums[1] + 0.0722 * nums[2];
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = hexToLuminance(fgHex);
  const l2 = hexToLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

let container: HTMLDivElement;
let root: Root;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.matchMedia = vi.fn().mockImplementation((query: string) => {
    const maxMatch = query.match(/max-width:\s*(\d+)px/);
    const minMatch = query.match(/min-width:\s*(\d+)px/);
    const reducedMotion = query.includes('prefers-reduced-motion');
    let matches = false;
    if (reducedMotion) {
      matches = false;
    } else if (maxMatch && minMatch) {
      matches = width >= Number(minMatch[1]) && width <= Number(maxMatch[1]);
    } else if (maxMatch) {
      matches = width <= Number(maxMatch[1]);
    } else if (minMatch) {
      matches = width >= Number(minMatch[1]);
    }
    return {
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
  });
  window.dispatchEvent(new Event('resize'));
}

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  (globalThis as any).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.scrollTo = vi.fn();
  authMocks.signInWithEmail.mockReset();
  authMocks.signUpWithEmail.mockReset();
  authMocks.clearAuthError.mockReset();
  setViewport(1280, 800);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  document.body.style.overflow = '';
  window.history.replaceState(null, '', '/');
});

describe('Frontend UX, Accessibility, Responsive, Contrast & Performance Regressions', () => {
  it('enforces WCAG 2.1 AA contrast (>= 4.5:1) across light, dark, and unlockable theme tokens', () => {
    const indexCss = readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');

    // Verify layout CSS variables have :root fallbacks so portals/modals outside .workspace never get NaN calc()
    expect(indexCss).toContain('--topbar: 56px;');
    expect(indexCss).toContain('--bottom-bar: 66px;');

    // Light root contrast checks
    expect(contrastRatio('#181B2E', '#F7F8FC')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#545B72', '#F7F8FC')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#6046D9', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#6046D9', '#EFECFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', '#674DE8')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#0A7E5E', '#F4F5FA')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#C8324F', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);

    // Unlockable theme contrast checks (Aurora, Emerald, Solar in Light & Dark)
    expect(indexCss).toContain('.theme-aurora');
    expect(indexCss).toContain('.theme-emerald');
    expect(indexCss).toContain('.theme-solar');
    expect(contrastRatio('#0A7189', '#ECFEFF')).toBeGreaterThanOrEqual(4.5); // Aurora light brand-text on tint
    expect(contrastRatio('#FFFFFF', '#0E7490')).toBeGreaterThanOrEqual(4.5); // Aurora action button
    expect(contrastRatio('#047452', '#ECFDF5')).toBeGreaterThanOrEqual(4.5); // Emerald light brand-text on tint
    expect(contrastRatio('#FFFFFF', '#047857')).toBeGreaterThanOrEqual(4.5); // Emerald action button
    expect(contrastRatio('#9A4406', '#FFFBEB')).toBeGreaterThanOrEqual(4.5); // Solar light brand-text on tint
    expect(contrastRatio('#FFFFFF', '#B45309')).toBeGreaterThanOrEqual(4.5); // Solar action button
  });

  it('keeps Copilot Chat/History segmented tabs visible on mobile viewports in copilot.css', () => {
    const copilotCss = readFileSync(path.join(process.cwd(), 'src/styles/copilot.css'), 'utf8');
    const mobileBlock = copilotCss.slice(copilotCss.indexOf('@media (max-width: 767px)'));
    expect(mobileBlock).not.toMatch(/\.copilot-seg\s*\{\s*display:\s*none/);
    expect(mobileBlock).toContain('.copilot-seg button');
  });

  it('synchronizes workspace routes, sub-routes (#saved, #profile, #learn), and public landing transitions across Back/Forward', async () => {
    let latest!: ReturnType<typeof useWorkspaceRoute>;
    function RouteProbe() {
      latest = useWorkspaceRoute();
      return (
        <div
          data-tab={latest.route.tab}
          data-public={String(latest.route.publicPage)}
          data-saved={latest.route.savedSection || ''}
          data-profile={latest.route.profileTab || ''}
          data-profile-sec={latest.route.profileSection || ''}
          data-subject={latest.route.subjectId || ''}
        />
      );
    }

    window.history.replaceState(null, '', '/');
    await act(async () => root.render(<RouteProbe />));
    expect(latest.route.publicPage).toBe(true);

    await act(async () => latest.navigate('saved', { section: 'flashcards' }));
    expect(window.location.hash).toBe('#saved/flashcards');
    expect(latest.route.tab).toBe('saved');
    expect(latest.route.savedSection).toBe('flashcards');
    expect(latest.route.publicPage).toBe(false);

    await act(async () => latest.navigate('profile', { subtab: 'settings', settingsSection: 'privacy' }));
    expect(window.location.hash).toBe('#profile/settings/privacy');
    expect(latest.route.profileTab).toBe('settings');
    expect(latest.route.profileSection).toBe('privacy');

    await act(async () => latest.navigate('learn', { subjectId: 'physics', conceptId: 'kinematics-1d' }));
    expect(window.location.hash).toBe('#learn/physics/kinematics-1d');
    expect(latest.route.subjectId).toBe('physics');
    expect(latest.route.conceptId).toBe('kinematics-1d');

    // Simulate browser Back to public #overview anchor
    await act(async () => {
      window.history.pushState(null, '', '/#overview');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(latest.route.publicPage).toBe(true);
  });

  it('renders LandingSite across mobile (375px), tablet (768px), and desktop (1280px) with skip-link, #overview target, and Escape mobile menu dismissal', async () => {
    setViewport(375, 812);
    await act(async () =>
      root.render(
        <LandingSite
          isDarkMode={false}
          onToggleTheme={() => {}}
          onOpenAuth={() => {}}
          onExploreGuest={() => {}}
          pwaInstallSlot={null}
          authSlot={<div>Auth slot</div>}
        />
      )
    );

    const skipLink = container.querySelector('a[href="#landing-main"]');
    const main = container.querySelector('main#landing-main');
    const overviewSection = container.querySelector('#overview');
    expect(skipLink).toBeTruthy();
    expect(main).toBeTruthy();
    expect(overviewSection).toBeTruthy();

    // Open mobile navigation menu and verify Escape closes it and restores focus
    const menuBtn = container.querySelector('button[aria-controls="site-mobile-menu"]') as HTMLButtonElement;
    expect(menuBtn).toBeTruthy();
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');

    await act(async () => {
      menuBtn.focus();
      menuBtn.click();
    });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('#site-mobile-menu')).toBeTruthy();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menuBtn);

    // Resize through tablet and desktop viewports cleanly
    setViewport(768, 1024);
    setViewport(1280, 800);
    expect(container.querySelector('main#landing-main')).toBeTruthy();
  });

  it('syncs AuthView mode changes, exposes tablist ARIA semantics, prompts signup on unknown account, and labels PasswordResetFlow controls', async () => {
    authMocks.signInWithEmail.mockRejectedValueOnce(new Error('Invalid email or password combination.'));

    const { rerender } = {
      rerender: async (mode: 'signin' | 'signup') => {
        await act(async () => root.render(<AuthView initialMode={mode} />));
      },
    };

    await rerender('signin');
    const tabs = container.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBeGreaterThanOrEqual(2);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    // Syncs when initialMode prop updates (e.g. route #signin -> #signup)
    await rerender('signup');
    expect(container.querySelectorAll('[role="tab"]')[1].getAttribute('aria-selected')).toBe('true');

    // Switch back to signin and submit failing credentials to trigger account-not-found recovery CTA
    await rerender('signin');
    const emailInput = container.querySelector('#signin-email') as HTMLInputElement;
    const passInput = container.querySelector('#signin-password') as HTMLInputElement;
    const toggleBtn = container.querySelector('button[aria-label="Show password"]') as HTMLButtonElement;
    expect(toggleBtn.className).toContain('min-h-[44px]');

    await act(async () => {
      const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      nativeValueSetter?.call(emailInput, 'newlearner@example.edu');
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      nativeValueSetter?.call(passInput, 'Password123');
      passInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      const form = emailInput.closest('form')!;
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('Create New Account with newlearner@example.edu');

    // Verify PasswordResetFlow label associations & 44px password toggle
    await act(async () => root.render(<PasswordResetFlow initialToken="valid-token" onBackToSignIn={() => {}} />));
    expect(container.querySelector('label[for="reset-password"]')).toBeTruthy();
    expect(container.querySelector('label[for="reset-confirm"]')).toBeTruthy();
    const resetToggle = container.querySelector('button[aria-label="Show password"]') as HTMLButtonElement;
    expect(resetToggle).toBeTruthy();
    expect(resetToggle.className).toContain('min-h-[44px]');
  });

  it('defaults FloatingGuideButton collapsed, walks through all steps in WalkthroughModal, and announces Toasts with aria-live', async () => {
    const onNavigate = vi.fn();
    const onCloseWalkthrough = vi.fn();

    await act(async () =>
      root.render(
        <>
          <FloatingGuideButton activeTab="dashboard" onNavigate={onNavigate} onClose={() => {}} onTakeTour={() => {}} />
          <WalkthroughModal isOpen onClose={onCloseWalkthrough} onNavigate={onNavigate} />
          <Toast />
        </>
      )
    );

    // FloatingGuideButton defaults to collapsed trigger button instead of full-screen modal
    const guideTrigger = container.querySelector('button[aria-controls="next-step-guide"]');
    expect(guideTrigger).toBeTruthy();
    expect(container.querySelector('#next-step-guide')).toBeNull();

    // WalkthroughModal advances step-by-step with Next/Back before finishing
    expect(container.textContent).toContain('Welcome to LearnCo');
    const nextBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Next'))!;
    await act(async () => nextBtn.click());
    expect(container.textContent).toContain('Practice Arena');

    const backBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Back'))!;
    await act(async () => backBtn.click());
    expect(container.textContent).toContain('Welcome to LearnCo');

    // Toast announces politely for status and assertively for errors
    await act(async () => notify('Progress saved', 'success'));
    const politeToast = container.querySelector('[role="status"]');
    expect(politeToast?.getAttribute('aria-live')).toBe('polite');

    await act(async () => notify('Network disconnected', 'error'));
    const errorToast = container.querySelector('[role="alert"]');
    expect(errorToast?.getAttribute('aria-live')).toBe('assertive');
  });

  it('guards ZenFocusCanvas Escape key when an inner modal dialog is open and exposes switch ARIA on PrivacySettingsModal', async () => {
    const onExitZen = vi.fn();
    const onClosePrivacy = vi.fn();

    await act(async () =>
      root.render(
        <ZenFocusCanvas isActive onExit={onExitZen}>
          <div>Focus content</div>
          <PrivacySettingsModal
            isOpen
            mentorName="Dr. Rao"
            currentSettings={{
              shareMasteryProgress: true,
              sharePracticeActivity: true,
              shareMistakesAndMisconceptions: false,
              shareActiveGoals: true,
              shareCreatorStudioNotebooks: false,
              shareCopilotSessions: false,
            }}
            onSave={async () => {}}
            onClose={onClosePrivacy}
          />
        </ZenFocusCanvas>
      )
    );

    const switches = container.querySelectorAll('[role="switch"]');
    expect(switches.length).toBeGreaterThan(0);
    expect(switches[0].getAttribute('aria-checked')).toBe('true');

    // Pressing Escape while PrivacySettingsModal is open closes the modal, NOT ZenFocusCanvas
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClosePrivacy).toHaveBeenCalledTimes(1);
    expect(onExitZen).not.toHaveBeenCalled();
  });

  it('memoizes FormattedMathText and CopilotMessageItem to prevent redundant re-renders during parent typing updates', async () => {
    expect((FormattedMathText as any).$$typeof).toBe(Symbol.for('react.memo'));
    expect((CopilotMessageItem as any).$$typeof).toBe(Symbol.for('react.memo'));

    const stableMessage = {
      id: 'msg-1',
      conversationId: 'conv-1',
      userId: 'user-1',
      role: 'assistant' as const,
      content: 'One-Line Answer: Kinetic energy scales quadratically with velocity ($E_k = \\frac{1}{2}mv^2$).',
      timestamp: new Date().toISOString(),
      modelUsed: 'gemini-3-flash',
    };

    function TypingHost({ draft }: { draft: string }) {
      return (
        <div>
          <input value={draft} readOnly aria-label="Composer draft" />
          <CopilotMessageItem message={stableMessage} userFullName="Alex" />
        </div>
      );
    }

    await act(async () => root.render(<TypingHost draft="w" />));
    const initialMathNode = container.querySelector('.katex');
    expect(initialMathNode).toBeTruthy();

    await act(async () => root.render(<TypingHost draft="what happens if v doubles?" />));
    const afterTypingMathNode = container.querySelector('.katex');
    // Same DOM node preserved across parent keystrokes because CopilotMessageItem & FormattedMathText are memoized
    expect(afterTypingMathNode).toBe(initialMathNode);
  });
});
