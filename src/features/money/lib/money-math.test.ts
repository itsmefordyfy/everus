import { describe, expect, test } from '@jest/globals';

import type { BudgetEntryRow, BudgetRow, SavingsAccountRow, SavingsEntryRow } from '@/db/schema';

import { alertLevel, budgetLevel, budgetStatus, budgetWindow, monthWindow, neededPerMonthCents, orderBudgets, perDayCents, savingsStatus, shiftMonth, sharePercent, tripState } from './money-math';

const base = { created_at: '2026-11-01T00:00:00.000Z', updated_at: '2026-11-01T00:00:00.000Z', updated_by: null, deleted_at: null };

const budget = (extra: Partial<BudgetRow> = {}): BudgetRow => ({ ...base, id: 'b', name: 'Dates', amount_cents: 100_00, currency: 'USD', period: 'monthly', start_date: null, end_date: null, category: null, plan_id: null, note: null, shared: 1, created_by: 'me', ...extra });
const expense = (id: string, spentOn: string, cents: number, paidBy: string | null = 'me', extra: Partial<BudgetEntryRow> = {}): BudgetEntryRow => ({ ...base, id, budget_id: 'b', amount_cents: cents, currency: null, shared: 1, created_by: 'me', note: null, spent_on: spentOn, category: null, paid_by: paidBy, memory_id: null, plan_id: null, ...extra });
const account = (extra: Partial<SavingsAccountRow> = {}): SavingsAccountRow => ({ ...base, id: 'a', name: 'Trip fund', target_cents: 1000_00, currency: 'USD', target_date: null, note: null, shared: 1, created_by: 'me', ...extra });
const saving = (id: string, kind: 'deposit' | 'withdrawal', cents: number, madeBy: string | null = 'me', madeOn = '2026-11-02'): SavingsEntryRow => ({ ...base, id, account_id: 'a', kind, amount_cents: cents, made_on: madeOn, made_by: madeBy, note: null });

