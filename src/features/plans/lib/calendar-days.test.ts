import { describe, expect, test } from '@jest/globals';

import type { MilestoneRow, PlanRow } from '@/db/schema';

import { dotsFor, itemsForMonth, yearlyIn, type CalendarSources } from './calendar-days';

const base = { created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z', updated_by: null, deleted_at: null };

const plan = (id: string, planned_for: string | null, extra: Partial<PlanRow> = {}): PlanRow => ({
  ...base,
  id,
  created_by: null,
  shared: 1,
  kind: 'date_idea',
  title: `Plan ${id}`,
  notes: null,
  budget_cents: null,
  currency: null,
  status: 'planned',
  planned_for,
  place_name: null,
  link: null,
  memory_id: null,
  ...extra,
});

const milestone = (id: string, date: string, repeats: boolean): MilestoneRow => ({
  ...base,
  shared: 1,
  created_by: null,
  id,
  title: `Milestone ${id}`,
  date,
  kind: 'custom',
  repeats_yearly: repeats ? 1 : 0,
  remind_days_before: null,
  icon: null,
  note: null,
  memory_id: null,
  photo: null,
  photo_remote_path: null, lat: null, lng: null,
});

const local = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h, 0).toISOString();

describe('itemsForMonth', () => {
  const sources: CalendarSources = {
    plans: [plan('late', local(2026, 2, 14, 20)), plan('early', local(2026, 2, 14, 9)), plan('skip', local(2026, 2, 3, 9), { status: 'skipped' }), plan('march', local(2026, 3, 1, 9)), plan('undated', null)],
    milestones: [milestone('yearly', '2020-02-14', true), milestone('once', '2026-02-20', false), milestone('once-other-year', '2025-02-20', false), milestone('future-yearly', '2027-02-01', true)],
    startDate: '2021-02-14',
    people: [
      { id: 'me', display_name: 'Sam', birthday: '1994-02-03' },
      { id: 'them', display_name: 'Alex', birthday: null },
    ],
  };

  test('gathers plans, milestones, the anniversary and birthdays by day', () => {
    const days = itemsForMonth(sources, 2026, 2);
    expect([...days.keys()].sort()).toEqual(['2026-02-03', '2026-02-14', '2026-02-20']);
    expect(days.get('2026-02-14')?.map((item) => item.key)).toEqual(['anniversary', 'milestone:yearly', 'plan:early', 'plan:late']);
    expect(days.get('2026-02-14')?.[0]).toEqual({ type: 'anniversary', key: 'anniversary', years: 5 });
    expect(days.get('2026-02-14')?.[1]).toMatchObject({ type: 'milestone', years: 6 });
    expect(days.get('2026-02-03')).toEqual([{ type: 'birthday', key: 'birthday:me', personId: 'me', name: 'Sam', age: 32 }]);
    expect(days.get('2026-02-20')?.map((item) => item.key)).toEqual(['milestone:once']);
  });

  test('skipped and undated plans stay off the calendar', () => {
    const all = [...itemsForMonth(sources, 2026, 2).values()].flat().map((item) => item.key);
    expect(all).not.toContain('plan:skip');
    expect(all).not.toContain('plan:undated');
  });

  test('no anniversary in the start year itself', () => {
    const days = itemsForMonth({ ...sources, startDate: '2026-02-10' }, 2026, 2);
    expect([...days.values()].flat().some((item) => item.type === 'anniversary')).toBe(false);
  });

  test('a leap-day start date has its anniversary on Feb 28 in a common year', () => {
    const days = itemsForMonth({ plans: [], milestones: [], people: [], startDate: '2024-02-29' }, 2026, 2);
    expect(days.get('2026-02-28')).toEqual([{ type: 'anniversary', key: 'anniversary', years: 2 }]);
  });

  test('dots name each kind of item once, in order', () => {
    const days = itemsForMonth(sources, 2026, 2);
    expect(dotsFor(days.get('2026-02-14'))).toEqual(['anniversary', 'milestone', 'plan']);
    expect(dotsFor(undefined)).toEqual([]);
  });
});

describe('yearlyIn', () => {
  test('is null before the first year and for a date that isn’t one', () => {
    expect(yearlyIn('2027-03-01', 2026)).toBeNull();
    expect(yearlyIn('soon', 2026)).toBeNull();
    expect(yearlyIn('2020-03-01', 2026)).toEqual({ date: '2026-03-01', years: 6 });
  });
});
