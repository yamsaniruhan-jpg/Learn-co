// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useWorkspaceRoute } from '../src/hooks/useWorkspaceRoute';

let latest: ReturnType<typeof useWorkspaceRoute>;
let root: Root;
let container: HTMLDivElement;

function Probe() {
  latest = useWorkspaceRoute();
  return <output data-testid="route">{latest.route.tab}</output>;
}

beforeEach(async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '/#planner');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<Probe />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  window.history.replaceState(null, '', '/');
});

describe('workspace browser-history synchronization', () => {
  it('updates the active workspace view when browser Back/Forward emits popstate', async () => {
    expect(latest.route.tab).toBe('planner');

    await act(async () => {
      window.history.pushState(null, '', '/#copilot');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(latest.route.tab).toBe('copilot');

    await act(async () => {
      window.history.pushState(null, '', '/#study-rooms');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(latest.route.tab).toBe('study-rooms');
  });

  it('continues to respond to direct hash changes', async () => {
    await act(async () => {
      window.location.hash = '#create';
    });
    expect(latest.route.tab).toBe('create');
  });

  it('keeps programmatic navigation and route state synchronized', async () => {
    await act(async () => latest.navigate('planner'));
    expect(latest.route.tab).toBe('planner');
    expect(window.location.hash).toBe('#planner');
  });
});
