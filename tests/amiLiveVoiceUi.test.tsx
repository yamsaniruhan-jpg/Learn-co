// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthClient } from '../src/services/authClient';
import { AmiLiveVoicePanel } from '../src/components/ami/AmiLiveVoicePanel';

let el: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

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

describe('AmiLiveVoicePanel voice lifecycle & AudioContext fallback', () => {
  it('stays in LISTENING state in Voice Turn mode without tearing down when turnMicListening toggles true', async () => {
    vi.spyOn(AuthClient, 'hasSession').mockReturnValue(false);

    const stopTrack = vi.fn();
    const fakeStream = { getTracks: () => [{ stop: stopTrack }] } as any;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    (window as any).MediaRecorder = class FakeRecorder {
      state = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: any = null;
      onstop: any = null;
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    };
    (window as any).MediaRecorder.isTypeSupported = () => true;

    await act(async () => {
      root.render(<AmiLiveVoicePanel />);
    });

    const startBtn = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Start Voice Input')
    )!;
    expect(startBtn).toBeTruthy();

    await act(async () => {
      startBtn.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Must remain LISTENING with "Stop & Send Voice" visible (never snapped back to IDLE)
    expect(el.textContent).toContain('LISTENING');
    expect(el.textContent).toContain('Stop & Send Voice');
    expect(stopTrack).not.toHaveBeenCalled();
  });

  it('connects to /ws/ami-live, falls back to native sampleRate when 16kHz source fails, and streams PCM', async () => {
    vi.spyOn(AuthClient, 'hasSession').mockReturnValue(true);

    const fakeStream = { getTracks: () => [{ stop: vi.fn() }] } as any;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    let ctxCount = 0;
    const fakeProcessor: any = {
      connect: vi.fn(),
      disconnect: vi.fn(),
      onaudioprocess: null,
    };
    class FakeAudioContext {
      sampleRate: number;
      state = 'running';
      currentTime = 0;
      destination = {};
      constructor(opts?: { sampleRate?: number }) {
        ctxCount += 1;
        this.sampleRate = opts?.sampleRate ?? 48000;
      }
      resume = vi.fn().mockResolvedValue(undefined);
      close = vi.fn().mockResolvedValue(undefined);
      createGain = () => ({ gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() });
      createScriptProcessor = () => fakeProcessor;
      createMediaStreamSource = () => {
        if (this.sampleRate === 16000) {
          throw new DOMException('Sample rate mismatch', 'NotSupportedError');
        }
        return { connect: vi.fn(), disconnect: vi.fn() };
      };
    }
    (window as any).AudioContext = FakeAudioContext;

    const sentPayloads: any[] = [];
    let latestWs: any = null;
    (globalThis as any).WebSocket = class FakeWebSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: any = null;
      onmessage: any = null;
      onerror: any = null;
      onclose: any = null;
      constructor(public url: string) {
        latestWs = this;
        queueMicrotask(() => this.onopen?.());
      }
      send = (data: string) => {
        sentPayloads.push(JSON.parse(data));
      };
      close = () => {
        this.readyState = 3;
      };
    };

    await act(async () => {
      root.render(<AmiLiveVoicePanel />);
    });

    const startLiveBtn = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Start Live Voice')
    )!;

    await act(async () => {
      startLiveBtn.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(latestWs?.url).toContain('/ws/ami-live');
    expect(sentPayloads.some((p) => p.type === 'start')).toBe(true);
    // 1st ctx = playback (24k), 2nd ctx = input (16k failed), 3rd ctx = native fallback (48k)
    expect(ctxCount).toBe(3);

    await act(async () => {
      latestWs.onmessage({
        data: JSON.stringify({ type: 'ready', model: 'gemini-3.8-live', voiceName: 'Zephyr' }),
      });
    });

    expect(el.textContent).toContain('LIVE ON AIR');

    // Simulate mic audio buffer arriving; must resample 48k -> 16k and send audio_pcm
    await act(async () => {
      fakeProcessor.onaudioprocess?.({
        inputBuffer: {
          getChannelData: () => new Float32Array(480).fill(0.1),
        },
      });
    });

    expect(sentPayloads.some((p) => p.type === 'audio_pcm' && typeof p.data === 'string')).toBe(true);
  });
});
