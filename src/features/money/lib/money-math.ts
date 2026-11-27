import type { BudgetEntryRow, BudgetRow, SavingsAccountRow, SavingsEntryRow } from '@/db/schema';
import { addDays, addMonths, localDay } from '@/lib/dates';

/**
 * The Money feature's arithmetic, pure: whole minor units (cents) everywhere, days as `YYYY-MM-DD`. A monthly budget
 * repeats each calendar month (its window is the month containing the day asked about); a trip budget runs from its start
 * day to its end day, both included. Expenses outside the window don't count, so last month's spending never eats this
 * month's budget.
 */

export type DayWindow = { start: string; end: string };

const pad = (value: number) => String(value).padStart(2, '0');

/** The calendar month containing `day`, first and last day. */
export function monthWindow(day: string): DayWindow {
  const first = `${day.slice(0, 7)}-01`;
  return { start: first, end: addDays(addMonths(first, 1), -1) };
}

/** The first day of the month `count` months from `day`'s month. */
export function shiftMonth(day: string, count: number): string {
  return addMonths(`${day.slice(0, 7)}-01`, count);
}

/** `2026-11` from a day. */
export const monthKey = (day: string): string => day.slice(0, 7);

/** The window a budget is measured over: the month of `day` for a monthly budget, else the trip's own days. */
export function budgetWindow(budget: Pick<BudgetRow, 'period' | 'start_date' | 'end_date'>, day: string): DayWindow {
  if (budget.period === 'trip' && budget.start_date) {
    const end = budget.end_date && budget.end_date >= budget.start_date ? budget.end_date : budget.start_date;
    return { start: budget.start_date, end };
  }
  return monthWindow(day);
}

export type TripState = 'upcoming' | 'active' | 'ended';

export function tripState(window: DayWindow, today: string): TripState {
  if (today < window.start) return 'upcoming';
  if (today > window.end) return 'ended';
  return 'active';
}

const inWindow = (day: string, window: DayWindow) => day >= window.start && day <= window.end;

export type BudgetStatus = {
  window: DayWindow;
  amountCents: number;
  spentCents: number;
  /** Negative once over. */
  remainingCents: number;
  /** Spent as a share of the budget: 0 for no budget amount, above 1 when over. */
  fraction: number;
  level: 'ok' | 'near' | 'over';
  /** Days left in the window counting `today`, 0 when it ended or hasn't started. */
  daysLeft: number;
  /** What each person paid in the window, by member id (entries with no payer under ''). */
  byMember: Record<string, number>;
  entries: BudgetEntryRow[];
};

/** The share of a budget at which "close to the limit" starts. */
export const NEAR_LIMIT = 0.8;

export function budgetLevel(fraction: number): BudgetStatus['level'] {
  if (fraction >= 1) return 'over';
  if (fraction >= NEAR_LIMIT) return 'near';
  return 'ok';
}

/** How a budget stands on `today`, looking at the window containing `viewDay` (a past month, or today by default). */
export function budgetStatus(budget: BudgetRow, entries: readonly BudgetEntryRow[], today: string, viewDay: string = today): BudgetStatus {
  const window = budgetWindow(budget, viewDay);
  const inside = entries.filter((entry) => entry.budget_id === budget.id && inWindow(entry.spent_on, window)).sort((a, b) => (a.spent_on < b.spent_on ? 1 : a.spent_on > b.spent_on ? -1 : a.created_at < b.created_at ? 1 : -1));
  const spentCents = inside.reduce((sum, entry) => sum + entry.amount_cents, 0);
  const fraction = budget.amount_cents > 0 ? spentCents / budget.amount_cents : spentCents > 0 ? 1 : 0;
  const byMember: Record<string, number> = {};
  for (const entry of inside) byMember[entry.paid_by ?? ''] = (byMember[entry.paid_by ?? ''] ?? 0) + entry.amount_cents;
  const daysLeft = today > window.end || today < window.start ? 0 : daysBetween(today, window.end) + 1;
  return { window, amountCents: budget.amount_cents, spentCents, remainingCents: budget.amount_cents - spentCents, fraction, level: budgetLevel(fraction), daysLeft, byMember, entries: inside };
}

