import { resolveLanguage } from '../i18n/languages';

export const CSRF_COOKIE_NAME = 'learnco_csrf';
export const CSRF_HEADER_NAME = 'X-CSRF-Token';
export const LANGUAGE_HEADER_NAME = 'X-LearnCo-Language';

function getActiveLanguageHeaderValue(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const saved = localStorage.getItem('learnco_language');
    if (!saved) return null;
    const lang = resolveLanguage(saved);
    if (!lang || lang.code.toLowerCase() === 'en' || lang.name.toLowerCase() === 'english') {
      return null;
    }
    const clean = lang.name.trim().slice(0, 60);
    if (!clean) return null;
    // HTTP headers must be ISO-8859-1 safe; encode custom non-ASCII language names.
    return /^[\x20-\x7E]+$/.test(clean) ? clean : `enc:${encodeURIComponent(clean)}`;
  } catch {
    return null;
  }
}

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
  const langHeader = getActiveLanguageHeaderValue();
  if (langHeader) {
    headers[LANGUAGE_HEADER_NAME] = langHeader;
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
