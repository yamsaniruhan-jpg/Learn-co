import http from 'node:http';
import request from 'supertest';
import WebSocket from 'ws';
import { describe, it, expect } from 'vitest';
import { createApp } from '../server';
import { amiLiveHub } from '../server/services/amiLiveHub';
import { studyRoomHub } from '../server/services/studyRoomHub';
import { sanitizeFocusUrls, sanitizePublicUrl, AMI_MODELS } from '../server/services/amiService';
import {
  base64PCM16ToFloat32,
  floatTo16BitPCMBase64,
  resampleFloat32,
} from '../src/utils/amiAudio';

describe('AMI Intelligence Suite API & Security', () => {
  it('exposes verified non-secret model capabilities on /api/ami/models/verify', async () => {
    const app = await createApp();
    const res = await request(app).get('/api/ami/models/verify');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.capabilities.liveModel).toBe(AMI_MODELS.live);
    expect(res.body.capabilities.fastModel).toBe(AMI_MODELS.fast);
    expect(res.body.capabilities.reasoningModel).toBe(AMI_MODELS.reasoning);
    expect(res.body.capabilities.transcribeModel).toBe(AMI_MODELS.transcribe);
    expect(JSON.stringify(res.body)).not.toContain('AIza');
  });

  it('rejects unauthenticated access to protected AMI endpoints', async () => {
    const app = await createApp();
    const protectedGets = ['/api/ami/memory', '/api/ami/research', '/api/ami/workflows'];
    for (const path of protectedGets) {
      const r = await request(app).get(path);
      expect(r.status).toBe(401);
    }

    const protectedPosts = [
      '/api/ami/chat',
      '/api/ami/research',
      '/api/ami/vision-file',
      '/api/ami/transcribe',
      '/api/ami/simulate',
      '/api/ami/workflow/plan',
      '/api/ami/brief',
      '/api/ami/memory',
      '/api/ami/memory/summarize',
    ];
    for (const path of protectedPosts) {
      const r = await request(app).post(path).send({});
      expect(r.status).toBe(401);
    }
  });

  it('filters unsafe internal/SSRF URLs while allowing public https URLs', () => {
    expect(sanitizePublicUrl('https://docs.python.org/3/')).toBe('https://docs.python.org/3/');
    expect(sanitizePublicUrl('http://127.0.0.1:8080/secret')).toBeNull();
    expect(sanitizePublicUrl('http://169.254.169.254/latest/meta-data')).toBeNull();
    expect(sanitizePublicUrl('http://localhost:3000/api')).toBeNull();
    expect(sanitizePublicUrl('javascript:alert(1)')).toBeNull();

    const filtered = sanitizeFocusUrls([
      'https://arxiv.org/abs/1706.03762',
      'http://192.168.1.1/admin',
      'https://arxiv.org/abs/1706.03762',
    ]);
    expect(filtered).toEqual(['https://arxiv.org/abs/1706.03762']);
  });

  it('supports authenticated Memory Vault CRUD with strict user isolation', async () => {
    const app = await createApp();
    const u1Email = `ami-u1-${Date.now()}@example.test`;
    const u2Email = `ami-u2-${Date.now()}@example.test`;

    const s1 = await request(app)
      .post('/api/auth/signup')
      .send({ email: u1Email, password: 'Password123!', fullName: 'AMI User One' });
    expect(s1.status).toBe(201);
    const token1 = s1.body.token;

    const s2 = await request(app)
      .post('/api/auth/signup')
      .send({ email: u2Email, password: 'Password123!', fullName: 'AMI User Two' });
    expect(s2.status).toBe(201);
    const token2 = s2.body.token;

    // Create memory as user 1
    const createRes = await request(app)
      .post('/api/ami/memory')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        title: 'Exam Prep Focus',
        content: 'Prioritize multivariable calculus proofs.',
        category: 'learning',
        importance: 'high',
      });
    expect(createRes.status).toBe(201);
    const memId = createRes.body.memory.id;

    // User 2 cannot see or delete User 1's memory
    const u2List = await request(app).get('/api/ami/memory').set('Authorization', `Bearer ${token2}`);
    expect(u2List.status).toBe(200);
    expect(u2List.body.memories).toHaveLength(0);

    const u2Del = await request(app)
      .delete(`/api/ami/memory/${memId}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(u2Del.status).toBe(404);

    const u2Put = await request(app)
      .put(`/api/ami/memory/${memId}`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ title: 'Cross-user overwrite attempt', content: 'Should fail 404' });
    expect(u2Put.status).toBe(404);

    // User 1 updates and deletes cleanly
    const u1Update = await request(app)
      .put(`/api/ami/memory/${memId}`)
      .set('Authorization', `Bearer ${token1}`)
      .send({
        title: 'Exam Prep Focus Updated',
        content: 'Add Stokes theorem derivations.',
        category: 'learning',
        importance: 'high',
      });
    expect(u1Update.status).toBe(200);
    expect(u1Update.body.memory.title).toBe('Exam Prep Focus Updated');

    const u1Del = await request(app)
      .delete(`/api/ami/memory/${memId}`)
      .set('Authorization', `Bearer ${token1}`);
    expect(u1Del.status).toBe(200);
  });

  it('rejects unauthenticated /ws/ami-live upgrades without breaking /ws/study-rooms', async () => {
    const app = await createApp();
    const server = http.createServer(app);
    studyRoomHub.attachWebSocketServer(server);
    amiLiveHub.attachWebSocketServer(server);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as { port: number };

    try {
      // Unauthenticated AMI Live WS must fail handshake
      await expect(
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws/ami-live`);
          ws.once('open', () => {
            ws.close();
            resolve();
          });
          ws.once('error', (err) => reject(err));
        })
      ).rejects.toThrow();

      // Study rooms WS continues connecting cleanly side-by-side
      await expect(
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws/study-rooms?peerId=ami-test-peer&name=Tester`);
          ws.once('open', () => {
            ws.close();
            resolve();
          });
          ws.once('error', (err) => reject(err));
        })
      ).resolves.toBeUndefined();
    } finally {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('validates audio MIME and non-empty payload on POST /api/ami/transcribe', async () => {
    const app = await createApp();
    const signupRes = await request(app)
      .post('/api/auth/signup')
      .send({
        email: `ami-voice-${Date.now()}@example.test`,
        password: 'Password123!',
        fullName: 'AMI Voice Tester',
      });
    expect(signupRes.status).toBe(201);
    const token = signupRes.body.token;

    const badMime = await request(app)
      .post('/api/ami/transcribe')
      .set('Authorization', `Bearer ${token}`)
      .send({ audioBase64: 'AAAA', mimeType: 'application/x-msdownload' });
    expect(badMime.status).toBe(400);
    expect(badMime.body.error).toContain('Unsupported audio format');

    const emptyAudio = await request(app)
      .post('/api/ami/transcribe')
      .set('Authorization', `Bearer ${token}`)
      .send({ audioBase64: '   ', mimeType: 'audio/webm;codecs=opus' });
    expect(emptyAudio.status).toBe(400);
    expect(emptyAudio.body.error).toContain('empty');
  });

  it('downsamples 48kHz mic audio cleanly to 16kHz PCM and round-trips PCM16', () => {
    const sample48k = new Float32Array(4800);
    for (let i = 0; i < sample48k.length; i++) {
      sample48k[i] = Math.sin((2 * Math.PI * 440 * i) / 48000) * 0.5;
    }
    const downsampled = resampleFloat32(sample48k, 48000, 16000);
    expect(downsampled.length).toBe(1600);

    const encoded = floatTo16BitPCMBase64(downsampled);
    const decoded = base64PCM16ToFloat32(encoded);
    expect(decoded.length).toBe(downsampled.length);
    expect(Math.abs(decoded[10] - downsampled[10])).toBeLessThan(0.001);
  });
});
