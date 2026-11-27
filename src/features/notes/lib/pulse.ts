/**
 * "Thinking of you" is one tap, so it's easy to send ten by accident. One every ten minutes keeps it meaningful (and
 * the partner's phone quiet); the limit is this phone's, kept in the key-value store. Pure.
 */
export const PULSE_COOLDOWN_MS = 10 * 60 * 1000;

export const PULSE_KEY = 'notes:pulse:last';

/** Milliseconds until another pulse may be sent (0 when it may now). An unreadable or future-dated stamp doesn't block. */
export function pulseWaitMs(lastSentAt: string | null, now: Date): number {
  if (!lastSentAt) return 0;
  const last = Date.parse(lastSentAt);
  if (!Number.isFinite(last) || last > now.getTime()) return 0;
  return Math.max(0, last + PULSE_COOLDOWN_MS - now.getTime());
}

/** Whole minutes to show for a wait ("in 3 min"), at least 1 while any wait is left. */
export function waitMinutes(ms: number): number {
  return ms <= 0 ? 0 : Math.max(1, Math.ceil(ms / 60_000));
}
