import { useEffect, useSyncExternalStore } from 'react';

/**
 * Shared wall-clock focus timer.
 *
 * GenFocusTimerView and the ZenFocusCanvas overlay both read/control this
 * single store, so toggling Zen mode can never spawn a second, unsynced
 * 25:00 timer. The running countdown is anchored to an absolute
 * `endAtMs` deadline and re-derived from Date.now() on a 250ms ticker plus
 * visibilitychange/focus resyncs — background-tab interval throttling can
 * therefore no longer freeze or drift the clock.
 */
export interface FocusTimerState {
  timerSeconds: number;
  totalDurationSeconds: number;
  isRunning: boolean;
}

interface InternalFocusTimerState extends FocusTimerState {
  endAtMs: number | null;
}

const DEFAULT_DURATION_SECONDS = 25 * 60;

let state: InternalFocusTimerState = {
  timerSeconds: DEFAULT_DURATION_SECONDS,
  totalDurationSeconds: DEFAULT_DURATION_SECONDS,
  isRunning: false,
  endAtMs: null,
};

let snapshot: FocusTimerState = {
  timerSeconds: state.timerSeconds,
  totalDurationSeconds: state.totalDurationSeconds,
  isRunning: state.isRunning,
};

const listeners = new Set<() => void>();
let completionHandler: (() => void) | null = null;

function emit(): void {
  snapshot = {
    timerSeconds: state.timerSeconds,
    totalDurationSeconds: state.totalDurationSeconds,
    isRunning: state.isRunning,
  };
  listeners.forEach((listener) => listener());
}

function setState(patch: Partial<InternalFocusTimerState>): void {
  state = { ...state, ...patch };
  emit();
}

export function subscribeFocusTimer(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getFocusTimerSnapshot(): FocusTimerState {
  return snapshot;
}

export function getFocusTimerState(): FocusTimerState {
  return snapshot;
}

/**
 * Recompute remaining time from the wall-clock deadline. Returns true when
 * the timer reached zero on this call (completion handler already fired).
 */
export function syncFocusTimer(): boolean {
  if (!state.isRunning || state.endAtMs === null) return false;
  const left = Math.max(0, Math.ceil((state.endAtMs - Date.now()) / 1000));
  if (left <= 0) {
    const handler = completionHandler;
    setState({ timerSeconds: 0, isRunning: false, endAtMs: null });
    handler?.();
    return true;
  }
  if (left !== state.timerSeconds) {
    setState({ timerSeconds: left });
  }
  return false;
}

export function setFocusDuration(seconds: number): void {
  const next = Math.max(1, Math.round(seconds));
  setState({ timerSeconds: next, totalDurationSeconds: next, isRunning: false, endAtMs: null });
}

export function startFocusTimer(): void {
  if (state.timerSeconds <= 0) return;
  setState({ isRunning: true, endAtMs: Date.now() + state.timerSeconds * 1000 });
}

export function pauseFocusTimer(): void {
  if (!state.isRunning) return;
  const reachedZero = syncFocusTimer();
  if (reachedZero || !state.isRunning) return;
  const left = Math.max(0, Math.ceil(((state.endAtMs ?? Date.now()) - Date.now()) / 1000));
  setState({ timerSeconds: left, isRunning: false, endAtMs: null });
}

export function toggleFocusTimer(): void {
  if (state.isRunning) {
    pauseFocusTimer();
  } else {
    startFocusTimer();
  }
}

export function resetFocusTimer(seconds?: number): void {
  const next = Math.max(1, Math.round(seconds ?? state.totalDurationSeconds));
  setState({ timerSeconds: next, totalDurationSeconds: next, isRunning: false, endAtMs: null });
}

export function addFocusMinutes(minutes: number): void {
  const addSeconds = Math.max(0, Math.round(minutes * 60));
  if (!addSeconds) return;
  setState({
    timerSeconds: state.timerSeconds + addSeconds,
    totalDurationSeconds: state.totalDurationSeconds + addSeconds,
    endAtMs: state.isRunning && state.endAtMs !== null ? state.endAtMs + addSeconds * 1000 : state.endAtMs,
  });
}

export function setFocusCompletionHandler(handler: () => void): () => void {
  completionHandler = handler;
  return () => {
    if (completionHandler === handler) completionHandler = null;
  };
}

/** Subscribe a component to the shared timer and keep it wall-clock synced. */
export function useFocusTimer(): FocusTimerState {
  const snap = useSyncExternalStore(subscribeFocusTimer, getFocusTimerSnapshot, getFocusTimerSnapshot);

  useEffect(() => {
    if (!snap.isRunning) return;
    const sync = () => {
      syncFocusTimer();
    };
    const intervalId = setInterval(sync, 250);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', sync);
    sync();
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', sync);
    };
  }, [snap.isRunning]);

  return snap;
}
