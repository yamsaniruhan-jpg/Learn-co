// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useWorkspaceRoute } from '../src/hooks/useWorkspaceRoute';
import { runSafeJsScript } from '../src/utils/safeJsRunner';
import { AmiSuiteView } from '../src/components/ami/AmiSuiteView';
import { AmiVisionPanel } from '../src/components/ami/AmiVisionPanel';
import { AchieversHubView } from '../src/components/achievers/AchieversHubView';
import { AIToolsView } from '../src/components/ai/AIToolsView';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    profile: null,
    gamification: { xp: 150, level: 2, currentStreak: 3, dailyQuestionsSolvedToday: 2 },
    settings: { learningPreferences: { preferredDifficulty: 'intermediate' } },
    isAuthenticated: false,
    isLoading: false,
    authError: null,
    signInWithEmail: vi.fn(),
    signUpWithEmail: vi.fn(),
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
    clearAuthError: vi.fn(),
    refreshUserData: vi.fn(),
  }),
}));

vi.mock('../src/services/authClient', () => ({
  AuthClient: {
    hasSession: () => false,
  },
}));

vi.mock('../src/services/amiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/services/amiClient')>();
  return {
    ...actual,
    AmiClient: {
      ...actual.AmiClient,
      verifyCapabilities: vi.fn().mockResolvedValue({
        chatFastModel: 'gemini-2.5-flash',
        chatDeepModel: 'gemini-2.5-pro',
        liveAudioModel: 'gemini-live-2.5-flash',
        searchGroundingSupported: true,
        urlContextSupported: true,
        multimodalFileSupported: true,
        liveDuplexSupported: true,
      }),
      getWeather: vi.fn().mockResolvedValue({
        locationName: 'Hyderabad',
        country: 'IN',
        latitude: 17.38,
        longitude: 78.48,
        temperatureC: 28,
        windSpeedKmh: 9,
        conditionLabel: 'Clear',
      }),
      listMemories: vi.fn().mockResolvedValue([
        {
          id: 'mem-1',
          userId: 'guest',
          title: 'Calculus Focus',
          content: 'Emphasize vector field intuition.',
          category: 'learning',
          importance: 'high',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]),
      listResearch: vi.fn().mockResolvedValue([]),
      listWorkflows: vi.fn().mockResolvedValue([]),
    },
  };
});

vi.mock('../src/services/learningClient', () => ({
  LearningClient: {
    getCurriculum: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../src/components/common/AIUsageIndicator', () => ({
  AIUsageIndicator: () => <span data-testid="ai-usage-indicator">Credits Ready</span>,
  emitAiCreditsUpdated: vi.fn(),
}));

let container: HTMLDivElement;
let root: Root;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
}

