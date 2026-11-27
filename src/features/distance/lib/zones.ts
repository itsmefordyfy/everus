/**
 * Two people, two clocks. Pure helpers over `Intl` (Hermes ships it): what time it is in a time zone, whether someone is
 * probably asleep, and when both of you are awake. A time zone is an IANA name ("Asia/Manila"), kept on each person's own
 * row; nothing here reads the phone's clock except `deviceTimeZone`.
 */

/** Awake from 07:00 until 23:00 local time; outside it a person is probably asleep (a guess, never a fact). */
export const AWAKE_FROM_MINUTES = 7 * 60;
export const AWAKE_UNTIL_MINUTES = 23 * 60;

const STEP_MINUTES = 15;
const SEARCH_HOURS = 48;

export function isValidTimeZone(zone: unknown): zone is string {
  if (typeof zone !== 'string' || zone.trim() === '') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** The time zone this phone is in now, or null when the runtime can't say. */
export function deviceTimeZone(): string | null {
  try {
    const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimeZone(zone) ? zone : null;
  } catch {
    return null;
  }
}

export type ZoneClock = { hour: number; minute: number; day: string; minutesOfDay: number };

const formatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(zone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    formatters.set(zone, formatter);
  }
  return formatter;
}

/** The wall clock in `zone` at the moment `at`. */
export function clockIn(zone: string, at: Date): ZoneClock {
  const values: Record<string, string> = {};
  for (const part of partsFormatter(zone).formatToParts(at)) values[part.type] = part.value;
  const hour = Number(values.hour) % 24;
  const minute = Number(values.minute);
  return { hour, minute, day: `${values.year}-${values.month}-${values.day}`, minutesOfDay: hour * 60 + minute };
}

/** The time of day in `zone` as the phone's language writes it ("9:41 PM", "21:41"). */
export function formatTimeIn(zone: string, at: Date, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(at);
}

/** Whether it is a day ahead of, behind or the same as `reference`'s day at the moment `at` (+1, -1, 0). */
export function dayDifference(zone: string, reference: string, at: Date): -1 | 0 | 1 {
  const a = clockIn(zone, at).day;
  const b = clockIn(reference, at).day;
  return a === b ? 0 : a > b ? 1 : -1;
}

/** Whole and half hours between two zones at `at` (positive when `zone` is ahead of `reference`). */
export function hoursAhead(zone: string, reference: string, at: Date): number {
  const a = clockIn(zone, at);
  const b = clockIn(reference, at);
  let minutes = a.minutesOfDay - b.minutesOfDay;
  if (a.day > b.day) minutes += 24 * 60;
  else if (a.day < b.day) minutes -= 24 * 60;
  return minutes / 60;
}

export function isAwakeAt(minutesOfDay: number): boolean {
  return minutesOfDay >= AWAKE_FROM_MINUTES && minutesOfDay < AWAKE_UNTIL_MINUTES;
}

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';

/** A word for the part of the day, for the sun or moon beside a clock and for spoken labels. */
export function dayPartOf(hour: number): DayPart {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export type CallWindow = {
  /** Both of you are awake right now. */
  openNow: boolean;
  /** When it opens (now, when `openNow`). */
  start: Date;
  /** When the first of you goes to sleep. */
  end: Date;
};

/**
 * The next stretch (within two days) when both people are awake, looked for in quarter-hour steps; null when the zones
 * never overlap in waking hours (rare, but a 12-hour gap with early risers gets close).
 */
export function callWindow(zoneA: string, zoneB: string, now: Date): CallWindow | null {
  const bothAwake = (at: Date) => isAwakeAt(clockIn(zoneA, at).minutesOfDay) && isAwakeAt(clockIn(zoneB, at).minutesOfDay);
  const step = STEP_MINUTES * 60_000;
  const limit = now.getTime() + SEARCH_HOURS * 3_600_000;
  let at = now.getTime();
  // Quarter-hour boundaries line up with every zone's minutes except a few odd ones (Nepal's :45 still does).
  while (at <= limit && !bothAwake(new Date(at))) at += step;
  if (at > limit) return null;
  const start = new Date(at);
  while (at <= limit && bothAwake(new Date(at))) at += step;
  return { openNow: start.getTime() === now.getTime(), start, end: new Date(at) };
}
