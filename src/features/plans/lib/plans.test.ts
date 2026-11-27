import { describe, expect, test } from '@jest/globals';

import type { PlanRow } from '@/db/schema';

import { defaultPlanTime, draftsDiffer, groupPlans, monthBudget, normalizeLink, openCounts, planRowFromDraft, toWrapUp, upNext, targetDayTime, validatePlanDraft, type PlanDraft } from './plans';

/** A local time as ISO, the way DateTimeField stores it. */
const at = (y: number, m: number, d: number, h = 19, min = 0) => new Date(y, m - 1, d, h, min).toISOString();

let counter = 0;
function plan(extra: Partial<PlanRow>): PlanRow {
  counter += 1;
  return {
    id: `p${counter}`,
    created_by: null,
    shared: 1,
    kind: 'date_idea',
    title: `Plan ${counter}`,
    notes: null,
    budget_cents: null,
    currency: null,
    status: 'idea',
    planned_for: null,
    place_name: null,
    link: null,
    memory_id: null,
    created_at: `2026-11-0${(counter % 9) + 1}T10:00:00.000Z`,
    updated_at: '2026-11-10T10:00:00.000Z',
    updated_by: null,
    deleted_at: null,
    ...extra,
  };
}

const NOW = new Date(2026, 10, 22, 12, 0); // 22 Nov 2026, noon local

describe('upNext', () => {
  test('lists planned dates from today on, soonest first', () => {
    const later = plan({ status: 'planned', planned_for: at(2026, 12, 5) });
    const soon = plan({ status: 'planned', planned_for: at(2026, 11, 23) });
    const earlierToday = plan({ status: 'planned', planned_for: at(2026, 11, 22, 9) });
    const past = plan({ status: 'planned', planned_for: at(2026, 11, 20) });
    const idea = plan({ status: 'idea', planned_for: at(2026, 11, 24) });
    const done = plan({ status: 'done', planned_for: at(2026, 11, 25) });
    const goal = plan({ kind: 'goal', status: 'planned', planned_for: at(2026, 11, 26) });
    expect(upNext([later, soon, earlierToday, past, idea, done, goal], NOW).map((p) => p.id)).toEqual([earlierToday.id, soon.id, later.id]);
  });

  test('stops at the limit', () => {
    const plans = [1, 2, 3, 4, 5].map((day) => plan({ status: 'planned', planned_for: at(2026, 12, day) }));
    expect(upNext(plans, NOW, 2)).toHaveLength(2);
  });

  test('past planned dates are left to wrap up, latest first', () => {
    const a = plan({ status: 'planned', planned_for: at(2026, 11, 10) });
    const b = plan({ status: 'planned', planned_for: at(2026, 11, 20) });
    const today = plan({ status: 'planned', planned_for: at(2026, 11, 22, 8) });
    expect(toWrapUp([a, b, today], NOW).map((p) => p.id)).toEqual([b.id, a.id]);
  });
});

describe('groupPlans', () => {
  test('puts each plan in its collection: planned (soonest), ideas (newest), done, skipped', () => {
    const skipped = plan({ status: 'skipped' });
    const done = plan({ status: 'done', planned_for: at(2026, 10, 1) });
    const oldIdea = plan({ status: 'idea', created_at: '2026-10-01T00:00:00.000Z' });
    const newIdea = plan({ status: 'idea', created_at: '2026-11-01T00:00:00.000Z' });
    const later = plan({ status: 'planned', planned_for: at(2026, 12, 20) });
    const sooner = plan({ status: 'planned', planned_for: at(2026, 12, 1) });
    const trip = plan({ kind: 'travel' });
    const groups = groupPlans([skipped, done, oldIdea, newIdea, later, sooner, trip]);
    expect(groups.date_idea.map((p) => p.id)).toEqual([sooner.id, later.id, newIdea.id, oldIdea.id, done.id, skipped.id]);
    expect(groups.travel).toEqual([trip]);
    expect(groups.wishlist).toEqual([]);
  });

  test('counts only open plans (ideas and planned)', () => {
    const counts = openCounts([plan({}), plan({ status: 'planned' }), plan({ status: 'done' }), plan({ kind: 'bucket' }), plan({ kind: 'bucket', status: 'skipped' })]);
    expect(counts).toEqual({ date_idea: 2, wishlist: 0, bucket: 1, travel: 0, goal: 0 });
  });
});

