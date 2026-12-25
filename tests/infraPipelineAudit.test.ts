import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { validateEnvironment } from '../server/services/envValidation';
import { getAiCostConfig } from '../server/services/aiCostConfig';
import { checkSqlHealth } from '../src/db/index';

describe('Infrastructure & Development Pipeline Audit', () => {
  it('validates environment variables without leaking secrets', () => {
    const result = validateEnvironment({
      NODE_ENV: 'production',
      PORT: 'invalid-port',
      SQL_PORT: '99999',
      SQL_SSL: 'maybe',
      APP_URL: 'ftp://not-http.example',
      REDIS_URL: 'http://not-redis.example',
      LEARNCO_DB_FILE: resolve(process.cwd(), 'public', 'db.json'),
      AI_GLOBAL_DAILY_SPEND_LIMIT_USD: '-5',
      FIREBASE_SERVICE_ACCOUNT_JSON: '{bad-json',
      STRIPE_SECRET_KEY: 'sk_test_synthetic_secret_never_log',
    });

    expect(result.errors.some((e) => e.includes('PORT'))).toBe(true);
    expect(result.errors.some((e) => e.includes('SQL_PORT'))).toBe(true);
    expect(result.errors.some((e) => e.includes('SQL_SSL'))).toBe(true);
    expect(result.errors.some((e) => e.includes('APP_URL'))).toBe(true);
    expect(result.errors.some((e) => e.includes('REDIS_URL'))).toBe(true);
    expect(result.errors.some((e) => e.includes('LEARNCO_DB_FILE'))).toBe(true);
    expect(result.errors.some((e) => e.includes('AI_GLOBAL_DAILY_SPEND_LIMIT_USD'))).toBe(true);
    expect(result.errors.some((e) => e.includes('FIREBASE_SERVICE_ACCOUNT_JSON'))).toBe(true);
    expect(result.warnings.some((w) => w.includes('STRIPE_WEBHOOK_SECRET'))).toBe(true);
    expect(result.warnings.some((w) => w.includes('SESSION_SECRET'))).toBe(true);
    expect(JSON.stringify(result)).not.toContain('sk_test_synthetic_secret_never_log');
  });

  it('guards AI cost budget parsing against NaN or negative env values', () => {
    const prevDaily = process.env.AI_GLOBAL_DAILY_SPEND_LIMIT_USD;
    const prevFree = process.env.AI_FREE_DAILY_REQUESTS;
    try {
      process.env.AI_GLOBAL_DAILY_SPEND_LIMIT_USD = 'not-a-number';
      process.env.AI_FREE_DAILY_REQUESTS = '-10';
      const cfg = getAiCostConfig();
      expect(Number.isFinite(cfg.limits.dailySpendLimitUsd)).toBe(true);
      expect(cfg.limits.dailySpendLimitUsd).toBeGreaterThanOrEqual(0);
      expect(cfg.tierLimits.free.dailyRequests).toBeGreaterThanOrEqual(0);
    } finally {
      if (prevDaily === undefined) delete process.env.AI_GLOBAL_DAILY_SPEND_LIMIT_USD;
      else process.env.AI_GLOBAL_DAILY_SPEND_LIMIT_USD = prevDaily;
      if (prevFree === undefined) delete process.env.AI_FREE_DAILY_REQUESTS;
      else process.env.AI_FREE_DAILY_REQUESTS = prevFree;
    }
  });

  it('reports truthful unconfigured SQL state in checkSqlHealth and health endpoints', async () => {
    const sqlHealth = await checkSqlHealth();
    expect(sqlHealth.configured).toBe(false);
    expect(sqlHealth.ok).toBe(false);

    const { createApp } = await import('../server');
    const app = await createApp();
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.sqlConfigured).toBe(false);
    expect(health.body.sqlHydrated).toBe(false);
    expect(health.body.sqlStatus).toBe('not_configured');

    const apiHealth = await request(app).get('/api/health');
    expect(apiHealth.status).toBe(200);
    expect(apiHealth.body.sqlConfigured).toBe(false);
    expect(apiHealth.body.sqlHydrated).toBe(false);
    expect(apiHealth.body.sqlStatus).toBe('not_configured');
  });

  it('keeps Bun pin, Node engine constraint, CI workflow, and .env.example aligned', () => {
    expect(existsSync(resolve(process.cwd(), '.bun-version'))).toBe(true);
    expect(readFileSync(resolve(process.cwd(), '.bun-version'), 'utf8').trim()).toBe('1.4.5');

    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.engines.node).toContain('22.22.2');
    expect(pkg.engines.node).toContain('24.15.0');

    const ci = readFileSync(resolve(process.cwd(), '.github/workflows/ci.yml'), 'utf8');
    expect(ci).toContain("node-version: '24.15.0'");
    expect(ci).toContain("bun-version-file: '.bun-version'");
    expect(ci).toContain('permissions:');
    expect(ci).toContain('concurrency:');

    const envExample = readFileSync(resolve(process.cwd(), '.env.example'), 'utf8');
    expect(envExample).toContain('AI_GLOBAL_DAILY_SPEND_LIMIT_USD');
    expect(envExample).toContain('AI_GLOBAL_MONTHLY_SPEND_LIMIT_USD');
    expect(envExample).toContain('SQL_PORT');
    expect(envExample).toContain('SQL_SSL');
  });
});
