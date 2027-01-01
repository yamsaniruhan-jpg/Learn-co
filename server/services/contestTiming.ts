export type ContestTimingStatus = 'active' | 'expired' | 'invalid';

export interface ContestTimingResult {
  status: ContestTimingStatus;
  elapsedSeconds: number;
  remainingSeconds: number;
}

/** Server-authoritative contest clock shared by the timed Olympiad API. */
export function evaluateContestTiming(
  startedAt: string,
  durationSeconds: number,
  nowMs: number = Date.now()
): ContestTimingResult {
  const startedAtMs = Date.parse(startedAt);
  if (
    !Number.isFinite(startedAtMs) ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0 ||
    !Number.isFinite(nowMs) ||
    nowMs < startedAtMs
  ) {
    return { status: 'invalid', elapsedSeconds: 0, remainingSeconds: 0 };
  }

  const durationMs = durationSeconds * 1000;
  const elapsedMs = nowMs - startedAtMs;
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const remainingSeconds = Math.max(0, Math.ceil((durationMs - elapsedMs) / 1000));
  return {
    status: elapsedMs > durationMs ? 'expired' : 'active',
    elapsedSeconds,
    remainingSeconds
  };
}
