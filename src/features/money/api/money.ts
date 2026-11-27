import type { SQLiteDatabase } from 'expo-sqlite';

import { liveRow, liveRows } from '@/db/read';
import type { BudgetEntryRow, BudgetRow, PersonRow, SavingsAccountRow, SavingsEntryRow } from '@/db/schema';
import { removeRow, writeRow, type WriteContext } from '@/db/write';

/** Money's reads and writes. Reads take the database (React Query hands it in); writes go through `writeRow` / `removeRow`, so each is stamped, queued for sync and refreshes the screens. */

export type MoneyData = {
  budgets: BudgetRow[];
  entries: BudgetEntryRow[];
  accounts: SavingsAccountRow[];
  savings: SavingsEntryRow[];
};

/** Everything the Money home, Home's cards and the alerts need, in one read. */
export async function readMoney(db: SQLiteDatabase): Promise<MoneyData> {
  const [budgets, entries, accounts, savings] = await Promise.all([
    liveRows('budgets', { orderBy: 'created_at ASC' }, db),
    liveRows('budget_entries', { orderBy: 'spent_on DESC, created_at DESC' }, db),
    liveRows('savings_accounts', { orderBy: 'created_at ASC' }, db),
    liveRows('savings_entries', { orderBy: 'made_on DESC, created_at DESC' }, db),
  ]);
  return { budgets, entries, accounts, savings };
}

export const getBudget = (db: SQLiteDatabase, id: string): Promise<BudgetRow | null> => liveRow('budgets', id, db);
export const getBudgetEntry = (db: SQLiteDatabase, id: string): Promise<BudgetEntryRow | null> => liveRow('budget_entries', id, db);
export const getSavingsAccount = (db: SQLiteDatabase, id: string): Promise<SavingsAccountRow | null> => liveRow('savings_accounts', id, db);
export const getSavingsEntry = (db: SQLiteDatabase, id: string): Promise<SavingsEntryRow | null> => liveRow('savings_entries', id, db);

export function entriesOfBudget(db: SQLiteDatabase, budgetId: string): Promise<BudgetEntryRow[]> {
  return liveRows('budget_entries', { where: 'budget_id = ?', params: [budgetId], orderBy: 'spent_on DESC, created_at DESC' }, db);
}

export function entriesOfAccount(db: SQLiteDatabase, accountId: string): Promise<SavingsEntryRow[]> {
  return liveRows('savings_entries', { where: 'account_id = ?', params: [accountId], orderBy: 'made_on DESC, created_at DESC' }, db);
}

export function listPeople(db: SQLiteDatabase): Promise<PersonRow[]> {
  return liveRows('people', { orderBy: 'created_at ASC' }, db);
}

export const saveBudget = (row: Record<string, unknown>, context?: WriteContext): Promise<void> => writeRow('budgets', row, context);
/** Removes a budget with its expenses, for both phones. */
export const deleteBudget = (id: string, context?: WriteContext): Promise<void> => removeRow('budgets', id, context);
export const saveExpense = (row: Record<string, unknown>, context?: WriteContext): Promise<void> => writeRow('budget_entries', row, context);
export const deleteExpense = (id: string, context?: WriteContext): Promise<void> => removeRow('budget_entries', id, context);

export const saveSavings = (row: Record<string, unknown>, context?: WriteContext): Promise<void> => writeRow('savings_accounts', row, context);
/** Removes a savings account with its deposits and withdrawals, for both phones. */
export const deleteSavings = (id: string, context?: WriteContext): Promise<void> => removeRow('savings_accounts', id, context);
export const saveSavingsEntry = (row: Record<string, unknown>, context?: WriteContext): Promise<void> => writeRow('savings_entries', row, context);
export const deleteSavingsEntry = (id: string, context?: WriteContext): Promise<void> => removeRow('savings_entries', id, context);
