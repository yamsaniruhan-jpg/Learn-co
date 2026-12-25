import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { logSqlWarning } from './errors.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isSqlConfigured(): boolean {
  if (process.env.NODE_ENV === 'test') return false;
  return Boolean(
    process.env.SQL_HOST &&
      process.env.SQL_USER &&
      process.env.SQL_PASSWORD &&
      process.env.SQL_DB_NAME
  );
}

function parseSqlPort(): number | undefined {
  const raw = process.env.SQL_PORT?.trim();
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535 ? parsed : undefined;
}

function parseSqlSsl(): false | { rejectUnauthorized: boolean } | undefined {
  const raw = process.env.SQL_SSL?.trim().toLowerCase();
  if (!raw || raw === 'false') return false;
  if (raw === 'no-verify') return { rejectUnauthorized: false };
  if (raw === 'true' || raw === 'require') return { rejectUnauthorized: true };
  return undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const port = parseSqlPort();
    const ssl = parseSqlSsl();
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      ...(port ? { port } : {}),
      ...(ssl !== undefined ? { ssl } : {}),
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 10000,
      allowExitOnIdle: true,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    // pg-pool automatically evicts errored idle clients (for example when Cloud SQL
    // scales to zero or recycles idle connections). Log as a sanitized warning so
    // transient backend closes do not surface as unhandled runtime errors.
    global._postgresPool.on('error', (err) => {
      if (isSqlConfigured()) {
        logSqlWarning('Idle SQL pool client evicted', err);
      }
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });

export async function checkSqlHealth(): Promise<{ ok: boolean; latencyMs: number; configured: boolean; code?: string }> {
  if (!isSqlConfigured()) {
    return { ok: false, latencyMs: 0, configured: false };
  }
  const started = Date.now();
  try {
    await createPool().query('SELECT 1');
    return { ok: true, latencyMs: Date.now() - started, configured: true };
  } catch (err: any) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      configured: true,
      code: typeof err?.code === 'string' ? err.code : 'sql_unreachable',
    };
  }
}

export async function closeSqlPool() {
  if (global._postgresPool) {
    await global._postgresPool.end();
    global._postgresPool = undefined;
  }
}

