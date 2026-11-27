import { getCalendars } from 'expo-localization';

/**
 * What the date and time pickers (components/ui) need: local `YYYY-MM-DD` days, the month grid and the phone's own
 * formats. Kept apart from lib/dates (the relationship math) so the pickers don't depend on it.
 */

/** A local calendar day, `YYYY-MM-DD`. */
export type ISODate = string;

/** A calendar month: `month` 0–11, as JavaScript's Date counts them. */
export type CalendarMonth = { year: number; month: number };

const pad = (value: number) => String(value).padStart(2, '0');

export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses `YYYY-MM-DD` as local midnight (not UTC, which `new Date(iso)` would use). */
export function parseISODate(iso: ISODate): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

/** A day in the phone's own style ("Feb 14, 2021"). */
export function formatDate(iso: ISODate, options?: Intl.DateTimeFormatOptions): string {
  return parseISODate(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', ...options });
}

/** A time of day as stored (24-hour "HH:MM"), or null when it isn't one. */
export function parseTime(value: string | null | undefined): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

/** "HH:MM" from a picked time, for storing. */
export function toTimeString(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A stored time in the phone's own style ("3:00 PM", or "15:00" where that's the custom). */
export function formatTime(value: string): string {
  const time = parseTime(value);
  if (!time) return value;
  return new Date(2000, 0, 1, time.hour, time.minute).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** The month an ISO date falls in. */
export function monthOf(date: ISODate): CalendarMonth {
  const [year, month] = date.split('-').map(Number);
  return { year, month: month - 1 };
}

export function addCalendarMonths({ year, month }: CalendarMonth, count: number): CalendarMonth {
  const total = year * 12 + month + count;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}

/**
 * The month as weeks of seven days from `weekStart` (0 Sunday … 6 Saturday), each a local ISO date or null for the
 * blanks around it. Built from the calendar alone, never from a Date at midnight, so a time zone can't move a day.
 */
export function monthGrid({ year, month }: CalendarMonth, weekStart = 0): (ISODate | null)[][] {
  const firstWeekday = (new Date(year, month, 1).getDay() - weekStart + 7) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (ISODate | null)[] = [...Array<null>(firstWeekday).fill(null), ...Array.from({ length: days }, (_, index) => `${year}-${pad(month + 1)}-${pad(index + 1)}`)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (ISODate | null)[][] = [];
  for (let start = 0; start < cells.length; start += 7) weeks.push(cells.slice(start, start + 7));
  return weeks;
}

/** Whether a day may be picked, given the field's own limits (none unless the field sets them). */
export function isSelectable(date: ISODate, minimum: ISODate | undefined, maximum: ISODate | undefined): boolean {
  return (!minimum || date >= minimum) && (!maximum || date <= maximum);
}

/** The first day of the week on this phone (0 Sunday … 6 Saturday); Sunday when it isn't known. */
export function firstWeekday(): number {
  const day = getCalendars()[0]?.firstWeekday;
  // expo-localization counts Sunday as 1.
  return typeof day === 'number' && day >= 1 && day <= 7 ? day - 1 : 0;
}
