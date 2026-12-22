import net from 'node:net';
import tls from 'node:tls';

/**
 * Zero-dependency optional Redis RESP2 client adapter.
 * Automatically activates only when REDIS_URL is explicitly configured;
 * otherwise cleanly falls back to the persistent Database / Cloud SQL cache store.
 */

interface RedisUrlParts {
  host: string;
  port: number;
  password?: string;
  username?: string;
  useTls: boolean;
  dbIndex: number;
}

function parseRedisUrl(rawUrl?: string): RedisUrlParts | null {
  const val = String(rawUrl || '').trim();
  if (!val) return null;
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== 'redis:' && parsed.protocol !== 'rediss:') return null;
    const dbStr = parsed.pathname.replace('/', '').trim();
    const dbIndex = dbStr && /^\d+$/.test(dbStr) ? Number(dbStr) : 0;
    return {
      host: parsed.hostname || '127.0.0.1',
      port: Number(parsed.port || 6379),
      username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      useTls: parsed.protocol === 'rediss:',
      dbIndex,
    };
  } catch {
    return null;
  }
}

function encodeRespCommand(args: Array<string | number>): string {
  let out = `*${args.length}\r\n`;
  for (const arg of args) {
    const str = String(arg);
    const bytes = Buffer.byteLength(str, 'utf8');
    out += `$${bytes}\r\n${str}\r\n`;
  }
  return out;
}

class RedisCacheAdapterService {
  private lastConnected = false;

  isConfigured(): boolean {
    return Boolean(parseRedisUrl(process.env.REDIS_URL));
  }

  isConnected(): boolean {
    return this.isConfigured() && this.lastConnected;
  }

  private async runPipeline(commands: Array<Array<string | number>>): Promise<Array<string | number | string[] | null>> {
    const cfg = parseRedisUrl(process.env.REDIS_URL);
    if (!cfg) {
      this.lastConnected = false;
      throw new Error('REDIS_URL not configured');
    }

    const preamble: Array<Array<string | number>> = [];
    if (cfg.password) {
      if (cfg.username) preamble.push(['AUTH', cfg.username, cfg.password]);
      else preamble.push(['AUTH', cfg.password]);
    }
    if (cfg.dbIndex > 0) {
      preamble.push(['SELECT', cfg.dbIndex]);
    }
    const allCmds = [...preamble, ...commands];

    return new Promise((resolve, reject) => {
      const socket: net.Socket = cfg.useTls
        ? tls.connect({ host: cfg.host, port: cfg.port, rejectUnauthorized: process.env.NODE_ENV === 'production' })
        : net.createConnection({ host: cfg.host, port: cfg.port });

      let buffer = Buffer.alloc(0);
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.lastConnected = false;
          socket.destroy();
          reject(new Error('Redis command timeout'));
        }
      }, 1200);

