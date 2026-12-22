import type http from 'node:http';

/**
 * Origins that may make credentialed cross-origin HTTP requests or open a
 * real-time WebSocket. Keep this in one place so CORS and upgrade checks cannot
 * drift into different security policies.
 */
export function getAllowedOrigins(): Set<string> {
  const runtimeOrigins: string[] = [];
  for (const rawUrl of [process.env.APP_URL, process.env.APP_ORIGIN]) {
    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          runtimeOrigins.push(parsed.origin);
        }
      } catch {
        // Ignore invalid APP_URL/APP_ORIGIN placeholders.
      }
    }
  }

  return new Set([
    'https://learn-co.ai.studio',
    ...runtimeOrigins,
    ...(process.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
    ...(process.env.NODE_ENV !== 'production'
      ? ['http://localhost:3000', 'http://127.0.0.1:3000']
      : []),
  ]);
}

function firstHeaderValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
}

function originForHost(host: string, protocol: 'http' | 'https'): string | null {
  try {
    const url = new URL(`${protocol}://${host}`);
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * WebSocket handshakes do not pass through Express's CSRF middleware. Browsers
 * send Origin on cross-site upgrades, so reject a foreign Origin before any
 * session lookup or room/AI work. Origin-free clients remain supported for
 * non-browser tools and existing tests; an explicit cross-site fetch-metadata
 * hint is still rejected when Origin is absent.
 */
export function isWebSocketOriginAllowed(
  request: http.IncomingMessage,
  allowedOrigins: ReadonlySet<string> = getAllowedOrigins()
): boolean {
  const secFetchSite = firstHeaderValue(request.headers['sec-fetch-site']);
  const originHeader = typeof request.headers.origin === 'string'
    ? request.headers.origin.trim()
    : '';

  if (!originHeader) return secFetchSite !== 'cross-site';
  if (originHeader === 'null') return false;

  let origin: URL;
  try {
    origin = new URL(originHeader);
  } catch {
    return false;
  }
  if (
    (origin.protocol !== 'http:' && origin.protocol !== 'https:') ||
    origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash
  ) {
    return false;
  }
  const normalizedOrigin = origin.origin;
  if (allowedOrigins.has(originHeader) || allowedOrigins.has(normalizedOrigin)) return true;

  const host = typeof request.headers.host === 'string' ? request.headers.host.trim() : '';
  if (!host) return false;
  const protocol = firstHeaderValue(request.headers['x-forwarded-proto']);
  // A proxy may terminate TLS while the internal request remains HTTP.
  const requestOrigin = originForHost(host, protocol === 'https' ? 'https' : 'http');
  const secureOrigin = originForHost(host, 'https');

  // Never derive trust from X-Forwarded-Host: it is not the browser's actual
  // Host header and must not make a foreign Origin look same-origin.
  return requestOrigin === normalizedOrigin || secureOrigin === normalizedOrigin;
}