describe('windows', () => {
  test('a calendar month, with its real last day', () => {
    expect(monthWindow('2026-11-23')).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(monthWindow('2028-02-10')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
    expect(monthWindow('2026-12-31')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  });
  test('shifting months crosses the year', () => {
    expect(shiftMonth('2026-12-15', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-01-31', -1)).toBe('2025-12-01');
  });
  test('a trip is its own days; an end before the start is the start day', () => {
    expect(budgetWindow(budget({ period: 'trip', start_date: '2026-12-20', end_date: '2026-12-27' }), '2026-11-23')).toEqual({ start: '2026-12-20', end: '2026-12-27' });
    expect(budgetWindow(budget({ period: 'trip', start_date: '2026-12-20', end_date: '2026-12-01' }), '2026-11-23')).toEqual({ start: '2026-12-20', end: '2026-12-20' });
  });
  test('trip states by day', () => {
    const window = { start: '2026-12-20', end: '2026-12-27' };
    expect(tripState(window, '2026-12-19')).toBe('upcoming');
    expect(tripState(window, '2026-12-20')).toBe('active');
    expect(tripState(window, '2026-12-27')).toBe('active');
    expect(tripState(window, '2026-12-28')).toBe('ended');
  });
});

describe('budgetStatus', () => {
  test('only this month counts, boundaries included', () => {
    const entries = [expense('1', '2026-10-31', 50_00), expense('2', '2026-11-01', 10_00), expense('3', '2026-11-30', 20_00), expense('4', '2026-12-01', 99_00)];
    const status = budgetStatus(budget(), entries, '2026-11-23');
    expect(status.spentCents).toBe(30_00);
    expect(status.remainingCents).toBe(70_00);
    expect(status.window).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(status.daysLeft).toBe(8);
  });
  test('another month can be looked at', () => {
    const status = budgetStatus(budget(), [expense('1', '2026-10-31', 50_00)], '2026-11-23', '2026-10-15');
    expect(status.spentCents).toBe(50_00);
    expect(status.daysLeft).toBe(0);
  });
  test('over budget goes negative and over 1', () => {
    const status = budgetStatus(budget(), [expense('1', '2026-11-05', 125_00)], '2026-11-23');
    expect(status.remainingCents).toBe(-25_00);
    expect(status.fraction).toBe(1.25);
    expect(status.level).toBe('over');
  });
  test('each partner’s share, and an entry with no payer', () => {
    const status = budgetStatus(budget(), [expense('1', '2026-11-05', 30_00, 'me'), expense('2', '2026-11-06', 10_00, 'her'), expense('3', '2026-11-07', 5_00, null)], '2026-11-23');
    expect(status.byMember).toEqual({ me: 30_00, her: 10_00, '': 5_00 });
    expect(sharePercent(30_00, status.spentCents)).toBe(67);
    expect(sharePercent(0, 0)).toBe(0);
  });
  test('entries of another budget are ignored; newest first', () => {
    const entries = [expense('old', '2026-11-02', 1_00), expense('new', '2026-11-09', 2_00), expense('x', '2026-11-09', 9_00, 'me', { budget_id: 'other' })];
    expect(budgetStatus(budget(), entries, '2026-11-23').entries.map((entry) => entry.id)).toEqual(['new', 'old']);
  });
  test('a trip budget counts only its days', () => {
    const trip = budget({ period: 'trip', start_date: '2026-12-20', end_date: '2026-12-27', amount_cents: 500_00 });
    const status = budgetStatus(trip, [expense('1', '2026-12-19', 10_00), expense('2', '2026-12-21', 40_00)], '2026-12-22');
    expect(status.spentCents).toBe(40_00);
    expect(status.daysLeft).toBe(6);
  });
  test('per day left, never negative or on an ended window', () => {
    const status = budgetStatus(budget(), [expense('1', '2026-11-05', 20_00)], '2026-11-23');
    expect(perDayCents(status)).toBe(Math.floor(80_00 / 8));
    expect(perDayCents(budgetStatus(budget(), [expense('1', '2026-11-05', 120_00)], '2026-11-23'))).toBeNull();
    expect(perDayCents(budgetStatus(budget(), [], '2026-11-23', '2026-10-01'))).toBeNull();
  });
});

describe('levels and alerts', () => {
  test('80 and 100 percent', () => {
    expect(budgetLevel(0.79)).toBe('ok');
    expect(budgetLevel(0.8)).toBe('near');
    expect(budgetLevel(1)).toBe('over');
    expect(alertLevel({ fraction: 0.5, amountCents: 100 })).toBe(0);
    expect(alertLevel({ fraction: 0.8, amountCents: 100 })).toBe(80);
    expect(alertLevel({ fraction: 1.4, amountCents: 100 })).toBe(100);
    expect(alertLevel({ fraction: 1, amountCents: 0 })).toBe(0);
  });
});

describe('savingsStatus', () => {
  test('balance is deposits minus withdrawals, by person too', () => {
    const status = savingsStatus(account(), [saving('1', 'deposit', 300_00, 'me'), saving('2', 'deposit', 200_00, 'her'), saving('3', 'withdrawal', 50_00, 'me')]);
    expect(status.balanceCents).toBe(450_00);
    expect(status.depositedCents).toBe(500_00);
    expect(status.withdrawnCents).toBe(50_00);
    expect(status.byMember).toEqual({ me: 250_00, her: 200_00 });
    expect(status.fraction).toBeCloseTo(0.45);
    expect(status.reached).toBe(false);
  });
  test('progress is capped at 1 and reached at the target; no target means no progress', () => {
    expect(savingsStatus(account(), [saving('1', 'deposit', 1500_00)]).fraction).toBe(1);
    expect(savingsStatus(account(), [saving('1', 'deposit', 1000_00)]).reached).toBe(true);
    const open = savingsStatus(account({ target_cents: null }), [saving('1', 'deposit', 10_00)]);
    expect(open.fraction).toBeNull();
    expect(open.reached).toBe(false);
  });
  test('a negative balance never shows negative progress', () => {
    expect(savingsStatus(account(), [saving('1', 'withdrawal', 10_00)]).fraction).toBe(0);
  });
  test('needed per month to reach the target date', () => {
    const goal = account({ target_date: '2027-05-23' });
    const status = savingsStatus(goal, [saving('1', 'deposit', 400_00)]);
    // 600 left over about 6 months (181 days → 7 thirty-day months, rounded up)
    expect(neededPerMonthCents(goal, status, '2026-11-23')).toBe(Math.ceil(600_00 / 7));
    expect(neededPerMonthCents(account({ target_date: '2026-11-01' }), status, '2026-11-23')).toBeNull();
    expect(neededPerMonthCents(account(), status, '2026-11-23')).toBeNull();
  });
});

describe('orderBudgets', () => {
  test('monthly first, then active, upcoming and ended trips', () => {
    const list = [
      budget({ id: 'ended', name: 'Ended', period: 'trip', start_date: '2026-10-01', end_date: '2026-10-05' }),
      budget({ id: 'later', name: 'Later', period: 'trip', start_date: '2027-01-01', end_date: '2027-01-05' }),
      budget({ id: 'now', name: 'Now', period: 'trip', start_date: '2026-11-20', end_date: '2026-11-25' }),
      budget({ id: 'month', name: 'Month' }),
    ];
    expect(orderBudgets(list, '2026-11-23').map((item) => item.id)).toEqual(['month', 'now', 'later', 'ended']);
  });
});