function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** Left to spend per remaining day, rounded down; null when nothing is left, the window is over or not started. */
export function perDayCents(status: BudgetStatus): number | null {
  if (status.daysLeft <= 0 || status.remainingCents <= 0) return null;
  return Math.floor(status.remainingCents / status.daysLeft);
}

export type SavingsStatus = {
  balanceCents: number;
  depositedCents: number;
  withdrawnCents: number;
  targetCents: number | null;
  /** Share of the target reached, 0 to 1 (capped); null without a target. */
  fraction: number | null;
  reached: boolean;
  /** What each person put in minus what they took out, by member id. */
  byMember: Record<string, number>;
  entries: SavingsEntryRow[];
};

export function savingsStatus(account: SavingsAccountRow, entries: readonly SavingsEntryRow[]): SavingsStatus {
  const own = entries.filter((entry) => entry.account_id === account.id).sort((a, b) => (a.made_on < b.made_on ? 1 : a.made_on > b.made_on ? -1 : a.created_at < b.created_at ? 1 : -1));
  let deposited = 0;
  let withdrawn = 0;
  const byMember: Record<string, number> = {};
  for (const entry of own) {
    const signed = entry.kind === 'deposit' ? entry.amount_cents : -entry.amount_cents;
    if (entry.kind === 'deposit') deposited += entry.amount_cents;
    else withdrawn += entry.amount_cents;
    byMember[entry.made_by ?? ''] = (byMember[entry.made_by ?? ''] ?? 0) + signed;
  }
  const balance = deposited - withdrawn;
  const target = account.target_cents !== null && account.target_cents > 0 ? account.target_cents : null;
  return {
    balanceCents: balance,
    depositedCents: deposited,
    withdrawnCents: withdrawn,
    targetCents: target,
    fraction: target === null ? null : Math.min(1, Math.max(0, balance / target)),
    reached: target !== null && balance >= target,
    byMember,
    entries: own,
  };
}

/** What still has to be saved per month to reach the target by its date; null without a target, a date or a gap, or once the date is past. */
export function neededPerMonthCents(account: Pick<SavingsAccountRow, 'target_date'>, status: SavingsStatus, today: string): number | null {
  if (status.targetCents === null || !account.target_date || status.reached || account.target_date <= today) return null;
  const months = Math.max(1, Math.ceil(daysBetween(today, account.target_date) / 30));
  return Math.ceil((status.targetCents - status.balanceCents) / months);
}

/** A person's share of `total` as a whole percent (0 when there is nothing). */
export function sharePercent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

/** The highest alert level a budget has reached in its window: 0, 80 or 100. */
export function alertLevel(status: Pick<BudgetStatus, 'fraction' | 'amountCents'>): 0 | 80 | 100 {
  if (status.amountCents <= 0) return 0;
  if (status.fraction >= 1) return 100;
  if (status.fraction >= NEAR_LIMIT) return 80;
  return 0;
}

/** The budgets a person's phone should show for `today`: monthly ones, and trips that haven't ended (soonest first), then ended trips. */
export function orderBudgets(budgets: readonly BudgetRow[], today: string): BudgetRow[] {
  const rank = (budget: BudgetRow) => {
    if (budget.period === 'monthly') return 0;
    const state = tripState(budgetWindow(budget, today), today);
    return state === 'active' ? 1 : state === 'upcoming' ? 2 : 3;
  };
  return [...budgets].sort((a, b) => rank(a) - rank(b) || (a.start_date ?? '').localeCompare(b.start_date ?? '') || a.name.localeCompare(b.name));
}

/** `today` as a day, for callers that only have a Date. */
export const todayDay = (now: Date = new Date()): string => localDay(now);

/** A month heading's year and month numbers, for `Intl` formatting without parsing a time zone. */
export function monthParts(day: string): { year: number; month: number } {
  return { year: Number(day.slice(0, 4)), month: Number(`${day.slice(5, 7)}`) };
}

export const dayOf = (year: number, month: number, date: number): string => `${year}-${pad(month)}-${pad(date)}`;
