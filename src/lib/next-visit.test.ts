import { describe, expect, test } from '@jest/globals';

import type { VisitPlanRow } from '@/db/schema';

import { daysToNextVisit, endOf, nextVisitFrom, pastVisits, upcomingVisits } from './next-visit';

const base = { created_at: '2026-11-01T00:00:00.000Z', updated_at: '2026-11-01T00:00:00.000Z', updated_by: null, deleted_at: null };
const plan = (id: string, starts_on: string, extra: Partial<VisitPlanRow> = {}): VisitPlanRow => ({
  ...base,
  id,
  starts_on,
  ends_on: null,
  traveler: 'creator',
  from_place: null,
  to_place: null,
  flight_notes: null,
  cost_cents: null,
  currency: null,
  cost_label: null,
  note: null,
  booked: 0,
  created_by: 'me',
  ...extra,
});
const TODAY = '2026-11-25';

describe('nextVisitFrom', () => {
  test('nothing set and no plans is no visit', () => {
    expect(nextVisitFrom([], null, TODAY)).toBeNull();
    expect(nextVisitFrom([], '', TODAY)).toBeNull();
  });

  test('the free date wins while it is today or ahead, even with an earlier plan', () => {
    expect(nextVisitFrom([plan('a', '2026-12-01')], '2026-12-20', TODAY)).toEqual({ day: '2026-12-20', from: 'free', planId: null });
    expect(nextVisitFrom([], TODAY, TODAY)).toEqual({ day: TODAY, from: 'free', planId: null });
  });

  test('an empty free date takes the earliest upcoming plan, booked before unbooked on the same day', () => {
    const plans = [plan('late', '2027-01-10'), plan('soon', '2026-12-05'), plan('soon-booked', '2026-12-05', { booked: 1 })];
    expect(nextVisitFrom(plans, null, TODAY)).toEqual({ day: '2026-12-05', from: 'planner', planId: 'soon-booked' });
  });

  test('a free date that has passed gives way to an upcoming plan, and is kept when there is none', () => {
    expect(nextVisitFrom([plan('a', '2026-12-05')], '2026-11-01', TODAY)).toEqual({ day: '2026-12-05', from: 'planner', planId: 'a' });
    expect(nextVisitFrom([plan('old', '2026-10-01', { ends_on: '2026-10-05' })], '2026-11-01', TODAY)).toEqual({ day: '2026-11-01', from: 'free', planId: null });
  });

  test('a visit under way counts as today, and one that ended yesterday does not count', () => {
    expect(nextVisitFrom([plan('now', '2026-11-23', { ends_on: '2026-11-27' })], null, TODAY)).toEqual({ day: TODAY, from: 'planner', planId: 'now' });
    expect(nextVisitFrom([plan('done', '2026-11-20', { ends_on: '2026-11-24' })], null, TODAY)).toBeNull();
  });

  test('a one-day visit today is still upcoming; a plan with a bad day is ignored', () => {
    expect(nextVisitFrom([plan('x', TODAY)], null, TODAY)?.day).toBe(TODAY);
    expect(nextVisitFrom([plan('bad', 'soon')], null, TODAY)).toBeNull();
  });
});

describe('daysToNextVisit', () => {
  test('counts the days, zero on the day, null with nothing ahead', () => {
    expect(daysToNextVisit([], '2026-12-20', TODAY)).toBe(25);
    expect(daysToNextVisit([plan('a', TODAY)], null, TODAY)).toBe(0);
    expect(daysToNextVisit([], null, TODAY)).toBeNull();
    // A passed free date has nothing to count down to.
    expect(daysToNextVisit([], '2026-11-01', TODAY)).toBeNull();
  });
});

describe('lists', () => {
  test('upcoming is soonest first and past is most recent first', () => {
    const plans = [plan('c', '2027-02-01'), plan('a', '2026-12-01'), plan('p1', '2026-09-01', { ends_on: '2026-09-05' }), plan('p2', '2026-10-01')];
    expect(upcomingVisits(plans, TODAY).map((p) => p.id)).toEqual(['a', 'c']);
    expect(pastVisits(plans, TODAY).map((p) => p.id)).toEqual(['p2', 'p1']);
  });

  test('a plan with an end before its start ends on its start', () => {
    expect(endOf({ starts_on: '2026-12-10', ends_on: '2026-12-01' })).toBe('2026-12-10');
  });
});