      const finish = (err: Error | null, res?: Array<string | number | string[] | null>) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) {
          socket.destroy();
          this.lastConnected = false;
          reject(err);
        } else {
          socket.end();
          this.lastConnected = true;
          resolve((res || []).slice(preamble.length));
        }
      };

      const parseResponses = (buf: Buffer): Array<string | number | string[] | null> | null => {
        let offset = 0;
        const results: Array<string | number | string[] | null> = [];

        const readLine = (): string | null => {
          const idx = buf.indexOf('\r\n', offset);
          if (idx === -1) return null;
          const line = buf.slice(offset, idx).toString('utf8');
          offset = idx + 2;
          return line;
        };

        const parseOne = (): { ok: boolean; value: any } => {
          if (offset >= buf.length) return { ok: false, value: null };
          const prefix = String.fromCharCode(buf[offset]);
          offset += 1;

          if (prefix === '+' || prefix === '-' || prefix === ':') {
            const line = readLine();
            if (line === null) return { ok: false, value: null };
            if (prefix === '-') throw new Error(line);
            if (prefix === ':') return { ok: true, value: Number(line) };
            return { ok: true, value: line };
          }
          if (prefix === '$') {
            const lenLine = readLine();
            if (lenLine === null) return { ok: false, value: null };
            const len = Number(lenLine);
            if (len === -1) return { ok: true, value: null };
            if (!Number.isInteger(len) || len < 0 || len > 2 * 1024 * 1024) {
              throw new Error('Redis response bulk string too large');
            }
            if (offset + len + 2 > buf.length) return { ok: false, value: null };
            const str = buf.slice(offset, offset + len).toString('utf8');
            offset += len + 2;
            return { ok: true, value: str };
          }
          if (prefix === '*') {
            const countLine = readLine();
            if (countLine === null) return { ok: false, value: null };
            const count = Number(countLine);
            if (count === -1) return { ok: true, value: null };
            if (!Number.isInteger(count) || count < 0 || count > 10_000) {
              throw new Error('Redis response array count out of bounds');
            }
            const arr: any[] = [];
            for (let i = 0; i < count; i++) {
              const item = parseOne();
              if (!item.ok) return { ok: false, value: null };
              arr.push(item.value);
            }
            return { ok: true, value: arr };
          }
          return { ok: false, value: null };
        };

        try {
          while (results.length < allCmds.length) {
            const next = parseOne();
            if (!next.ok) return null;
            results.push(next.value);
          }
          return results;
        } catch (err: any) {
          finish(err instanceof Error ? err : new Error(String(err)));
          return null;
        }
      };

      socket.on('connect', () => {
        const payload = allCmds.map(encodeRespCommand).join('');
        socket.write(payload);
      });

      const MAX_RESP_BUFFER_BYTES = 2 * 1024 * 1024;
      socket.on('data', (chunk: Buffer) => {
        if (buffer.length + chunk.length > MAX_RESP_BUFFER_BYTES) {
          finish(new Error('Redis response exceeded maximum 2MB buffer limit'));
          return;
        }
        buffer = Buffer.concat([buffer, chunk]);
        const parsed = parseResponses(buffer);
        if (parsed) {
          finish(null, parsed);
        }
      });

      socket.on('error', (err) => {
        finish(err);
      });
    });
  }

  async get(key: string): Promise<string | null> {
    if (!this.isConfigured()) return null;
    try {
      const [val] = await this.runPipeline([['GET', key]]);
      return typeof val === 'string' ? val : null;
    } catch {
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    if (!this.isConfigured()) return false;
    try {
      await this.runPipeline([['SET', key, value, 'EX', Math.max(10, Math.round(ttlSeconds))]]);
      return true;
    } catch {
      return false;
    }
  }

  async del(key: string): Promise<void> {
    if (!this.isConfigured()) return;
    try {
      await this.runPipeline([['DEL', key]]);
    } catch {
      // ignore
    }
  }

  async clearPrefix(prefix: string): Promise<number> {
    if (!this.isConfigured()) return 0;
    try {
      let cursor = '0';
      let deletedCount = 0;
      const pattern = `${prefix}*`;

      for (let round = 0; round < 500; round++) {
        const [scanRes] = await this.runPipeline([['SCAN', cursor, 'MATCH', pattern, 'COUNT', 200]]);
        if (!Array.isArray(scanRes) || scanRes.length < 2) break;

        const nextCursor = String(scanRes[0] ?? '0');
        const batchKeys = Array.isArray(scanRes[1])
          ? scanRes[1].filter((k): k is string => typeof k === 'string' && k.length > 0)
          : [];

        if (batchKeys.length > 0) {
          await this.runPipeline([['DEL', ...batchKeys]]);
          deletedCount += batchKeys.length;
        }

        cursor = nextCursor;
        if (cursor === '0') break;
      }

      return deletedCount;
    } catch {
      return 0;
    }
  }
}

export const RedisCacheAdapter = new RedisCacheAdapterService();
