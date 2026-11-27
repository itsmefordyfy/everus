import { addDays, localDay } from '@/lib/dates';

/**
 * "Your partner answered — your turn": the daily gates (`daily:YYYY-MM-DD`) the partner answered and this phone
 * hasn't, as `everus_answered_gates` reports them. The server hides the partner's answer itself until this phone
 * answers the same gate, so this list is the only sign of it, and it carries no content. Pure.
 */

/** How far back the server looks (it never returns older days whatever is asked). */
export const ANSWERED_WINDOW_DAYS = 14;

const DAILY_GATE = /^daily:\d{4}-\d{2}-\d{2}$/;

/** The `p_since` to ask with: the local day `ANSWERED_WINDOW_DAYS` before `now`. */
export function answeredSince(now: Date): string {
  return addDays(localDay(now), -ANSWERED_WINDOW_DAYS);
}

/**
 * The function's answer (rows `{ gate }`, or plain strings) as unique daily gates, newest first. Anything that
 * isn't a well-formed daily gate is dropped: what a server returns is untrusted.
 */
export function parseAnsweredGates(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const gates = new Set<string>();
  for (const item of value) {
    const gate = typeof item === 'string' ? item : typeof item === 'object' && item !== null ? (item as { gate?: unknown }).gate : null;
    if (typeof gate === 'string' && DAILY_GATE.test(gate)) gates.add(gate);
  }
  return [...gates].sort().reverse();
}

export function sameGates(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((gate, index) => gate === b[index]);
}
