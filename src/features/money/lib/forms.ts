import type { BudgetEntryRow, BudgetPeriod, BudgetRow, SavingsAccountRow, SavingsEntryKind, SavingsEntryRow } from '@/db/schema';
import { centsToInput, normalizeCurrency, parseMoney } from '@/features/plans/lib/money';
import { flagOf, isShared } from '@/lib/sharing';

/**
 * The Money forms' state and checks, pure: a draft holds what was typed (amounts as text), `…RowFromDraft` turns it into
 * the row `writeRow` saves. A form makes its row id when it opens, so a double tap or a retry saves the same row.
 */

export const BUDGET_CATEGORIES = ['dates', 'food', 'travel', 'gifts', 'home', 'fun', 'other'] as const;
export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export const isBudgetCategory = (value: unknown): value is BudgetCategory => typeof value === 'string' && (BUDGET_CATEGORIES as readonly string[]).includes(value);

/** The largest amount a form accepts (a billion in the currency), so a slip of the finger can't overflow anything. */
export const MAX_CENTS = 100_000_000_000;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const clean = (text: string) => text.trim().replace(/\s+/g, ' ');
const orNull = (text: string) => (clean(text) === '' ? null : clean(text));

// ---- Budgets ----

export type BudgetDraft = {
  name: string;
  amount: string;
  currency: string;
  period: BudgetPeriod;
  startDate: string | null;
  endDate: string | null;
  category: BudgetCategory | null;
  planId: string | null;
  note: string;
  shared: boolean;
};

export type BudgetErrors = Partial<Record<'name' | 'amount' | 'currency' | 'dates', true>>;

export function draftFromBudget(budget: BudgetRow | null, currency: string, defaults: { period?: BudgetPeriod; today?: string; shared?: boolean } = {}): BudgetDraft {
  if (!budget) {
    const period = defaults.period ?? 'monthly';
    return { name: '', amount: '', currency, period, startDate: period === 'trip' ? (defaults.today ?? null) : null, endDate: null, category: null, planId: null, note: '', shared: defaults.shared ?? true };
  }
  return {
    name: budget.name,
    amount: centsToInput(budget.amount_cents),
    currency: budget.currency,
    period: budget.period,
    startDate: budget.start_date,
    endDate: budget.end_date,
    category: isBudgetCategory(budget.category) ? budget.category : null,
    planId: budget.plan_id,
    note: budget.note ?? '',
    shared: isShared(budget),
  };
}

export function validateBudget(draft: BudgetDraft): BudgetErrors {
  const errors: BudgetErrors = {};
  if (clean(draft.name) === '') errors.name = true;
  const cents = parseMoney(draft.amount);
  if (cents === null || cents <= 0 || cents > MAX_CENTS) errors.amount = true;
  if (normalizeCurrency(draft.currency) === null) errors.currency = true;
  if (draft.period === 'trip') {
    if (!draft.startDate || !DAY.test(draft.startDate) || !draft.endDate || !DAY.test(draft.endDate) || draft.endDate < draft.startDate) errors.dates = true;
  }
  return errors;
}

export const hasErrors = (errors: object): boolean => Object.keys(errors).length > 0;

/** The row to save; call only when `validateBudget` found nothing. */
export function budgetRowFromDraft(draft: BudgetDraft, id: string): Record<string, unknown> {
  const trip = draft.period === 'trip';
  return {
    id,
    name: clean(draft.name),
    amount_cents: parseMoney(draft.amount) ?? 0,
    currency: normalizeCurrency(draft.currency) ?? 'USD',
    period: draft.period,
    start_date: trip ? draft.startDate : null,
    end_date: trip ? draft.endDate : null,
    category: draft.category,
    plan_id: trip ? draft.planId : null,
    note: orNull(draft.note),
    shared: flagOf(draft.shared),
  };
}

export function budgetDraftsDiffer(a: BudgetDraft, b: BudgetDraft): boolean {
  return JSON.stringify(a) !== JSON.stringify(b);
}

// ---- Expenses ----

/**
 * An expense, in a budget or on its own (migration v5). In a budget it takes the budget's currency and who sees it; on its
 * own the draft's `currency` and `shared` are saved. `planId` ties it to a date or trip.
 */
export type ExpenseDraft = {
  amount: string;
  note: string;
  spentOn: string;
  category: BudgetCategory | null;
  paidBy: string | null;
  budgetId: string | null;
  planId: string | null;
  currency: string;
  shared: boolean;
};

export type ExpenseErrors = Partial<Record<'amount' | 'date' | 'currency', true>>;

export type ExpenseDefaults = { budgetId?: string | null; planId?: string | null; currency?: string; shared?: boolean; category?: BudgetCategory | null };

export function draftFromExpense(entry: BudgetEntryRow | null, today: string, me: string, defaults: ExpenseDefaults = {}): ExpenseDraft {
  if (!entry) {
    return {
      amount: '',
      note: '',
      spentOn: today,
      category: defaults.category ?? null,
      paidBy: me,
      budgetId: defaults.budgetId ?? null,
      planId: defaults.planId ?? null,
      currency: defaults.currency ?? 'USD',
      shared: defaults.shared ?? true,
    };
  }
  return {
    amount: centsToInput(entry.amount_cents),
    note: entry.note ?? '',
    spentOn: entry.spent_on,
    category: isBudgetCategory(entry.category) ? entry.category : null,
    paidBy: entry.paid_by,
    budgetId: entry.budget_id,
    planId: entry.plan_id,
    currency: entry.currency ?? defaults.currency ?? 'USD',
    shared: isShared(entry),
  };
}

