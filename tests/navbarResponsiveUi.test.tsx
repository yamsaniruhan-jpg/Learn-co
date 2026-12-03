// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from '../src/components/layout/Navbar';

const mocks = vi.hoisted(() => ({
  online: true,
  openSearch: vi.fn(),
  toggleTheme: vi.fn(),
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'scholar-1', role: 'student' },
    profile: {
      displayName: 'Ada Lovelace',
      email: 'ada@example.test',
      avatarUrl: '',
      role: 'student',
    },
    gamification: {
      xp: 240,
      level: 2,
      currentStreak: 4,
      dailyQuestionsSolvedToday: 3,
    },
    isAuthenticated: true,
    signOut: vi.fn(),
  }),
}));

vi.mock('../src/utils/offlineStorage', () => ({
  useNetworkStatus: () => ({ isOnline: mocks.online }),
}));

vi.mock('../src/components/common/PWAInstallButton', () => ({
  PWAInstallButton: () => <button type="button">Install app</button>,
}));

vi.mock('../src/components/common/AIUsageIndicator', () => ({
  AIUsageIndicator: () => <div>AI usage</div>,
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.online = true;
  mocks.openSearch.mockClear();
  mocks.toggleTheme.mockClear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

function renderNavbar() {
  return act(async () =>
    root.render(
      <Navbar
        activeTab="dashboard"
        setActiveTab={() => {}}
        onOpenSearch={mocks.openSearch}
        onOpenNotifications={() => {}}
        isDarkMode={false}
        onToggleTheme={mocks.toggleTheme}
        onOpenProfile={() => {}}
        onOpenAuthModal={() => {}}
      />
    )
  );
}

describe('responsive navigation controls', () => {
  it('keeps essential phone actions reachable while deferring dense telemetry', async () => {
    await renderNavbar();

    const search = container.querySelector('button[aria-label="Open search"]') as HTMLButtonElement;
    const notifications = container.querySelector('button[aria-label^="Notifications"]') as HTMLButtonElement;
    const theme = container.querySelector('button[aria-label="Toggle theme"]') as HTMLButtonElement;
    const account = container.querySelector('button[aria-label="User menu"]') as HTMLButtonElement;

    expect(search.className).toContain('h-11');
    expect(search.className).toContain('w-11');
    expect(notifications).toBeTruthy();
    expect(account.getAttribute('aria-haspopup')).toBe('menu');
    expect(container.querySelector('button[aria-label="Go to dashboard"]')).toBeTruthy();
    // Dense telemetry stays in the DOM for wide layouts but is hidden on phones.
    const quota = Array.from(container.querySelectorAll('div')).find(
      (element) => element.textContent === 'Quota22/25'
    );
    expect(quota?.className).toContain('hidden');
    expect(quota?.className).toContain('xl:flex');
    const xp = Array.from(container.querySelectorAll('div')).find(
      (element) => element.textContent === '240 XP'
    );
    expect(xp?.className).toContain('hidden');
    expect(xp?.className).toContain('xl:block');

    await act(async () => search.click());
    expect(mocks.openSearch).toHaveBeenCalledTimes(1);
    await act(async () => theme.click());
    expect(mocks.toggleTheme).toHaveBeenCalledTimes(1);
  });

  it('announces offline mode as a compact status', async () => {
    mocks.online = false;
    await renderNavbar();
    const status = container.querySelector('[role="status"][aria-label="Offline mode"]');
    expect(status).toBeTruthy();
    expect(status?.textContent).toContain('Offline');
  });
});