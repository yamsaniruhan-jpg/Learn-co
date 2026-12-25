import path from 'node:path';

export interface EnvValidationResult {
  errors: string[];
  warnings: string[];
  summary: {
    nodeEnv: string;
    sqlConfigured: boolean;
    redisConfigured: boolean;
    firebaseAdminConfigured: boolean;
    mailerConfigured: boolean;
    geminiConfigured: boolean;
    stripeConfigured: boolean;
    jsonFallbackEnabled: boolean;
  };
}

function isValidPort(raw: string): boolean {
  if (!/^\d+$/.test(raw.trim())) return false;
  const parsed = Number(raw.trim());
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535;
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidRedisUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'redis:' || parsed.protocol === 'rediss:';
  } catch {
    return false;
  }
}

/**
 * Validate startup environment variables without ever returning or logging secret values.
 */
export function validateEnvironment(env: NodeJS.ProcessEnv = process.env): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const nodeEnv = env.NODE_ENV || 'development';
  const isProd = nodeEnv === 'production';

  for (const key of ['PORT', 'DEFAULT_APP_PORT', 'SQL_PORT'] as const) {
    const raw = env[key];
    if (raw !== undefined && raw.trim() !== '' && !isValidPort(raw)) {
      errors.push(`${key} must be an integer between 1 and 65535.`);
    }
  }

  for (const key of ['APP_URL', 'APP_ORIGIN'] as const) {
    const raw = env[key];
    if (raw !== undefined && raw.trim() !== '' && !isValidHttpUrl(raw)) {
      errors.push(`${key} must be a valid http:// or https:// URL.`);
    }
  }

  if (env.CORS_ALLOWED_ORIGINS?.trim()) {
    for (const origin of env.CORS_ALLOWED_ORIGINS.split(',').map((v) => v.trim()).filter(Boolean)) {
      if (!isValidHttpUrl(origin)) {
        errors.push(`CORS_ALLOWED_ORIGINS contains an invalid origin URL.`);
        break;
      }
    }
  }

  const redisConfigured = Boolean(env.REDIS_URL?.trim());
  if (redisConfigured && !isValidRedisUrl(env.REDIS_URL!)) {
    errors.push('REDIS_URL must use redis:// or rediss:// protocol.');
  }

  const sqlKeys = ['SQL_HOST', 'SQL_USER', 'SQL_PASSWORD', 'SQL_DB_NAME'] as const;
  const setSqlKeys = sqlKeys.filter((k) => Boolean(env[k]?.trim()));
  const sqlConfigured = setSqlKeys.length === sqlKeys.length;
  if (setSqlKeys.length > 0 && !sqlConfigured) {
    const missing = sqlKeys.filter((k) => !env[k]?.trim());
    warnings.push(`Partial PostgreSQL configuration detected; missing: ${missing.join(', ')}.`);
  }

  if (env.SQL_SSL?.trim()) {
    const mode = env.SQL_SSL.trim().toLowerCase();
    if (!['true', 'false', 'require', 'no-verify'].includes(mode)) {
      errors.push('SQL_SSL must be one of: true, false, require, no-verify.');
    }
  }

  if (env.LEARNCO_DB_FILE?.trim()) {
    const resolved = path.resolve(env.LEARNCO_DB_FILE.trim());
    const publicDir = path.resolve(process.cwd(), 'public');
    if (resolved === publicDir || resolved.startsWith(`${publicDir}${path.sep}`)) {
      errors.push('LEARNCO_DB_FILE must not be located inside the public/ directory.');
    }
  }

  const jsonFallbackEnabled = env.LEARNCO_JSON_FALLBACK === 'true';
  if (isProd && jsonFallbackEnabled && !sqlConfigured) {
    warnings.push('LEARNCO_JSON_FALLBACK=true is active in production without PostgreSQL; local JSON files are not durable across restarts.');
  }

  const numericAiKeys = [
    'AI_FREE_DAILY_REQUESTS',
    'AI_FREE_MONTHLY_REQUESTS',
    'AI_FREE_DAILY_USD_CAP',
    'AI_FREE_MONTHLY_USD_CAP',
    'AI_PRO_DAILY_REQUESTS',
    'AI_PRO_MONTHLY_REQUESTS',
    'AI_PRO_DAILY_USD_CAP',
    'AI_PRO_MONTHLY_USD_CAP',
    'AI_SUPER_DAILY_REQUESTS',
    'AI_SUPER_MONTHLY_REQUESTS',
    'AI_SUPER_DAILY_USD_CAP',
    'AI_SUPER_MONTHLY_USD_CAP',
    'AI_GLOBAL_DAILY_SPEND_LIMIT_USD',
    'AI_GLOBAL_MONTHLY_SPEND_LIMIT_USD',
    'AI_DAILY_WARN_USD',
    'AI_DAILY_CRITICAL_USD',
    'AI_MONTHLY_WARN_USD',
    'AI_MONTHLY_CRITICAL_USD',
  ] as const;
  for (const key of numericAiKeys) {
    const raw = env[key];
    if (raw !== undefined && raw.trim() !== '') {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0) {
        errors.push(`${key} must be a non-negative finite number.`);
      }
    }
  }

  const stripeConfigured = Boolean(env.STRIPE_SECRET_KEY?.trim());
  if (stripeConfigured && !env.STRIPE_WEBHOOK_SECRET?.trim()) {
    warnings.push('STRIPE_SECRET_KEY is set without STRIPE_WEBHOOK_SECRET; webhook signature verification will fail.');
  }

  if (env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
    try {
      const parsed = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
      if (!parsed || typeof parsed !== 'object' || !parsed.project_id) {
        errors.push('FIREBASE_SERVICE_ACCOUNT_JSON must be valid JSON containing project_id.');
      }
    } catch {
      errors.push('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.');
    }
  }

  const firebaseAdminConfigured =
    env.FIREBASE_ADMIN_DISABLED !== 'true' &&
    Boolean(
      env.GOOGLE_APPLICATION_CREDENTIALS?.trim() ||
        env.FIREBASE_SERVICE_ACCOUNT?.trim() ||
        env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() ||
        env.FIREBASE_CONFIG?.trim() ||
        env.K_SERVICE?.trim()
    );

  if (isProd) {
    if (!env.SESSION_SECRET?.trim()) {
      warnings.push('SESSION_SECRET is not set in production; ephemeral process secrets do not survive restarts.');
    }
    if (!env.STUDY_ROOM_SECRET?.trim() && !env.SESSION_SECRET?.trim()) {
      warnings.push('STUDY_ROOM_SECRET is not set in production; private room tickets/guest cookies rotate on restart.');
    }
  }

  const mailerConfigured = Boolean(
    env.RESEND_API_KEY?.trim() ||
      env.SMTP_URL?.trim() ||
      (env.SMTP_HOST?.trim() && env.SMTP_USER?.trim() && env.SMTP_PASS?.trim()) ||
      (env.GMAIL_USER?.trim() && env.GMAIL_APP_PASSWORD?.trim()) ||
      env.GMAIL_ACCESS_TOKEN?.trim()
  );

  const geminiConfigured = Boolean(
    env.GEMINI_API_KEY?.trim() ||
      env.GEMINI_API_KEY_LITE?.trim() ||
      env.GEMINI_API_KEY_FLASH?.trim() ||
      env.GEMINI_API_KEY_PRO?.trim()
  );

  return {
    errors,
    warnings,
    summary: {
      nodeEnv,
      sqlConfigured,
      redisConfigured,
      firebaseAdminConfigured,
      mailerConfigured,
      geminiConfigured,
      stripeConfigured,
      jsonFallbackEnabled,
    },
  };
}

export function reportEnvironmentValidation(env: NodeJS.ProcessEnv = process.env): EnvValidationResult {
  const result = validateEnvironment(env);
  if (env.NODE_ENV === 'test') return result;

  for (const warning of result.warnings) {
    console.warn(`[Env] Warning: ${warning}`);
  }
  for (const error of result.errors) {
    console.error(`[Env] Error: ${error}`);
  }
  return result;
}