export function validateExpense(draft: ExpenseDraft): ExpenseErrors {
  const errors: ExpenseErrors = {};
  const cents = parseMoney(draft.amount);
  if (cents === null || cents <= 0 || cents > MAX_CENTS) errors.amount = true;
  if (!DAY.test(draft.spentOn)) errors.date = true;
  if (draft.budgetId === null && normalizeCurrency(draft.currency) === null) errors.currency = true;
  return errors;
}

/**
 * The row to save. `budget` is the chosen budget (null for none): it supplies the currency and the Shared / Only me choice
 * (the expense is saved shared and follows the budget), and its trip plan when the draft names none.
 */
export function expenseRowFromDraft(draft: Omit<ExpenseDraft, 'budgetId'> & { budgetId?: string | null }, id: string, budget: Pick<BudgetRow, 'id' | 'plan_id'> | null, existing: BudgetEntryRow | null): Record<string, unknown> {
  return {
    id,
    budget_id: budget?.id ?? null,
    amount_cents: parseMoney(draft.amount) ?? 0,
    currency: budget ? null : (normalizeCurrency(draft.currency) ?? 'USD'),
    note: orNull(draft.note),
    spent_on: draft.spentOn,
    category: draft.category,
    paid_by: draft.paidBy,
    memory_id: existing?.memory_id ?? null,
    plan_id: draft.planId ?? (budget ? budget.plan_id : null),
    shared: budget ? 1 : flagOf(draft.shared),
  };
}

export const expenseDraftsDiffer = (a: ExpenseDraft, b: ExpenseDraft): boolean => JSON.stringify(a) !== JSON.stringify(b);

// ---- Savings ----

export type SavingsDraft = {
  name: string;
  target: string;
  currency: string;
  targetDate: string | null;
  note: string;
  shared: boolean;
};

export type SavingsErrors = Partial<Record<'name' | 'target' | 'currency', true>>;

export function draftFromSavings(account: SavingsAccountRow | null, currency: string, defaults: { shared?: boolean } = {}): SavingsDraft {
  if (!account) return { name: '', target: '', currency, targetDate: null, note: '', shared: defaults.shared ?? true };
  return { name: account.name, target: centsToInput(account.target_cents), currency: account.currency, targetDate: account.target_date, note: account.note ?? '', shared: isShared(account) };
}

export function validateSavings(draft: SavingsDraft): SavingsErrors {
  const errors: SavingsErrors = {};
  if (clean(draft.name) === '') errors.name = true;
  if (clean(draft.target) !== '') {
    const cents = parseMoney(draft.target);
    if (cents === null || cents <= 0 || cents > MAX_CENTS) errors.target = true;
  }
  if (normalizeCurrency(draft.currency) === null) errors.currency = true;
  return errors;
}

export function savingsRowFromDraft(draft: SavingsDraft, id: string): Record<string, unknown> {
  return {
    id,
    name: clean(draft.name),
    target_cents: clean(draft.target) === '' ? null : parseMoney(draft.target),
    currency: normalizeCurrency(draft.currency) ?? 'USD',
    target_date: draft.targetDate && DAY.test(draft.targetDate) ? draft.targetDate : null,
    note: orNull(draft.note),
    shared: flagOf(draft.shared),
  };
}

export const savingsDraftsDiffer = (a: SavingsDraft, b: SavingsDraft): boolean => JSON.stringify(a) !== JSON.stringify(b);

// ---- Deposits and withdrawals ----

export type SavingsEntryDraft = {
  kind: SavingsEntryKind;
  amount: string;
  madeOn: string;
  madeBy: string | null;
  note: string;
};

export type SavingsEntryErrors = Partial<Record<'amount' | 'date' | 'balance', true>>;

export function draftFromSavingsEntry(entry: SavingsEntryRow | null, kind: SavingsEntryKind, today: string, me: string): SavingsEntryDraft {
  if (!entry) return { kind, amount: '', madeOn: today, madeBy: me, note: '' };
  return { kind: entry.kind, amount: centsToInput(entry.amount_cents), madeOn: entry.made_on, madeBy: entry.made_by, note: entry.note ?? '' };
}

/**
 * `balanceBefore` is the balance without this entry (when editing, minus it): a withdrawal larger than that is refused, so
 * an account can't go below zero by a slip.
 */
export function validateSavingsEntry(draft: SavingsEntryDraft, balanceBeforeCents: number): SavingsEntryErrors {
  const errors: SavingsEntryErrors = {};
  const cents = parseMoney(draft.amount);
  if (cents === null || cents <= 0 || cents > MAX_CENTS) errors.amount = true;
  else if (draft.kind === 'withdrawal' && cents > balanceBeforeCents) errors.balance = true;
  if (!DAY.test(draft.madeOn)) errors.date = true;
  return errors;
}

export function savingsEntryRowFromDraft(draft: SavingsEntryDraft, id: string, accountId: string): Record<string, unknown> {
  return { id, account_id: accountId, kind: draft.kind, amount_cents: parseMoney(draft.amount) ?? 0, made_on: draft.madeOn, made_by: draft.madeBy, note: orNull(draft.note) };
}

export const savingsEntryDraftsDiffer = (a: SavingsEntryDraft, b: SavingsEntryDraft): boolean => JSON.stringify(a) !== JSON.stringify(b);
