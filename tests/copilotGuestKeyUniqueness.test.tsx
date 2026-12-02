// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CopilotClient } from '../src/services/copilotClient';
import { AuthClient } from '../src/services/authClient';
import { CopilotView } from '../src/components/copilot/CopilotView';

let el: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

const guestUser: any = {
  id: 'guest_scholar_id',
  fullName: 'Guest Scholar',
  email: 'guest@example.test',
  role: 'student',
  xp: 0,
  streak: 0,
  level: 1,
};

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
  }
  el = document.createElement('div');
  document.body.appendChild(el);
  root = createRoot(el);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await act(async () => root.unmount());
  el.remove();
});

describe('Copilot guest conversation key uniqueness', () => {
  it('generates distinct conv-guest-* IDs even when called repeatedly within the same millisecond', async () => {
    vi.spyOn(AuthClient, 'hasSession').mockReturnValue(false);
    vi.spyOn(Date, 'now').mockReturnValue(1796229691046);

    const created = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        CopilotClient.createConversation({ title: `Session ${idx}` })
      )
    );

    const ids = created.map((c) => c.id);
    expect(ids.every((id) => id.startsWith('conv-guest-1796229691046-'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('does not emit duplicate React key errors when CopilotView mounts in React StrictMode', async () => {
    vi.spyOn(AuthClient, 'hasSession').mockReturnValue(false);
    vi.spyOn(Date, 'now').mockReturnValue(1796229691046);
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await act(async () => {
      root.render(
        <React.StrictMode>
          <CopilotView user={guestUser} />
        </React.StrictMode>
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    const duplicateKeyErrors = consoleErrorSpy.mock.calls.filter((args) =>
      args.some((arg) => String(arg).includes('Encountered two children with the same key'))
    );
    expect(duplicateKeyErrors).toEqual([]);
  });
});
