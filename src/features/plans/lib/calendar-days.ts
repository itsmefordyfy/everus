import type { MilestoneKind, MilestoneRow, PersonRow, PlanKind, PlanRow, PlanStatus } from '@/db/schema';
import { addMonths } from '@/lib/dates';

import { plannedDay } from './plans';

/**
 * What the plans calendar shows on each day of a month: plans with a date, milestones (yearly ones every year from
 * their own), the couple's anniversary (from the start date, the first a year after it) and birthdays. Pure: the
 * screen reads the rows and hands them in.
 */

export type DayItem =
  | { type: 'anniversary'; key: string; years: number }
  | { type: 'birthday'; key: string; personId: string; name: string; age: number | null }
  | { type: 'milestone'; key: string; id: string; title: string; milestoneKind: MilestoneKind; years: number | null }
  | { type: 'plan'; key: string; id: string; title: string; at: string; planKind: PlanKind; status: PlanStatus };

export type DayItemType = DayItem['type'];

export type CalendarSources = {
  plans: readonly PlanRow[];
  milestones: readonly MilestoneRow[];
  /** The couple's start date (`couple_profile.start_date`), or null. */
  startDate: string | null;
  people: readonly Pick<PersonRow, 'id' | 'display_name' | 'birthday'>[];
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const pad = (value: number) => String(value).padStart(2, '0');

/** The `YYYY-MM` key of a month (`month` 1–12). */
export function monthKey(year: number, month: number): string {
  return `${year}-${pad(month)}`;
}

/**
 * Where a yearly date falls in `year`, kept on the month's last day when it can't (Feb 29 → Feb 28), with how many
 * years since; null before its first year or for a date that isn't one.
 */
export function yearlyIn(date: string | null | undefined, year: number): { date: string; years: number } | null {
  if (!date || !DAY.test(date)) return null;
  const years = year - Number(date.slice(0, 4));
  if (years < 0) return null;
  return { date: addMonths(date, years * 12), years };
}

const ORDER: Record<DayItemType, number> = { anniversary: 0, birthday: 1, milestone: 2, plan: 3 };

function compareItems(a: DayItem, b: DayItem): number {
  const byType = ORDER[a.type] - ORDER[b.type];
  if (byType !== 0) return byType;
  if (a.type === 'plan' && b.type === 'plan') return a.at.localeCompare(b.at);
  return a.key.localeCompare(b.key);
}

/** Every item of the month (`month` 1–12), by local day (`YYYY-MM-DD`), each day's items in a fixed order. */
export function itemsForMonth(sources: CalendarSources, year: number, month: number): Map<string, DayItem[]> {
  const prefix = `${monthKey(year, month)}-`;
  const days = new Map<string, DayItem[]>();
  const add = (day: string, item: DayItem) => {
    if (!day.startsWith(prefix)) return;
    const list = days.get(day) ?? [];
    list.push(item);
    days.set(day, list);
  };

  const anniversary = yearlyIn(sources.startDate, year);
  if (anniversary && anniversary.years >= 1) add(anniversary.date, { type: 'anniversary', key: 'anniversary', years: anniversary.years });

  for (const person of sources.people) {
    const birthday = yearlyIn(person.birthday, year);
    if (birthday) add(birthday.date, { type: 'birthday', key: `birthday:${person.id}`, personId: person.id, name: person.display_name, age: birthday.years > 0 ? birthday.years : null });
  }

  for (const milestone of sources.milestones) {
    if (milestone.repeats_yearly) {
      const next = yearlyIn(milestone.date, year);
      if (next) add(next.date, { type: 'milestone', key: `milestone:${milestone.id}`, id: milestone.id, title: milestone.title, milestoneKind: milestone.kind, years: next.years > 0 ? next.years : null });
    } else if (DAY.test(milestone.date)) {
      add(milestone.date, { type: 'milestone', key: `milestone:${milestone.id}`, id: milestone.id, title: milestone.title, milestoneKind: milestone.kind, years: null });
    }
  }

  for (const plan of sources.plans) {
    if (plan.status === 'skipped' || !plan.planned_for) continue;
    const day = plannedDay(plan);
    if (day) add(day, { type: 'plan', key: `plan:${plan.id}`, id: plan.id, title: plan.title, at: plan.planned_for, planKind: plan.kind, status: plan.status });
  }

  for (const list of days.values()) list.sort(compareItems);
  return days;
}

/** The kinds of item on a day, once each, in the calendar's order: the day's dots. */
export function dotsFor(items: readonly DayItem[] | undefined): DayItemType[] {
  if (!items) return [];
  return [...new Set(items.map((item) => item.type))].sort((a, b) => ORDER[a] - ORDER[b]);
}
