import type { BudgetEntryRow, BudgetRow } from '@/db/schema';
import { formatMoney } from '@/features/plans/lib/money';

import { alertLevel, budgetStatus, tripState, type BudgetStatus } from './money-math';
import { MONEY_STRINGS } from '../strings';

/**
 * Budget alerts, pure: when a budget passes 80% and again at 100% of its window, this phone says so once. Both phones work
 * it out from the same synced data, so both are told (an "Only me" budget never left its owner's phone, so only theirs is).
 */

export type MoneyAlert = { key: string; title: string; body: string; url: string };

/** Entries older than this are not news (a restore or a first sync must not shout about last month). */
export const FRESH_MS = 24 * 60 * 60 * 1000;

const S = MONEY_STRINGS.alerts;

export const alertKey = (budgetId: string, windowStart: string, level: 80 | 100) => `${budgetId}:${windowStart}:${level}`;

/**
 * The alerts to send now. `sent` holds keys already sent (the caller stores them); a budget that jumps past 100% in one go
 * sends only the 100% one and marks 80% as done too. Only the window containing `today` counts, only while it is live (a trip
 * that hasn't started or has ended is quiet), and only when spending in it changed within the last day.
 */
export function pendingAlerts(budgets: readonly BudgetRow[], entries: readonly BudgetEntryRow[], today: string, now: number, sent: ReadonlySet<string>): { alerts: MoneyAlert[]; mark: string[] } {
  const alerts: MoneyAlert[] = [];
  const mark: string[] = [];
  for (const budget of budgets) {
    const status = budgetStatus(budget, entries, today);
    if (budget.period === 'trip' && tripState(status.window, today) !== 'active') continue;
    const level = alertLevel(status);
    if (level === 0) continue;
    const key = alertKey(budget.id, status.window.start, level);
    if (sent.has(key)) continue;
    const eighty = alertKey(budget.id, status.window.start, 80);
    // Everything up to this level is now accounted for, whether it speaks or not.
    mark.push(key, ...(level === 100 ? [eighty] : []));
    if (!isFresh(status, now)) continue;
    alerts.push({ key, ...words(budget, status, level), url: `/money/budget/${budget.id}` });
  }
  return { alerts, mark };
}

function isFresh(status: BudgetStatus, now: number): boolean {
  const latest = Math.max(0, ...status.entries.map((entry) => Date.parse(entry.updated_at) || 0));
  return latest > 0 && now - latest <= FRESH_MS && now >= latest - FRESH_MS;
}

function words(budget: BudgetRow, status: BudgetStatus, level: 80 | 100): { title: string; body: string } {
  if (level === 100) return { title: S.overTitle(budget.name), body: S.overBody(formatMoney(Math.max(0, -status.remainingCents), budget.currency)) };
  return { title: S.nearTitle(budget.name), body: S.nearBody(Math.round(status.fraction * 100), formatMoney(Math.max(0, status.remainingCents), budget.currency)) };
}
