import type { MilestoneRow, PersonRow } from '@/db/schema';
import { addDays, addMonths, localDay, nextAnniversary, nextYearly, type YearlyOccurrence } from '@/lib/dates';
import type { LocalReminder } from '@/lib/notifications';

import { MILESTONE_STRINGS } from '../strings';
import { occurrenceOf } from './upcoming';

/** Every id this feature schedules starts with it (`replaceScheduled` replaces the whole set). */
export const MILESTONE_REMINDER_PREFIX = 'milestone:';

/** The hour a milestone reminder arrives on its day: a calm morning, not midnight. */
export const REMINDER_HOUR = 9;

/**
 * iOS keeps at most 64 pending local notifications for the whole app, shared with the other features' reminders, so
 * this feature keeps only its soonest ones; the set is rebuilt on every data change and every return to the app.
 */
export const MAX_MILESTONE_REMINDERS = 24;

/** Days before the start date's anniversary and the partner's birthday for the heads-up (time to plan something). */
export const DEFAULT_HEADS_UP_DAYS = 3;

export type MilestoneReminderInput = {
  /** couple_profile.start_date. */
  startDate: string | null;
  milestones: readonly MilestoneRow[];
  people: readonly PersonRow[];
  /** This phone's member id: my own birthday is not reminded. */
  me: string;
  /** "Mia & Leo", for the anniversary's words. */
  coupleNames: string;
  /** Null: no heads-up before the anniversary. */
  anniversaryDaysBefore: number | null;
  birthdayDaysBefore: number | null;
  /** Days of warning for a milestone that set none of its own (null: only the day itself). */
  milestoneDaysBefore?: number | null;
  /** A reminder for the next monthly return of the start date (monthsary). */
  monthsary?: boolean;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function morningOf(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, REMINDER_HOUR, 0, 0, 0);
}

/**
 * The reminders for an occurrence: one on the day, and one `daysBefore` days ahead of it (when that is set and more
 * than 0). Times already gone are dropped here, so a heads-up that has passed isn't sent late.
 */
function around(
  id: string,
  occurrence: YearlyOccurrence,
  daysBefore: number | null,
  now: Date,
  onDay: { title: string; body: string },
  before: { title: string; body: string },
  url: string,
): LocalReminder[] {
  const reminders: LocalReminder[] = [];
  if (daysBefore !== null && daysBefore > 0) {
    reminders.push({ id: `${id}:${occurrence.date}:before`, at: morningOf(addDays(occurrence.date, -daysBefore)), ...before, url });
  }
  reminders.push({ id: `${id}:${occurrence.date}`, at: morningOf(occurrence.date), ...onDay, url });
  return reminders.filter((reminder) => reminder.at.getTime() > now.getTime());
}

/**
 * Every milestone reminder this phone should have pending, from the data alone (pure; the runner hands it to
 * `replaceScheduled`). The start date's anniversary (on the day at 9:00, and a heads-up before), each milestone that
 * asked for one (`remind_days_before` days ahead, and on the day), and the partner's birthday. Soonest first, capped.
 */
export function buildMilestoneReminders(input: MilestoneReminderInput, now: Date): LocalReminder[] {
  const { reminders: words } = MILESTONE_STRINGS;
  const all: LocalReminder[] = [];

  if (input.startDate && DAY.test(input.startDate)) {
    const next = nextAnniversary(input.startDate, now);
    all.push(
      ...around(
        `${MILESTONE_REMINDER_PREFIX}anniversary`,
        next,
        input.anniversaryDaysBefore,
        now,
        { title: words.anniversaryTitle(next.years), body: words.anniversaryBody(input.coupleNames, next.years) },
        { title: words.anniversarySoonTitle(next.years), body: words.anniversarySoonBody(input.anniversaryDaysBefore ?? 0) },
        '/',
      ),
    );
  }

  // The monthsary: each month's return of the start date that isn't a year's anniversary (those have their own).
  if (input.monthsary && input.startDate && DAY.test(input.startDate)) {
    const today = localDay(now);
    let months = 1;
    while (months % 12 === 0 || addMonths(input.startDate, months) < today) months += 1;
    const date = addMonths(input.startDate, months);
    const names = input.coupleNames;
    const daysBefore = input.anniversaryDaysBefore;
    const url = '/';
    const base = `${MILESTONE_REMINDER_PREFIX}monthsary:${date}`;
    const list: LocalReminder[] = [{ id: base, at: morningOf(date), title: words.monthsaryTitle(months), body: words.monthsaryBody(names, months), url }];
    if (daysBefore !== null && daysBefore > 0) {
      list.push({ id: `${base}:before`, at: morningOf(addDays(date, -daysBefore)), title: words.monthsarySoonTitle(months), body: words.monthsarySoonBody(daysBefore), url });
    }
    all.push(...list.filter((reminder) => reminder.at.getTime() > now.getTime()));
  }

  for (const milestone of input.milestones) {
    // Its own lead time wins; one without falls back to the heads-up in Settings (so every date warns, owner's call).
    const lead = milestone.remind_days_before !== null && milestone.remind_days_before >= 0 ? milestone.remind_days_before : (input.milestoneDaysBefore ?? null);
    if (lead === null) continue;
    const next = occurrenceOf(milestone, now);
    if (!next) continue;
    all.push(
      ...around(
        `${MILESTONE_REMINDER_PREFIX}${milestone.id}`,
        next,
        lead,
        now,
        { title: milestone.title, body: words.milestoneTodayBody(next.years) },
        { title: milestone.title, body: words.milestoneSoonBody(lead) },
        `/milestones/${milestone.id}`,
      ),
    );
  }

  for (const person of input.people) {
    if (person.id === input.me || !person.birthday || !DAY.test(person.birthday)) continue;
    const next = nextYearly(person.birthday, now);
    all.push(
      ...around(
        `${MILESTONE_REMINDER_PREFIX}birthday:${person.id}`,
        next,
        input.birthdayDaysBefore,
        now,
        { title: words.birthdayTitle(person.display_name), body: words.birthdayBody },
        { title: words.birthdaySoonTitle(person.display_name), body: words.birthdaySoonBody(input.birthdayDaysBefore ?? 0) },
        '/milestones',
      ),
    );
  }

  all.sort((a, b) => a.at.getTime() - b.at.getTime() || a.id.localeCompare(b.id));
  return all.slice(0, MAX_MILESTONE_REMINDERS);
}
