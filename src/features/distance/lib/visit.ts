import { daysBetween } from '@/lib/dates';

/**
 * The countdown to the next time together, and how long this stretch apart has lasted. Days are local `YYYY-MM-DD`
 * (`lib/dates.ts`); `today` is the phone's own day.
 */

export type VisitCountdown =
  | { state: 'none' }
  | { state: 'upcoming'; days: number; weeks: number; extraDays: number }
  | { state: 'today' }
  /** The day has passed and nothing newer was set: time to say they're together, or set the next one. */
  | { state: 'past'; daysAgo: number };

export function visitCountdown(nextVisit: string | null, today: string): VisitCountdown {
  if (!nextVisit) return { state: 'none' };
  const days = daysBetween(today, nextVisit);
  if (days > 0) return { state: 'upcoming', days, weeks: Math.floor(days / 7), extraDays: days % 7 };
  if (days === 0) return { state: 'today' };
  return { state: 'past', daysAgo: -days };
}

/** Days since they last saw each other (`apartSince`); null when not set, never below zero. */
export function daysApart(apartSince: string | null, today: string): number | null {
  if (!apartSince) return null;
  return Math.max(0, daysBetween(apartSince, today));
}

/**
 * How far along the way back to each other they are: 0 on the day they parted, 1 on the day they meet. Null unless both
 * days are set and the visit is after the parting.
 */
export function journeyFraction(apartSince: string | null, nextVisit: string | null, today: string): number | null {
  if (!apartSince || !nextVisit) return null;
  const total = daysBetween(apartSince, nextVisit);
  if (total <= 0) return null;
  return Math.min(1, Math.max(0, daysBetween(apartSince, today) / total));
}
