import type { VisitPlanRow } from '@/db/schema';

import { daysBetween } from './dates';

/**
 * Which visit the countdown is for (Home's card, the Lock Screen widget and the Apple Watch), pure. It lives in `lib/` because the
 * long-distance feature, the widgets and the Watch all read it. Days are local `YYYY-MM-DD` (`lib/dates.ts`); `today` is the
 * phone's own day. The plans come from the Visit planner (EverUs Pro); the free date is the one set on Long distance.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What the planner needs of a plan to pick the next visit. */
export type VisitDays = Pick<VisitPlanRow, 'id' | 'starts_on' | 'ends_on' | 'booked'>;

export type NextVisit = {
  /** The day to count down to: the first day of the visit, or today while a visit is under way. */
  day: string;
  /** `free`: the date set on Long distance; `planner`: the earliest upcoming plan. */
  from: 'free' | 'planner';
  planId: string | null;
};

const validDay = (value: string | null | undefined): string | null => (value && DAY.test(value) ? value : null);

/** The last day of a plan (a one-day visit ends where it starts). */
export const endOf = (plan: Pick<VisitPlanRow, 'starts_on' | 'ends_on'>): string => {
  const end = validDay(plan.ends_on);
  return end && end >= plan.starts_on ? end : plan.starts_on;
};

/** Plans that haven't ended by `today`, soonest first (booked before unbooked on the same day). Plans with a bad day are left out. */
export function upcomingVisits<T extends VisitDays>(plans: readonly T[], today: string): T[] {
  return plans
    .filter((plan) => validDay(plan.starts_on) !== null && endOf(plan) >= today)
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on) || Number(b.booked) - Number(a.booked) || a.id.localeCompare(b.id));
}

/** Plans that have ended, most recent first. */
export function pastVisits<T extends VisitDays>(plans: readonly T[], today: string): T[] {
  return plans
    .filter((plan) => validDay(plan.starts_on) !== null && endOf(plan) < today)
    .sort((a, b) => b.starts_on.localeCompare(a.starts_on) || a.id.localeCompare(b.id));
}

/**
 * The visit the countdown is for (Home's card, the widget and the Watch). The date set on Long distance wins while it is today or
 * ahead; when it is empty or has passed, the earliest upcoming plan stands in for it (a visit under way counts as today). With no
 * plan either, a passed free date is kept so the card can say "you were together" and ask for the next one.
 */
export function nextVisitFrom(plans: readonly VisitDays[], free: string | null, today: string): NextVisit | null {
  const freeDay = validDay(free);
  if (freeDay && freeDay >= today) return { day: freeDay, from: 'free', planId: null };
  const next = upcomingVisits(plans, today)[0];
  if (next) return { day: next.starts_on > today ? next.starts_on : today, from: 'planner', planId: next.id };
  if (freeDay) return { day: freeDay, from: 'free', planId: null };
  return null;
}

/** Whole days from `today` to the next visit (0 on the day, never negative); null with no visit ahead. */
export function daysToNextVisit(plans: readonly VisitDays[], free: string | null, today: string): number | null {
  const next = nextVisitFrom(plans, free, today);
  if (!next) return null;
  const days = daysBetween(today, next.day);
  return days >= 0 ? days : null;
}

/** "Manila to Naga", "Naga" or "Manila"; null when neither place is set. */
export function routeText(plan: Pick<VisitPlanRow, 'from_place' | 'to_place'>): string | null {
  const from = plan.from_place?.trim();
  const to = plan.to_place?.trim();
  if (from && to) return `${from} to ${to}`;
  return from || to || null;
}
