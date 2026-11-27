import { describe, expect, test } from '@jest/globals';

import type { BudgetEntryRow, BudgetRow } from '@/db/schema';

import { categorySlices, expenseCurrency, budgetsById, monthChange, planBudget, planSpending, summarizeExpenses } from './expenses';
import { monthWindow } from './money-math';

const base = { created_at: '2026-11-01T00:00:00.000Z', updated_at: '2026-11-01T00:00:00.000Z', updated_by: null, deleted_at: null };
const budget = (id: string, extra: Partial<BudgetRow> = {}): BudgetRow => ({ ...base, id, name: id, amount_cents: 100_00, currency: 'USD', period: 'monthly', start_date: null, end_date: null, category: null, plan_id: null, note: null, shared: 1, created_by: 'me', ...extra });
const spend = (id: string, cents: number, extra: Partial<BudgetEntryRow> = {}): BudgetEntryRow => ({ ...base, id, budget_id: null, amount_cents: cents, currency: 'PHP', shared: 1, created_by: 'me', note: null, spent_on: '2026-11-10', category: null, paid_by: 'me', memory_id: null, plan_id: null, ...extra });

describe('expenses', () => {
  test('a budgeted expense takes its budget currency; one on its own keeps its own', () => {
    const map = budgetsById([budget('b', { currency: 'EUR' })]);
    expect(expenseCurrency({ budget_id: 'b', currency: null }, map, 'USD')).toBe('EUR');
    expect(expenseCurrency({ budget_id: null, currency: 'PHP' }, map, 'USD')).toBe('PHP');
    expect(expenseCurrency({ budget_id: null, currency: null }, map, 'USD')).toBe('USD');
  });

  test('a month total with category and payer splits, other currencies apart, outside days ignored', () => {
    const entries = [
      spend('a', 500_00, { category: 'food' }),
      spend('b', 300_00, { category: 'dates', paid_by: 'partner' }),
      spend('c', 200_00, { category: 'food', paid_by: 'partner' }),
      spend('d', 40_00, { budget_id: 'usd', currency: null }),
      spend('old', 999_00, { spent_on: '2026-10-31' }),
      spend('gone', 999_00, { deleted_at: '2026-11-02T00:00:00.000Z' }),
    ];
    const summary = summarizeExpenses(entries, [budget('usd')], monthWindow('2026-11-15'), 'PHP');
    expect(summary.currency).toBe('PHP');
    expect(summary.totalCents).toBe(1000_00);
    expect(summary.count).toBe(4);
    expect(summary.byCategory).toEqual([{ category: 'food', cents: 700_00 }, { category: 'dates', cents: 300_00 }]);
    expect(summary.byMember).toEqual({ me: 500_00, partner: 500_00 });
    expect(summary.others).toEqual([{ currency: 'USD', cents: 40_00 }]);
  });

  test('with nothing in the preferred currency, the most used one leads', () => {
    const summary = summarizeExpenses([spend('a', 10_00, { currency: 'JPY' })], [], monthWindow('2026-11-15'), 'PHP');
    expect(summary.currency).toBe('JPY');
    expect(summary.totalCents).toBe(10_00);
    expect(summarizeExpenses([], [], monthWindow('2026-11-15'), 'PHP')).toMatchObject({ currency: 'PHP', totalCents: 0, count: 0 });
  });

  test('a plan counts its own expenses and those of its trip budget', () => {
    const trip = budget('trip', { period: 'trip', plan_id: 'p', currency: 'PHP' });
    const entries = [spend('a', 100_00, { plan_id: 'p' }), spend('b', 50_00, { budget_id: 'trip', currency: null }), spend('c', 70_00, { plan_id: 'other' })];
    const result = planSpending(entries, [trip], 'p', 'PHP');
    expect(result.totals).toEqual([{ currency: 'PHP', cents: 150_00 }]);
    expect(result.entries.map((entry) => entry.id).sort()).toEqual(['a', 'b']);
    expect(planBudget([trip], 'p')?.id).toBe('trip');
    expect(planBudget([trip], 'x')).toBeNull();
  });
});

describe('monthChange', () => {
  test('more, less or the same as last month, in the same currency only', () => {
    expect(monthChange({ currency: 'PHP', totalCents: 1500 }, { currency: 'PHP', totalCents: 1000 })).toEqual({ kind: 'more', cents: 500 });
    expect(monthChange({ currency: 'PHP', totalCents: 400 }, { currency: 'PHP', totalCents: 1000 })).toEqual({ kind: 'less', cents: 600 });
    expect(monthChange({ currency: 'PHP', totalCents: 1000 }, { currency: 'PHP', totalCents: 1000 })).toEqual({ kind: 'same', cents: 0 });
  });
  test('nothing to compare', () => {
    expect(monthChange({ currency: 'PHP', totalCents: 1000 }, { currency: 'PHP', totalCents: 0 })).toBeNull();
    expect(monthChange({ currency: 'PHP', totalCents: 1000 }, { currency: 'USD', totalCents: 900 })).toBeNull();
  });
});

describe('categorySlices', () => {
  test('the largest three and the rest together, as shares of the total', () => {
    const slices = categorySlices(
      [
        { category: 'dates', cents: 500 },
        { category: 'food', cents: 300 },
        { category: 'travel', cents: 100 },
        { category: 'gifts', cents: 60 },
        { category: 'none', cents: 40 },
      ],
      1000,
    );
    expect(slices.map((slice) => slice.category)).toEqual(['dates', 'food', 'travel', 'rest']);
    expect(slices[3]).toEqual({ category: 'rest', cents: 100, fraction: 0.1 });
  });
  test('four or fewer stay as they are; nothing spent, no slices', () => {
    expect(categorySlices([{ category: 'dates', cents: 10 }, { category: 'food', cents: 10 }], 20).map((slice) => slice.category)).toEqual(['dates', 'food']);
    expect(categorySlices([], 0)).toEqual([]);
  });
});