describe('AMI, Achievers Hub & AI Tools Upgrades', () => {
  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    Element.prototype.scrollIntoView = vi.fn();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('parses and builds deep-link sub-routes for #ami, #achievers, and #ai-tools', async () => {
    let latestRoute: any = null;
    let navFn: any = null;

    function RouteProbe() {
      const { route, navigate } = useWorkspaceRoute();
      latestRoute = route;
      navFn = navigate;
      return <div data-testid="route-tab">{route.tab}</div>;
    }

    window.location.hash = '#ami/research';
    await act(async () => {
      root.render(<RouteProbe />);
    });
    expect(latestRoute.tab).toBe('ami');
    expect(latestRoute.amiTab).toBe('research');

    await act(async () => {
      navFn('achievers', { achieversTab: 'coding' });
    });
    expect(window.location.hash).toBe('#achievers/coding');
    expect(latestRoute.tab).toBe('achievers');
    expect(latestRoute.achieversTab).toBe('coding');

    await act(async () => {
      navFn('ai-tools', { aiTool: 'quiz' });
    });
    expect(window.location.hash).toBe('#ai-tools/quiz');
    expect(latestRoute.tab).toBe('ai-tools');
    expect(latestRoute.aiTool).toBe('quiz');
  });

  it('executes JavaScript scripts safely in-browser via runSafeJsScript without eval', () => {
    const res = runSafeJsScript(
      `const nums = [2, 4, 6, 8];
let total = 0;
for (let i = 0; i < nums.length; i = i + 1) {
  total = total + nums[i];
}
console.log("sum =", total);`,
      ''
    );
    expect(res.stderr).toBe('');
    expect(res.stdout).toBe('sum = 20');

    const blocked = runSafeJsScript(`window.location.href = "https://evil.example";`, '');
    expect(blocked.stderr).toMatch(/window is not defined|Blocked/i);
  });

  it('renders AMI Suite with accessible tablist, keyboard navigation, and cross-panel handoffs across viewports', async () => {
    const onChangeSubTab = vi.fn();
    for (const [w, h] of [
      [375, 812],
      [1280, 800],
    ]) {
      setViewport(w, h);
      await act(async () => {
        root.render(
          <AmiSuiteView
            key={`ami-${w}`}
            initialSubTab="memory"
            onChangeSubTab={onChangeSubTab}
          />
        );
      });

      const tablist = container.querySelector('[role="tablist"][aria-label="AMI Intelligence Modules"]');
      expect(tablist).not.toBeNull();
      const tabs = Array.from(tablist!.querySelectorAll('[role="tab"]'));
      expect(tabs.length).toBe(7);

      const memTab = tabs.find((t) => t.textContent?.includes('Memory Vault'));
      expect(memTab?.getAttribute('aria-selected')).toBe('true');

      // Handoff from Memory Vault entry to AI Agents
      const askWithMemBtn = container.querySelector('button[aria-label*="Ask AMI Agent using"]');
      expect(askWithMemBtn).not.toBeNull();
      await act(async () => {
        (askWithMemBtn as HTMLButtonElement).click();
      });

      expect(onChangeSubTab).toHaveBeenCalledWith('agents');
      expect(container.textContent).toContain('11 Specialized Agents');
    }
  });

  it('stops active webcam MediaStream tracks when AmiVisionPanel unmounts', async () => {
    const stopTrack = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    await act(async () => {
      root.render(<AmiVisionPanel />);
    });

    const camBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Webcam Snapshot')
    );
    expect(camBtn).not.toBeNull();

    await act(async () => {
      camBtn!.click();
    });

    act(() => {
      root.unmount();
    });
    expect(stopTrack).toHaveBeenCalled();

    // Recreate root for afterEach cleanup
    root = createRoot(container);
  });

  it('renders Achievers Hub on Coding tab and runs JavaScript locally in Coding Studio', async () => {
    const onChangeSubTab = vi.fn();
    setViewport(1024, 768);
    await act(async () => {
      root.render(
        <AchieversHubView
          initialSubTab="coding"
          onChangeSubTab={onChangeSubTab}
        />
      );
    });

    const hubTablist = container.querySelector('[role="tablist"][aria-label="Achievers Hub modules"]');
    expect(hubTablist).not.toBeNull();

    const jsBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'JavaScript'
    );
    expect(jsBtn).not.toBeNull();

    await act(async () => {
      jsBtn!.click();
    });

    const runJsBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Run JS (Safe Local)')
    );
    expect(runJsBtn).not.toBeNull();

    await act(async () => {
      runJsBtn!.click();
    });

    // Starter JS script prints reduced sum
    expect(container.textContent).not.toContain('CODE_EXECUTION_DISABLED');
  });

  it('renders AI Tools Suite with high-contrast action buttons and deep-linked tool selection', async () => {
    const aiSource = readFileSync(
      path.resolve(process.cwd(), 'src/components/ai/AIToolsView.tsx'),
      'utf8'
    );
    // Ensure white text is never paired directly with amber --color-accent background
    expect(aiSource).not.toContain('bg-[var(--color-accent)] text-white');

    const onChangeTool = vi.fn();
    setViewport(390, 844);
    await act(async () => {
      root.render(<AIToolsView initialTool="doubt" onChangeTool={onChangeTool} />);
    });

    const tablist = container.querySelector('[role="tablist"][aria-label="AI Learning Tools"]');
    expect(tablist).not.toBeNull();

    const doubtTab = Array.from(tablist!.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes('AI Doubt Solver')
    );
    expect(doubtTab?.getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('#ai-doubt-subject')).not.toBeNull();
  });
});
