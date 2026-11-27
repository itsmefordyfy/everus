/**
 * Calendar-day math for the counter, anniversaries, birthdays and daily gates. Days are local
 * `YYYY-MM-DD` strings (what the phone's calendar says), never UTC midnight. Arithmetic on days runs in
 * UTC on purpose: a calendar day has no time zone, and UTC has no daylight-saving gaps.
 */

const DAY_MS = 86_400_000;

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

function parts(day: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new Error(`Not a YYYY-MM-DD day: ${day}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

function format(y: number, m: number, d: number): string {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

function utc(day: string): number {
  const { y, m, d } = parts(day);
  return Date.UTC(y, m - 1, d);
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The phone-local calendar day of `now`. */
export function localDay(now: Date): string {
  return format(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Calendar days from `a` to `b` (negative when `b` is earlier). */
export function daysBetween(a: string, b: string): number {
  return Math.round((utc(b) - utc(a)) / DAY_MS);
}

export function addDays(day: string, count: number): string {
  const date = new Date(utc(day) + count * DAY_MS);
  return format(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/**
 * `count` months after `day`, kept on the last day of a shorter month (Jan 31 + 1 month = Feb 28, or
 * Feb 29 in a leap year). Always counted from `day` itself, so Jan 31 + 2 months is Mar 31, not Mar 28.
 */
export function addMonths(day: string, count: number): string {
  const { y, m, d } = parts(day);
  const index = y * 12 + (m - 1) + count;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return format(year, month, Math.min(d, daysInMonth(year, month)));
}

export type TogetherParts = { years: number; months: number; days: number; totalDays: number };

/** How long since `start` (a `YYYY-MM-DD`), in calendar years, months and days, plus the total days. A future start reads as zero. */
export function togetherParts(start: string, now: Date): TogetherParts {
  const today = localDay(now);
  const totalDays = daysBetween(start, today);
  if (totalDays <= 0) return { years: 0, months: 0, days: 0, totalDays: 0 };

  const from = parts(start);
  const to = parts(today);
  // The most whole months that fit, then step back one if the month-end-clamped date overshoots.
  let months = (to.y - from.y) * 12 + (to.m - from.m);
  while (months > 0 && addMonths(start, months) > today) months -= 1;
  const days = daysBetween(addMonths(start, months), today);
  return { years: Math.floor(months / 12), months: months % 12, days, totalDays };
}

export type YearlyOccurrence = { date: string; years: number; inDays: number };

function occurrence(date: string, now: Date, minimumYears: number): YearlyOccurrence {
  const today = localDay(now);
  let years = Math.max(minimumYears, parts(today).y - parts(date).y);
  // Same clamping as months: Feb 29 lands on Feb 28 in a common year.
  let next = addMonths(date, years * 12);
  while (next < today) {
    years += 1;
    next = addMonths(date, years * 12);
  }
  return { date: next, years, inDays: daysBetween(today, next) };
}

/** The next anniversary of `start` (today counts, `inDays` 0). The start day itself is not one: the first is a year later. */
export function nextAnniversary(start: string, now: Date): YearlyOccurrence {
  return occurrence(start, now, 1);
}

/** The next yearly return of `date` (birthdays, milestones); today counts. A date still ahead is itself, with `years` 0. */
export function nextYearly(date: string, now: Date): YearlyOccurrence {
  return occurrence(date, now, 0);
}

/** The ISO-8601 week of `now`'s local day, as `YYYY-Www` (weeks start on Monday; week 1 holds the first Thursday). */
export function isoWeek(now: Date): string {
  const { y, m, d } = parts(localDay(now));
  const date = new Date(Date.UTC(y, m - 1, d));
  const weekday = date.getUTCDay() || 7;
  // The Thursday of this week decides the week-year.
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const weekYear = date.getUTCFullYear();
  const week = Math.ceil(((date.getTime() - Date.UTC(weekYear, 0, 1)) / DAY_MS + 1) / 7);
  return `${weekYear}-W${pad(week)}`;
}
