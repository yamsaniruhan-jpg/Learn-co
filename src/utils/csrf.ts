export const CSRF_COOKIE_NAME = 'learnco_csrf';
export const CSRF_HEADER_NAME = 'X-CSRF-Token';

export function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const raw = document.cookie || '';
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${CSRF_COOKIE_NAME}=`)) {
      const value = trimmed.slice(CSRF_COOKIE_NAME.length + 1);
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export async function ensureCsrfToken(): Promise<string | null> {
  const existing = getCsrfToken();
  if (existing) return existing;
  if (typeof document === 'undefined') return null;
  try {
    const res = await fetch('/api/auth/csrf', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      return (data && typeof data.csrfToken === 'string' ? data.csrfToken : null) || getCsrfToken();
    }
  } catch {
    // Offline or network unavailable
  }
  return null;
}

export function buildApiHeaders(
  extra?: Record<string, string>,
  includeContentType = true
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeContentType) {
    headers['Content-Type'] = 'application/json';
  }
  const csrf = getCsrfToken();
  if (csrf) {
    headers[CSRF_HEADER_NAME] = csrf;
  }
  if (extra) {
    Object.assign(headers, extra);
  }
  return headers;
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
  if (isMutation && !getCsrfToken()) {
    await ensureCsrfToken();
  }
  const hasBody = init.body !== undefined && !(init.body instanceof FormData);
  const mergedHeaders: Record<string, string> = buildApiHeaders(undefined, hasBody);
  if (init.headers) {
    if (typeof Headers !== 'undefined' && init.headers instanceof Headers) {
      init.headers.forEach((value, key) => {
        mergedHeaders[key] = value;
      });
    } else if (Array.isArray(init.headers)) {
      for (const [key, value] of init.headers) {
        mergedHeaders[key] = value;
      }
    } else {
      Object.assign(mergedHeaders, init.headers);
    }
  }
  return fetch(input, {
    credentials: 'include',
    ...init,
    headers: mergedHeaders,
  });
}
