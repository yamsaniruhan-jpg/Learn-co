(function initLearnCoShared(global) {
  const DEFAULT_BASE_URL =
    'https://ais-pre-lxajr44lxmcd2xq2wncg2q-704343966667.asia-southeast1.run.app';

  const STORAGE_KEYS = {
    settings: 'learnco_ext_settings',
    timer: 'learnco_ext_timer',
    notes: 'learnco_ext_notes',
    stats: 'learnco_ext_stats',
  };

  const DEFAULT_SETTINGS = {
    baseUrl: DEFAULT_BASE_URL,
    openMode: 'tab', // 'tab' | 'window'
    notifyOnComplete: true,
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
  };

  const DEFAULT_TIMER = {
    mode: 'focus', // 'focus' | 'short' | 'long'
    status: 'idle', // 'idle' | 'running' | 'paused'
    durationSec: 25 * 60,
    remainingSec: 25 * 60,
    endAt: null,
  };

  const WORKSPACE_LINKS = [
    { id: 'dashboard', label: 'Dashboard', hint: 'Overview & daily goals', hash: '#dashboard', accent: '#6C5CE7' },
    { id: 'practice', label: 'Practice Arena', hint: 'Adaptive question bank', hash: '#practice', accent: '#0EA5E9' },
    { id: 'ai-tools', label: 'AI Tools', hint: 'Teacher, Doubt & Quiz', hash: '#ai-tools/teacher', accent: '#8B5CF6' },
    { id: 'ami', label: 'AMI Assistant', hint: 'Live voice & research', hash: '#ami/live', accent: '#EC4899' },
    { id: 'achievers', label: 'Achievers Hub', hint: 'Boss Arena & flashcards', hash: '#achievers/arena', accent: '#F59E0B' },
    { id: 'planner', label: 'Study Planner', hint: 'Schedules & blocks', hash: '#planner', accent: '#10B981' },
    { id: 'create', label: 'Creator Studio', hint: 'Docs, decks & notes', hash: '#create', accent: '#6366F1' },
    { id: 'mistakes', label: 'Mistakes', hint: 'Weak spots & revision', hash: '#profile/mistakes', accent: '#EF4444' },
    { id: 'guide', label: 'Help Guide', hint: 'How every tool works', hash: '#user-guide', accent: '#64748B' },
  ];

  const TIMER_MODES = {
    focus: { id: 'focus', label: 'Focus', defaultMinutes: 25 },
    short: { id: 'short', label: 'Short Break', defaultMinutes: 5 },
    long: { id: 'long', label: 'Long Break', defaultMinutes: 15 },
  };

  function validateBaseUrl(raw) {
    if (typeof raw !== 'string') return { ok: false, error: 'Enter a valid LearnCo URL.' };
    const trimmed = raw.trim();
    if (!trimmed) return { ok: false, error: 'URL cannot be empty.' };
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { ok: false, error: 'Enter a full URL starting with https://.' };
    }
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isHttps && !isLocalHttp) {
      return {
        ok: false,
        error: 'Only https:// URLs (or http://localhost for testing) are allowed.',
      };
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return { ok: true, url: `${parsed.origin}${cleanPath}` };
  }

  function buildWorkspaceUrl(baseUrl, hash) {
    const validated = validateBaseUrl(baseUrl);
    const root = validated.ok ? validated.url : DEFAULT_BASE_URL;
    const safeHash =
      typeof hash === 'string' && /^#[a-z0-9/_-]{1,64}$/i.test(hash) ? hash : '#dashboard';
    return `${root}/${safeHash}`;
  }

  function sanitizeExternalUrl(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return '';
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
      return '';
    } catch {
      return '';
    }
  }

  function formatCountdown(totalSec) {
    const clamped = Math.max(0, Math.round(Number(totalSec) || 0));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getRemainingSeconds(timer) {
    if (!timer) return DEFAULT_TIMER.durationSec;
    if (timer.status === 'running' && typeof timer.endAt === 'number') {
      return Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    }
    return Math.max(0, Math.round(Number(timer.remainingSec) || 0));
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return date.toLocaleDateString();
  }

  global.LearnCoShared = {
    DEFAULT_BASE_URL,
    STORAGE_KEYS,
    DEFAULT_SETTINGS,
    DEFAULT_TIMER,
    WORKSPACE_LINKS,
    TIMER_MODES,
    validateBaseUrl,
    buildWorkspaceUrl,
    sanitizeExternalUrl,
    formatCountdown,
    getTodayKey,
    getRemainingSeconds,
    formatRelativeTime,
  };
})(typeof self !== 'undefined' ? self : window);
