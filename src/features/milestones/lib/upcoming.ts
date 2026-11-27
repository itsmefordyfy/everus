import type { MilestoneKind, MilestoneRow, PersonRow } from '@/db/schema';
import { daysBetween, localDay, nextYearly, togetherParts, type YearlyOccurrence } from '@/lib/dates';

import { MILESTONE_STRINGS } from '../strings';
import { kindOf } from './kinds';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * When a milestone comes next: a yearly one on its next return (today counts; `years` is how many years it marks), a
 * one-off on its own day while that is today or ahead, else never (null).
 */
export function occurrenceOf(milestone: Pick<MilestoneRow, 'date' | 'repeats_yearly'>, now: Date): YearlyOccurrence | null {
  if (!DAY.test(milestone.date)) return null;
  if (milestone.repeats_yearly) return nextYearly(milestone.date, now);
  const inDays = daysBetween(localDay(now), milestone.date);
  return inDays >= 0 ? { date: milestone.date, years: 0, inDays } : null;
}

export type UpcomingMilestone = YearlyOccurrence & { milestone: MilestoneRow };
export type PastMilestone = { milestone: MilestoneRow; yearsAgo: number };

/**
 * The milestones screen's two lists. Upcoming: every coming occurrence, soonest first. The timeline: what already
 * happened (its day before today), newest first. A yearly milestone is in both, its first time on the timeline and its
 * next return in Upcoming; a one-off milestone happening today is only in Upcoming until tomorrow.
 */
export function splitMilestones(rows: readonly MilestoneRow[], now: Date): { upcoming: UpcomingMilestone[]; past: PastMilestone[] } {
  const today = localDay(now);
  const upcoming: UpcomingMilestone[] = [];
  const past: PastMilestone[] = [];
  for (const milestone of rows) {
    const next = occurrenceOf(milestone, now);
    if (next) upcoming.push({ ...next, milestone });
    if (DAY.test(milestone.date) && milestone.date < today) past.push({ milestone, yearsAgo: togetherParts(milestone.date, now).years });
  }
  upcoming.sort((a, b) => a.inDays - b.inDays || a.milestone.title.localeCompare(b.milestone.title));
  past.sort((a, b) => (a.milestone.date === b.milestone.date ? b.milestone.created_at.localeCompare(a.milestone.created_at) : a.milestone.date < b.milestone.date ? 1 : -1));
  return { upcoming, past };
}

export type UpcomingEvent = YearlyOccurrence & {
  /** Stable across renders: `milestone:<id>` or `birthday:<personId>`. */
  key: string;
  source: 'milestone' | 'birthday';
  /** The milestone's id, or the person's. */
  id: string;
  personId: string | null;
  title: string;
  kind: MilestoneKind;
};

/** Milestones and the people's birthdays that come next, soonest first (Home's "Coming up"). */
export function upcomingEvents(data: { milestones: readonly MilestoneRow[]; people: readonly Pick<PersonRow, 'id' | 'display_name' | 'birthday'>[] }, now: Date, limit: number): UpcomingEvent[] {
  const events: UpcomingEvent[] = [];
  for (const milestone of data.milestones) {
    const next = occurrenceOf(milestone, now);
    if (!next) continue;
    events.push({ ...next, key: `milestone:${milestone.id}`, source: 'milestone', id: milestone.id, personId: null, title: milestone.title, kind: kindOf(milestone.kind) });
  }
  // A birthday the couple also keeps as a milestone is shown once, as their milestone.
  const birthdayDays = new Set(events.filter((event) => event.kind === 'birthday').map((event) => event.date));
  for (const person of data.people) {
    if (!person.birthday || !DAY.test(person.birthday)) continue;
    const next = nextYearly(person.birthday, now);
    if (birthdayDays.has(next.date)) continue;
    events.push({ ...next, key: `birthday:${person.id}`, source: 'birthday', id: person.id, personId: person.id, title: MILESTONE_STRINGS.birthdayOf(person.display_name), kind: 'birthday' });
  }
  events.sort((a, b) => a.inDays - b.inDays || a.title.localeCompare(b.title));
  return events.slice(0, Math.max(0, limit));
}
