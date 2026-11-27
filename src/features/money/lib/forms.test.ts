import { describe, expect, test } from '@jest/globals';

import type { BudgetRow, SavingsAccountRow } from '@/db/schema';

import {
  budgetRowFromDraft,
  draftFromBudget,
  draftFromExpense,
  draftFromSavings,
  draftFromSavingsEntry,
  expenseRowFromDraft,
  hasErrors,
  savingsEntryRowFromDraft,
  savingsRowFromDraft,
  validateBudget,
  validateExpense,
  validateSavings,
  validateSavingsEntry,
} from './forms';

const base = { created_at: '2026-11-01T00:00:00.000Z', updated_at: '2026-11-01T00:00:00.000Z', updated_by: null, deleted_at: null };

describe('budget form', () => {
  test('a new monthly budget needs a name and an amount', () => {
    const draft = draftFromBudget(null, 'PHP');
    expect(validateBudget(draft)).toEqual({ name: true, amount: true });
    expect(hasErrors(validateBudget({ ...draft, name: ' Dates ', amount: '5,000' }))).toBe(false);
  });
  test('the row keeps whole cents and drops trip fields for a monthly budget', () => {
    const row = budgetRowFromDraft({ ...draftFromBudget(null, 'php'), name: '  Date   nights ', amount: '1,250.5', startDate: '2026-12-01', planId: 'p1', category: 'dates' }, 'b1');
    expect(row).toMatchObject({ id: 'b1', name: 'Date nights', amount_cents: 125050, currency: 'PHP', period: 'monthly', start_date: null, end_date: null, plan_id: null, category: 'dates', shared: 1 });
  });
  test('a trip needs both days, in order', () => {
    const trip = { ...draftFromBudget(null, 'USD', { period: 'trip', today: '2026-12-20' }), name: 'Cebu', amount: '900' };
    expect(validateBudget(trip)).toEqual({ dates: true });
    expect(validateBudget({ ...trip, endDate: '2026-12-19' })).toEqual({ dates: true });
    expect(validateBudget({ ...trip, endDate: '2026-12-27' })).toEqual({});
    expect(budgetRowFromDraft({ ...trip, endDate: '2026-12-27', planId: 'p1' }, 'b')).toMatchObject({ period: 'trip', start_date: '2026-12-20', end_date: '2026-12-27', plan_id: 'p1' });
  });
  test('zero, a bad currency and a huge amount are refused; Only me is saved as 0', () => {
    const ok = { ...draftFromBudget(null, 'USD'), name: 'x', amount: '10' };
    expect(validateBudget({ ...ok, amount: '0' })).toEqual({ amount: true });
    expect(validateBudget({ ...ok, currency: 'PH' })).toEqual({ currency: true });
    expect(validateBudget({ ...ok, amount: '99999999999999' })).toEqual({ amount: true });
    expect(budgetRowFromDraft({ ...ok, shared: false }, 'b').shared).toBe(0);
  });
  test('editing reads the row back into the form', () => {
    const row: BudgetRow = { ...base, id: 'b', name: 'Trip', amount_cents: 90000, currency: 'USD', period: 'trip', start_date: '2026-12-20', end_date: '2026-12-27', category: 'travel', plan_id: 'p', note: 'n', shared: 0, created_by: 'me' };
    expect(draftFromBudget(row, 'EUR')).toMatchObject({ name: 'Trip', amount: '900', currency: 'USD', period: 'trip', category: 'travel', planId: 'p', shared: false });
  });
});

describe('expense form', () => {
  test('defaults to today and me; needs a positive amount', () => {
    const draft = draftFromExpense(null, '2026-11-23', 'me');
    expect(draft).toMatchObject({ spentOn: '2026-11-23', paidBy: 'me' });
    expect(validateExpense(draft)).toEqual({ amount: true });
    expect(validateExpense({ ...draft, amount: '12.99' })).toEqual({});
  });
  test('the row links to the budget’s plan, and an edit keeps the links it had', () => {
    const draft = { ...draftFromExpense(null, '2026-11-23', 'me'), amount: '12.99', note: ' tacos ' };
    expect(expenseRowFromDraft(draft, 'e', { id: 'b', plan_id: 'plan' }, null)).toMatchObject({ budget_id: 'b', amount_cents: 1299, note: 'tacos', plan_id: 'plan', memory_id: null, currency: null, shared: 1 });
  });
  test('an expense with no budget keeps its own currency, plan and Only me choice', () => {
    const draft = { ...draftFromExpense(null, '2026-11-23', 'me', { planId: 'date', currency: 'PHP', shared: false }), amount: '850' };
    expect(validateExpense(draft)).toEqual({});
    expect(expenseRowFromDraft(draft, 'e', null, null)).toMatchObject({ budget_id: null, currency: 'PHP', plan_id: 'date', shared: 0, amount_cents: 85000 });
    // In a budget, the budget decides who sees it, whatever the draft said.
    expect(expenseRowFromDraft({ ...draft, budgetId: 'b' }, 'e', { id: 'b', plan_id: null }, null)).toMatchObject({ budget_id: 'b', currency: null, shared: 1, plan_id: 'date' });
    expect(validateExpense({ ...draft, currency: 'peso' })).toEqual({ currency: true });
  });
});

describe('savings forms', () => {
  test('a goal needs a name; a target is optional but must be positive', () => {
    const draft = draftFromSavings(null, 'USD');
    expect(validateSavings(draft)).toEqual({ name: true });
    expect(validateSavings({ ...draft, name: 'Ring', target: '0' })).toEqual({ target: true });
    expect(validateSavings({ ...draft, name: 'Rainy day' })).toEqual({});
    expect(savingsRowFromDraft({ ...draft, name: 'Rainy day' }, 'a')).toMatchObject({ target_cents: null, target_date: null });
    expect(savingsRowFromDraft({ ...draft, name: 'Ring', target: '5000', targetDate: '2027-06-01' }, 'a')).toMatchObject({ target_cents: 500000, target_date: '2027-06-01' });
  });
  test('reading an account back', () => {
    const account: SavingsAccountRow = { ...base, id: 'a', name: 'Ring', target_cents: 500000, currency: 'USD', target_date: null, note: null, shared: 1, created_by: 'me' };
    expect(draftFromSavings(account, 'EUR')).toMatchObject({ target: '5000', currency: 'USD', shared: true });
  });
  test('a withdrawal cannot take more than the balance', () => {
    const draft = { ...draftFromSavingsEntry(null, 'withdrawal', '2026-11-23', 'me'), amount: '60' };
    expect(validateSavingsEntry(draft, 50_00)).toEqual({ balance: true });
    expect(validateSavingsEntry(draft, 60_00)).toEqual({});
    expect(validateSavingsEntry({ ...draft, kind: 'deposit' }, 0)).toEqual({});
    expect(validateSavingsEntry({ ...draft, amount: '' }, 100)).toEqual({ amount: true });
  });
  test('the entry row', () => {
    const draft = { ...draftFromSavingsEntry(null, 'deposit', '2026-11-23', 'me'), amount: '25.5', note: 'payday' };
    expect(savingsEntryRowFromDraft(draft, 'e', 'a')).toEqual({ id: 'e', account_id: 'a', kind: 'deposit', amount_cents: 2550, made_on: '2026-11-23', made_by: 'me', note: 'payday' });
  });
});
