import type { PlanRow } from '@/db/schema';

/**
 * Reminders for planned dates (prefix `plan:`): a heads-up `headsUpDays` ahead at 9 AM (the Settings choice, 3 by default; skipped
 * when it would land on the day before, which has its own), the evening before (6 PM) and two hours before. Rebuilt from the
 * plans every time they change, so a moved or cancelled date never leaves a stale reminder. Pure; the runner
 * schedules what this returns.
 */

export const PLAN_REMINDER_PREFIX = 'plan:';
export const DAY_BEFORE_HOUR = 18;
export const HEADS_UP_HOUR = 9;
export const SOON_MS = 2 * 60 * 60 * 1000;

/** The same shape as `LocalReminder` (lib/notifications), kept here so this file stays free of native modules. */
export type PlanReminder = { id: string; at: Date; title: string; body: string; url?: string };

export type PlanReminderWords = {
  dayBeforeTitle: (title: string) => string;
  dayBeforeBody: (time: string, place: string | null) => string;
  headsUpTitle: (title: string) => string;
  headsUpBody: (inDays: number, time: string, place: string | null) => string;
  soonTitle: (title: string) => string;
  soonBody: (place: string | null) => string;
};

/** Every reminder still ahead of `now` for plans that are planned (goals are targets, not dates, and get none). */
export function buildPlanReminders(plans: readonly PlanRow[], now: Date, words: PlanReminderWords, formatClock: (at: Date) => string, headsUpDays = 0): PlanReminder[] {
  const reminders: PlanReminder[] = [];
  for (const plan of plans) {
    if (plan.status !== 'planned' || plan.kind === 'goal' || !plan.planned_for) continue;
    const at = new Date(plan.planned_for);
    if (Number.isNaN(at.getTime()) || at.getTime() <= now.getTime()) continue;
    const url = `/plan/${plan.id}`;
    if (headsUpDays >= 2) {
      const headsUp = new Date(at.getFullYear(), at.getMonth(), at.getDate() - headsUpDays, HEADS_UP_HOUR, 0, 0, 0);
      if (headsUp.getTime() > now.getTime()) {
        reminders.push({ id: `${PLAN_REMINDER_PREFIX}${plan.id}:heads-up`, at: headsUp, title: words.headsUpTitle(plan.title), body: words.headsUpBody(headsUpDays, formatClock(at), plan.place_name), url });
      }
    }
    const dayBefore = new Date(at.getFullYear(), at.getMonth(), at.getDate() - 1, DAY_BEFORE_HOUR, 0, 0, 0);
    if (dayBefore.getTime() > now.getTime()) {
      reminders.push({ id: `${PLAN_REMINDER_PREFIX}${plan.id}:day-before`, at: dayBefore, title: words.dayBeforeTitle(plan.title), body: words.dayBeforeBody(formatClock(at), plan.place_name), url });
    }
    const soon = new Date(at.getTime() - SOON_MS);
    if (soon.getTime() > now.getTime()) {
      reminders.push({ id: `${PLAN_REMINDER_PREFIX}${plan.id}:soon`, at: soon, title: words.soonTitle(plan.title), body: words.soonBody(plan.place_name), url });
    }
  }
  return reminders.sort((a, b) => a.at.getTime() - b.at.getTime());
}
