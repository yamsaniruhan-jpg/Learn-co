export interface SharedFocusTimerState {
  remainingSec: number;
  totalDurationSec: number;
  isRunning: boolean;
  endAtMs: number | null;
  updatedAtMs: number;
}

const STORAGE_KEY = 'learnco_shared_focus_timer_v1';
export const FOCUS_TIMER_SYNC_EVENT = 'learnco_focus_timer_sync';

export function readSharedFocusTimer(defaultDurationSec = 25 * 60): SharedFocusTimerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        remainingSec: defaultDurationSec,
        totalDurationSec: defaultDurationSec,
        isRunning: false,
        endAtMs: null,
        updatedAtMs: Date.now(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<SharedFocusTimerState>;
    const totalDurationSec =
      typeof parsed.totalDurationSec === 'number' && parsed.totalDurationSec > 0
        ? Math.floor(parsed.totalDurationSec)
        : defaultDurationSec;
    if (parsed.isRunning && typeof parsed.endAtMs === 'number' && Number.isFinite(parsed.endAtMs)) {
      const remainingSec = Math.max(0, Math.ceil((parsed.endAtMs - Date.now()) / 1000));
      return {
        remainingSec,
        totalDurationSec,
        isRunning: remainingSec > 0,
        endAtMs: remainingSec > 0 ? parsed.endAtMs : null,
        updatedAtMs: Date.now(),
      };
    }
    return {
      remainingSec:
        typeof parsed.remainingSec === 'number' && parsed.remainingSec >= 0
          ? Math.floor(parsed.remainingSec)
          : defaultDurationSec,
      totalDurationSec,
      isRunning: false,
      endAtMs: null,
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
    };
  } catch {
    return {
      remainingSec: defaultDurationSec,
      totalDurationSec: defaultDurationSec,
      isRunning: false,
      endAtMs: null,
      updatedAtMs: Date.now(),
    };
  }
}

export function writeSharedFocusTimer(next: SharedFocusTimerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/availability errors
  }
  try {
    window.dispatchEvent(new CustomEvent<SharedFocusTimerState>(FOCUS_TIMER_SYNC_EVENT, { detail: next }));
  } catch {
    // Ignore restricted environments
  }
}
