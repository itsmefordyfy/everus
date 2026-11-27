/**
 * How long after the accomplishment that queued the question it may show. EverUs holds all private, emotional things (a memory,
 * a milestone, a capsule opened), so the question never appears in the minute after one: by then the couple has had their moment
 * and gone back to a calm screen. The shared rules' own `pendingTtlMs` (10 minutes) still drops a question that waited too long.
 */
export const QUIET_AFTER_MOMENT_MS = 60_000;

/** Milliseconds still to wait on a calm screen before the question may show: the quiet time after the accomplishment, and at least `settleMs`. */
export function msUntilMayShow(now: number, accomplishedAt: number, settleMs: number): number {
  const quiet = Math.max(0, accomplishedAt + QUIET_AFTER_MOMENT_MS - now);
  return Math.max(quiet, settleMs);
}
