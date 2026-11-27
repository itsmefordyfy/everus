/**
 * A heart waiting to be felt (the partner's latest "Thinking of you", sent while the lamp was closed), shared by the heart lamp
 * and the widgets: both ask the same question of the same note. Pure.
 */

/** A heart sent while the lamp was closed is still "waiting" this long: opening the lamp inside it plays it once. */
export const HEART_FRESH_MS = 30 * 60 * 1000;

/** The key-value entry holding the partner's latest heart this phone has already played on the lamp (so it plays once). */
export const FELT_KEY = 'lamp:felt-heart';

/**
 * Whether opening the lamp now should play a heart the partner sent while it was closed (owner, 2026-11-24: the push says
 * they sent a heart, and "when they open the lamp" they feel it): the partner's latest heart is recent and not already felt.
 */
export function heartWaiting(latest: { id: string; deliveredAt: string } | null, feltId: string | null, now: number): boolean {
  if (!latest || latest.id === feltId) return false;
  const at = Date.parse(latest.deliveredAt);
  if (!Number.isFinite(at) || at > now) return false;
  return now - at < HEART_FRESH_MS;
}
