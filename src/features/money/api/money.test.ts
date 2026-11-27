import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';

import { removeRow, writeRow } from '@/db/write';
import { hiddenOwnersOf, loadHidden, notPrivateSql } from '@/features/couple/sync/privacy';

import { deleteBudget, deleteExpense, deleteSavings, entriesOfAccount, entriesOfBudget, getBudget, readMoney, saveBudget, saveExpense, saveSavings, saveSavingsEntry } from './money';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

const budget = { id: 'b1', name: 'Dates', amount_cents: 100_00, currency: 'USD', period: 'monthly', shared: 1 };
const expense = (id: string, extra: Record<string, unknown> = {}) => ({ id, budget_id: 'b1', amount_cents: 10_00, spent_on: '2026-11-05', paid_by: 'me', ...extra });

describe('money data', () => {
  test('saving the same id again changes the one row, and a new budget remembers who made it', async () => {
    await saveBudget(budget);
    await saveBudget({ id: 'b1', amount_cents: 150_00 });
    const { budgets } = await readMoney(db);
    expect(budgets).toHaveLength(1);
    expect(budgets[0]).toMatchObject({ name: 'Dates', amount_cents: 150_00, shared: 1 });
    expect(budgets[0].created_by).toBeTruthy();
  });

  test('removing a budget removes its expenses, and only its own', async () => {
    await saveBudget(budget);
    await saveBudget({ ...budget, id: 'b2', name: 'Trip' });
    await saveExpense(expense('e1'));
    await saveExpense(expense('e2', { budget_id: 'b2' }));
    await deleteBudget('b1');
    expect(await getBudget(db, 'b1')).toBeNull();
    expect(await entriesOfBudget(db, 'b1')).toEqual([]);
    expect((await entriesOfBudget(db, 'b2')).map((e) => e.id)).toEqual(['e2']);
  });

  test('removing one expense leaves the rest', async () => {
    await saveBudget(budget);
    await saveExpense(expense('e1'));
    await saveExpense(expense('e2', { spent_on: '2026-11-06' }));
    await deleteExpense('e1');
    expect((await entriesOfBudget(db, 'b1')).map((e) => e.id)).toEqual(['e2']);
  });

  test('a savings account removes its deposits with it', async () => {
    await saveSavings({ id: 'a1', name: 'Trip fund', currency: 'USD', target_cents: 1000_00 });
    await saveSavingsEntry({ id: 's1', account_id: 'a1', kind: 'deposit', amount_cents: 50_00, made_on: '2026-11-02', made_by: 'me' });
    expect(await entriesOfAccount(db, 'a1')).toHaveLength(1);
    await deleteSavings('a1');
    expect(await entriesOfAccount(db, 'a1')).toEqual([]);
    expect((await readMoney(db)).accounts).toEqual([]);
  });

  test('every change is queued for sync (an Only me budget is held back by the engine, not here)', async () => {
    await saveBudget(budget);
    await saveExpense(expense('e1'));
    const queued = (await db.getAllAsync<{ tbl: string; id: string }>('SELECT tbl, id FROM sync_outbox ORDER BY tbl, id')).map((row) => `${row.tbl}:${row.id}`);
    expect(queued).toEqual(['budget_entries:e1', 'budgets:b1']);
  });

  test('removing a plan or a memory only clears the links to it, never the money', async () => {
    await saveBudget({ ...budget, period: 'trip', start_date: '2026-12-20', end_date: '2026-12-27', plan_id: 'pl1' });
    await saveExpense(expense('e1', { plan_id: 'pl1', memory_id: 'm1' }));
    await writeRow('plans', { id: 'pl1', kind: 'travel', title: 'Cebu', status: 'idea' });
    await writeRow('memories', { id: 'm1', title: 'Beach', happened_on: '2026-06-01' });
    await removeRow('plans', 'pl1');
    await removeRow('memories', 'm1');
    expect(await getBudget(db, 'b1')).toMatchObject({ plan_id: null });
    expect((await entriesOfBudget(db, 'b1'))[0]).toMatchObject({ plan_id: null, memory_id: null, amount_cents: 10_00 });
  });

  test('an expense can stand on its own (v5): own currency, Only me, and a budget’s removal leaves it', async () => {
    await saveBudget(budget);
    await saveExpense(expense('alone', { budget_id: null, currency: 'PHP', shared: 0, plan_id: 'date1' }));
    await saveExpense(expense('inside'));
    const { entries } = await readMoney(db);
    expect(entries.find((e) => e.id === 'alone')).toMatchObject({ budget_id: null, currency: 'PHP', shared: 0, plan_id: 'date1' });
    expect(entries.find((e) => e.id === 'alone')?.created_by).toBeTruthy();
    await deleteBudget('b1');
    expect((await readMoney(db)).entries.map((e) => e.id)).toEqual(['alone']);
  });

  test('privacy: an Only me expense with no budget is held back; one in a budget follows its budget', async () => {
    await saveBudget({ ...budget, id: 'secret', shared: 0 });
    await saveBudget(budget);
    await saveExpense(expense('mine', { budget_id: null, currency: 'USD', shared: 0 }));
    await saveExpense(expense('ours', { budget_id: null, currency: 'USD', shared: 1 }));
    await saveExpense(expense('inSecret', { budget_id: 'secret' }));
    await saveExpense(expense('inShared'));
    const hidden = await loadHidden(db);
    const rows = (await readMoney(db)).entries;
    const owners = (id: string) => hiddenOwnersOf('budget_entries', rows.find((e) => e.id === id) as unknown as Record<string, unknown>, hidden);
    expect(owners('mine')).toEqual([{ table: 'budget_entries', id: 'mine' }]);
    expect(owners('ours')).toEqual([]);
    expect(owners('inSecret')).toEqual([{ table: 'budgets', id: 'secret' }]);
    expect(owners('inShared')).toEqual([]);
    // The first link's queue leaves out the private ones.
    const sent = await db.getAllAsync<{ id: string }>(`SELECT id FROM budget_entries WHERE deleted_at IS NULL${notPrivateSql('budget_entries')} ORDER BY id`);
    expect(sent.map((row) => row.id)).toEqual(['inShared', 'ours']);
  });
});
