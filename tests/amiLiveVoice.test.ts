import http from 'node:http';
import request from 'supertest';
import WebSocket from 'ws';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const liveMocks = vi.hoisted(() => {
  const constructedConfigs: any[] = [];
  const connectCalls: any[] = [];
  let nextConnectBehavior: ((params: any) => Promise<any>) | null = null;

  class MockGoogleGenAI {
    live: { connect: (params: any) => Promise<any> };
    models: { generateContent: ReturnType<typeof vi.fn> };

    constructor(opts: any) {
      constructedConfigs.push(opts);
      this.models = { generateContent: vi.fn() };
      this.live = {
        connect: async (params: any) => {
          connectCalls.push(params);
          if (nextConnectBehavior) {
            return nextConnectBehavior(params);
          }
          return {
            sendRealtimeInput: vi.fn(),
            sendClientContent: vi.fn(),
            sendToolResponse: vi.fn(),
            close: vi.fn(),
          };
        },
      };
    }
  }

  return {
    constructedConfigs,
    connectCalls,
    MockGoogleGenAI,
    setNextConnectBehavior(fn: ((params: any) => Promise<any>) | null) {
      nextConnectBehavior = fn;
    },
  };
});

vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@google/genai')>();
  return {
    ...actual,
    GoogleGenAI: liveMocks.MockGoogleGenAI,
  };
});

import { createApp } from '../server';
import { amiLiveHub } from '../server/services/amiLiveHub';
import { getAmiLiveGeminiClient } from '../server/services/amiService';
import { AUTH_COOKIE_NAME } from '../server/middleware/csrf';

describe('AMI Live Voice Hub & v1beta client', () => {
  beforeEach(() => {
    liveMocks.constructedConfigs.length = 0;
    liveMocks.connectCalls.length = 0;
    liveMocks.setNextConnectBehavior(null);
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini-key-for-live-voice');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('initializes the Live Gemini client with apiVersion v1beta', () => {
    const client = getAmiLiveGeminiClient();
    expect(client).toBeTruthy();
    const liveCfg = liveMocks.constructedConfigs.find((c) => c?.apiVersion === 'v1beta');
    expect(liveCfg).toBeDefined();
    expect(liveCfg.httpOptions?.headers?.['User-Agent']).toBe('aistudio-build');
  });

  it('tolerates malformed sibling cookies, waits for setup completion before ready, and forwards audio/text turns', async () => {
    const app = await createApp();
    const signup = await request(app)
      .post('/api/auth/signup')
      .send({
        email: `live-voice-${Date.now()}@example.test`,
        password: 'Password123!',
        fullName: 'Live Voice Tester',
      });
    expect(signup.status).toBe(201);
    const setCookies: string[] = Array.isArray(signup.headers['set-cookie'])
      ? signup.headers['set-cookie']
      : [];
    const authCookiePair = setCookies
      .find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`))!
      .split(';')[0];

    const sendRealtimeInput = vi.fn();
    const sendClientContent = vi.fn();
    const closeUpstream = vi.fn();
    let capturedCallbacks: any = null;
    let resolveConnect!: (session: any) => void;

    liveMocks.setNextConnectBehavior((params) => {
      capturedCallbacks = params.callbacks;
      // Fire onopen early to verify server does NOT send 'ready' until connect() resolves
      params.callbacks?.onopen?.();
      return new Promise((resolve) => {
        resolveConnect = resolve;
      });
    });

    const server = http.createServer(app);
    amiLiveHub.attachWebSocketServer(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as { port: number };

    try {
      const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws/ami-live`, {
        headers: {
          Cookie: `bad_cookie=100%invalid; ${authCookiePair}`,
        },
      });

      const received: any[] = [];
      ws.on('message', (raw) => {
        received.push(JSON.parse(raw.toString()));
      });

      await new Promise<void>((resolve, reject) => {
        ws.once('open', resolve);
        ws.once('error', reject);
      });

      ws.send(JSON.stringify({ type: 'start', voiceName: 'Zephyr' }));
      await vi.waitFor(() => expect(typeof resolveConnect).toBe('function'));
      // Ready must not fire before liveSession is assigned
      expect(received.some((m) => m.type === 'ready')).toBe(false);

      resolveConnect({
        sendRealtimeInput,
        sendClientContent,
        sendToolResponse: vi.fn(),
        close: closeUpstream,
      });

      await vi.waitFor(() => expect(received.some((m) => m.type === 'ready')).toBe(true));

      ws.send(JSON.stringify({ type: 'audio_pcm', data: 'AAAA' }));
      ws.send(JSON.stringify({ type: 'text_turn', text: 'Explain chain rule' }));

      await vi.waitFor(() => expect(sendRealtimeInput).toHaveBeenCalledTimes(1));
      expect(sendRealtimeInput).toHaveBeenCalledWith({
        audio: { data: 'AAAA', mimeType: 'audio/pcm;rate=16000' },
      });
      await vi.waitFor(() => expect(sendClientContent).toHaveBeenCalledTimes(1));
      expect(sendClientContent).toHaveBeenCalledWith({
        turns: [{ role: 'user', parts: [{ text: 'Explain chain rule' }] }],
        turnComplete: true,
      });

      // Verify audio_out & abnormal close propagation
      capturedCallbacks.onmessage({
        serverContent: {
          outputTranscription: { text: 'Sure!' },
          modelTurn: {
            parts: [{ inlineData: { data: 'BBBB', mimeType: 'audio/pcm;rate=24000' } }],
          },
        },
      });
      await vi.waitFor(() => expect(received.some((m) => m.type === 'audio_out')).toBe(true));

      capturedCallbacks.onclose({ code: 1008, reason: 'Model session closed cleanly for test' });
      await vi.waitFor(() => expect(received.some((m) => m.type === 'error')).toBe(true));
      expect(received.find((m) => m.type === 'error')?.error).toContain('Model session closed cleanly for test');

      ws.close();
    } finally {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
