import http from 'node:http';
import WebSocket from 'ws';
import { describe, expect, it } from 'vitest';
import { studyRoomHub } from '../server/services/studyRoomHub';
import { amiLiveHub } from '../server/services/amiLiveHub';

function handshakeStatus(url: string, headers: Record<string, string> = {}): Promise<number> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket(url, { headers });
    const finish = (status: number) => {
      if (settled) return;
      settled = true;
      if (ws.readyState === WebSocket.OPEN) ws.close();
      resolve(status);
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      ws.terminate();
      reject(new Error('WebSocket handshake timed out'));
    }, 5000);

    ws.once('open', () => {
      clearTimeout(timer);
      finish(101);
    });
    ws.once('unexpected-response', (_request, response) => {
      clearTimeout(timer);
      response.resume();
      finish(response.statusCode || 0);
    });
    ws.once('error', (error) => {
      if (settled) return;
      clearTimeout(timer);
      settled = true;
      reject(error);
    });
  });
}

describe('real-time WebSocket origin policy', () => {
  it('rejects foreign browser origins before room or AMI authentication and preserves valid handshakes', async () => {
    const server = http.createServer();
    studyRoomHub.attachWebSocketServer(server);
    amiLiveHub.attachWebSocketServer(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing test server address');
    const port = address.port;
    const sameOrigin = `http://127.0.0.1:${port}`;
    const roomUrl = `ws://127.0.0.1:${port}/ws/study-rooms`;
    const amiUrl = `ws://127.0.0.1:${port}/ws/ami-live`;

    try {
      await expect(handshakeStatus(roomUrl, { Origin: sameOrigin })).resolves.toBe(101);
      await expect(
        handshakeStatus(roomUrl, { Origin: 'https://learn-co.ai.studio' })
      ).resolves.toBe(101);
      await expect(handshakeStatus(roomUrl)).resolves.toBe(101);
      await expect(
        handshakeStatus(roomUrl, { Origin: 'https://attacker.example' })
      ).resolves.toBe(403);
      await expect(
        handshakeStatus(roomUrl, {
          Origin: 'https://attacker.example',
          'X-Forwarded-Host': 'attacker.example',
          'X-Forwarded-Proto': 'https',
        })
      ).resolves.toBe(403);
      await expect(
        handshakeStatus(roomUrl, { 'Sec-Fetch-Site': 'cross-site' })
      ).resolves.toBe(403);
      await expect(
        handshakeStatus(roomUrl, { Origin: 'https://learn-co.ai.studio/not-an-origin' })
      ).resolves.toBe(403);

      // Origin validation happens before AMI session resolution. An allowed
      // origin still reaches the existing authentication guard and gets 401.
      await expect(
        handshakeStatus(amiUrl, { Origin: 'https://attacker.example' })
      ).resolves.toBe(403);
      await expect(handshakeStatus(amiUrl, { Origin: sameOrigin })).resolves.toBe(401);
      await expect(handshakeStatus(amiUrl)).resolves.toBe(401);
    } finally {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
