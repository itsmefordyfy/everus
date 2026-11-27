/** Times as letters show them, in the phone's own style. */

/** "Sat, Nov 22" (the year only when it isn't this one). */
export function letterDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' });
}

/** "Sat, Nov 22, 9:00 PM". */
export function letterDateTime(iso: string, now: Date = new Date()): string {
  const time = new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${letterDate(iso, now)}, ${time}`;
}

/** "22 November 2026" style, for the italic date line on a letter. */
export function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** A voice note's length as "m:ss". */
export function clock(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export type Relative = { unit: 'now' } | { unit: 'minutes' | 'hours'; value: number } | { unit: 'date' };

/** How long ago, for a recent moment (a pulse): minutes, hours, or past a day just the date. */
export function relativeTime(iso: string, now: Date): Relative {
  const ms = now.getTime() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 60_000) return { unit: 'now' };
  if (ms < 3_600_000) return { unit: 'minutes', value: Math.floor(ms / 60_000) };
  if (ms < 86_400_000) return { unit: 'hours', value: Math.floor(ms / 3_600_000) };
  return { unit: 'date' };
}