describe('monthBudget', () => {
  test('sums planned and done budgets dated in the month, by kind, other currencies apart', () => {
    const plans = [
      plan({ status: 'planned', planned_for: at(2026, 11, 28), budget_cents: 150000, currency: 'PHP' }),
      plan({ status: 'done', planned_for: at(2026, 11, 2), budget_cents: 50000, currency: 'PHP' }),
      plan({ kind: 'travel', status: 'planned', planned_for: at(2026, 11, 30), budget_cents: 900000, currency: 'PHP' }),
      plan({ status: 'planned', planned_for: at(2026, 11, 29), budget_cents: 2000, currency: 'USD' }),
      plan({ status: 'idea', planned_for: at(2026, 11, 29), budget_cents: 99900, currency: 'PHP' }),
      plan({ status: 'planned', planned_for: at(2026, 12, 1), budget_cents: 99900, currency: 'PHP' }),
      plan({ status: 'planned', planned_for: at(2026, 11, 25), budget_cents: 10000, currency: null }),
    ];
    const budget = monthBudget(plans, '2026-11', 'PHP');
    expect(budget.totalCents).toBe(150000 + 50000 + 900000 + 10000);
    expect(budget.byKind).toEqual([
      { kind: 'travel', cents: 900000 },
      { kind: 'date_idea', cents: 210000 },
    ]);
    expect(budget.otherCurrencies).toEqual([{ currency: 'USD', cents: 2000 }]);
    expect(budget.count).toBe(5);
  });
});

describe('the plan form', () => {
  const draft = (extra: Partial<PlanDraft>): PlanDraft => ({ kind: 'date_idea', title: 'Dinner', notes: '', place: '', link: '', budget: '', currency: 'PHP', when: null, shared: true, ...extra });

  test('needs a title, a real link and a real amount', () => {
    expect(validatePlanDraft(draft({ title: '  ' }))).toEqual({ title: 'required' });
    expect(validatePlanDraft(draft({ link: 'not a link' }))).toEqual({ link: 'invalid' });
    expect(validatePlanDraft(draft({ budget: 'abc' }))).toEqual({ budget: 'invalid' });
    expect(validatePlanDraft(draft({ link: 'example.com/x', budget: '1,500' }))).toEqual({});
  });

  test('a date makes a date idea planned, clearing it makes it an idea again', () => {
    const when = at(2026, 12, 5);
    expect(planRowFromDraft(draft({ when }), 'x', null)).toMatchObject({ status: 'planned', planned_for: when });
    expect(planRowFromDraft(draft({ when: null }), 'x', { status: 'planned' })).toMatchObject({ status: 'idea', planned_for: null });
    expect(planRowFromDraft(draft({ when }), 'x', { status: 'done' })).toMatchObject({ status: 'done' });
  });

  test('a goal keeps its status with a target date', () => {
    expect(planRowFromDraft(draft({ kind: 'goal', when: at(2027, 6, 1) }), 'x', null)).toMatchObject({ status: 'idea' });
  });

  test('stores money in cents with its currency, and trims text', () => {
    expect(planRowFromDraft(draft({ title: ' Dinner ', budget: '1,250.50', notes: ' ', link: 'example.com' }), 'x')).toMatchObject({
      title: 'Dinner',
      budget_cents: 125050,
      currency: 'PHP',
      notes: null,
      link: 'https://example.com',
    });
    expect(planRowFromDraft(draft({}), 'x')).toMatchObject({ budget_cents: null, currency: null, shared: 1 });
    expect(planRowFromDraft(draft({ shared: false }), 'x')).toMatchObject({ shared: 0 });
  });

  test('notices edits', () => {
    expect(draftsDiffer(draft({}), draft({}))).toBe(false);
    expect(draftsDiffer(draft({}), draft({ notes: 'x' }))).toBe(true);
  });
});

describe('normalizeLink', () => {
  test('adds https and refuses what is not a web address', () => {
    expect(normalizeLink('example.com')).toBe('https://example.com');
    expect(normalizeLink('http://shop.example.com/item?id=1')).toBe('http://shop.example.com/item?id=1');
    expect(normalizeLink('javascript://alert(1)')).toBeNull();
    expect(normalizeLink('hello')).toBeNull();
    expect(normalizeLink('')).toBeNull();
  });
});

describe('default times', () => {
  test('a new date defaults to the coming Saturday at 7 PM, or the picked day at 7 PM', () => {
    // 22 Nov 2026 is a Sunday.
    expect(new Date(defaultPlanTime(NOW))).toEqual(new Date(2026, 10, 28, 19, 0));
    expect(new Date(defaultPlanTime(new Date(2026, 10, 28, 9, 0)))).toEqual(new Date(2026, 11, 5, 19, 0));
    expect(new Date(defaultPlanTime(NOW, '2026-12-24'))).toEqual(new Date(2026, 11, 24, 19, 0));
  });

  test('a goal’s target day is kept at local noon', () => {
    expect(new Date(targetDayTime('2027-06-01') ?? '')).toEqual(new Date(2027, 5, 1, 12, 0));
    expect(targetDayTime('June')).toBeNull();
  });
});
