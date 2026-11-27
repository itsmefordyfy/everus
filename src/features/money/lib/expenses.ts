import type { BudgetEntryRow, BudgetRow } from '@/db/schema';

import { isBudgetCategory, type BudgetCategory } from './forms';
import type { DayWindow } from './money-math';

/**
 * Expenses across everything (migration v5): one in a budget takes the budget's currency, one on its own carries its own.
 * Totals never add different currencies together: the main one (the phone's, else the most used) gets the breakdowns,
 * the others are listed on their own. Pure.
 */

export type CurrencyTotal = { currency: string; cents: number };

export type ExpenseSummary = {
  /** The currency the total and breakdowns are in. */
  currency: string;
  totalCents: number;
  count: number;
  /** Largest first; uncategorized under 'none'. */
  byCategory: { category: BudgetCategory | 'none'; cents: number }[];
  /** By member id (no payer under ''). */
  byMember: Record<string, number>;
  /** Spending in any other currency, largest first. */
  others: CurrencyTotal[];
  entries: BudgetEntryRow[];
};

export function budgetsById(budgets: readonly BudgetRow[]): ReadonlyMap<string, BudgetRow> {
  return new Map(budgets.map((budget) => [budget.id, budget]));
}

/** The expense's currency: its budget's, else its own, else `fallback`. */
export function expenseCurrency(entry: Pick<BudgetEntryRow, 'budget_id' | 'currency'>, budgets: ReadonlyMap<string, BudgetRow>, fallback: string): string {
  const budget = entry.budget_id ? budgets.get(entry.budget_id) : undefined;
  return budget?.currency ?? entry.currency ?? fallback;
}

const newestFirst = (a: BudgetEntryRow, b: BudgetEntryRow) => (a.spent_on < b.spent_on ? 1 : a.spent_on > b.spent_on ? -1 : a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0);

function totalsByCurrency(entries: readonly BudgetEntryRow[], budgets: ReadonlyMap<string, BudgetRow>, fallback: string): CurrencyTotal[] {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    const currency = expenseCurrency(entry, budgets, fallback);
    totals.set(currency, (totals.get(currency) ?? 0) + entry.amount_cents);
  }
  return [...totals].map(([currency, cents]) => ({ currency, cents })).sort((a, b) => b.cents - a.cents);
}

/** Every expense spent inside `window` (a month), summed in the main currency with its category and payer splits. */
export function summarizeExpenses(entries: readonly BudgetEntryRow[], budgets: readonly BudgetRow[], window: DayWindow, preferred: string): ExpenseSummary {
  const map = budgetsById(budgets);
  const inside = entries.filter((entry) => entry.deleted_at === null && entry.spent_on >= window.start && entry.spent_on <= window.end).sort(newestFirst);
  const totals = totalsByCurrency(inside, map, preferred);
  const currency = totals.some((total) => total.currency === preferred) || totals.length === 0 ? preferred : totals[0].currency;
  const main = inside.filter((entry) => expenseCurrency(entry, map, preferred) === currency);
  const categories = new Map<BudgetCategory | 'none', number>();
  const byMember: Record<string, number> = {};
  for (const entry of main) {
    const category = isBudgetCategory(entry.category) ? entry.category : 'none';
    categories.set(category, (categories.get(category) ?? 0) + entry.amount_cents);
    byMember[entry.paid_by ?? ''] = (byMember[entry.paid_by ?? ''] ?? 0) + entry.amount_cents;
  }
  return {
    currency,
    totalCents: main.reduce((sum, entry) => sum + entry.amount_cents, 0),
    count: inside.length,
    byCategory: [...categories].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents),
    byMember,
    others: totals.filter((total) => total.currency !== currency),
    entries: inside,
  };
}

/** What a date or trip cost: expenses tied to the plan, and those in a budget linked to it. Totals per currency, the plan's own first. */
export function planSpending(entries: readonly BudgetEntryRow[], budgets: readonly BudgetRow[], planId: string, planCurrency: string): { totals: CurrencyTotal[]; entries: BudgetEntryRow[] } {
  const map = budgetsById(budgets);
  const linkedBudgets = new Set(budgets.filter((budget) => budget.plan_id === planId && budget.deleted_at === null).map((budget) => budget.id));
  const own = entries.filter((entry) => entry.deleted_at === null && (entry.plan_id === planId || (entry.budget_id !== null && linkedBudgets.has(entry.budget_id)))).sort(newestFirst);
  const totals = totalsByCurrency(own, map, planCurrency).sort((a, b) => (a.currency === planCurrency ? -1 : b.currency === planCurrency ? 1 : b.cents - a.cents));
  return { totals, entries: own };
}

/** A plan's trip budget, if one is linked (the first, oldest), to preselect when logging spending from the plan. */
export function planBudget(budgets: readonly BudgetRow[], planId: string): BudgetRow | null {
  return budgets.find((budget) => budget.plan_id === planId && budget.deleted_at === null) ?? null;
}

/** How this month compares with the one before, in the same currency; null when there's nothing to compare. */
export type MonthChange = { kind: 'more' | 'less' | 'same'; cents: number };

export function monthChange(current: Pick<ExpenseSummary, 'currency' | 'totalCents'>, previous: Pick<ExpenseSummary, 'currency' | 'totalCents'>): MonthChange | null {
  if (current.currency !== previous.currency || previous.totalCents <= 0) return null;
  const delta = current.totalCents - previous.totalCents;
  if (delta === 0) return { kind: 'same', cents: 0 };
  return { kind: delta > 0 ? 'more' : 'less', cents: Math.abs(delta) };
}

/** A category slice of the month's bar: its share of the total, 0 to 1. */
export type CategorySlice = { category: BudgetCategory | 'none' | 'rest'; cents: number; fraction: number };

/**
 * The month's categories for a stacked bar and its legend: the largest `max - 1`, then everything else together as
 * 'rest' (or the `max`-th itself when exactly `max` remain), largest first. Empty when nothing was spent.
 */
export function categorySlices(byCategory: ExpenseSummary['byCategory'], totalCents: number, max = 4): CategorySlice[] {
  if (totalCents <= 0) return [];
  const spent = byCategory.filter((item) => item.cents > 0);
  const head = spent.length <= max ? spent : spent.slice(0, max - 1);
  const restCents = spent.slice(head.length).reduce((sum, item) => sum + item.cents, 0);
  const slices: CategorySlice[] = head.map((item) => ({ category: item.category, cents: item.cents, fraction: item.cents / totalCents }));
  if (restCents > 0) slices.push({ category: 'rest', cents: restCents, fraction: restCents / totalCents });
  return slices;
}
