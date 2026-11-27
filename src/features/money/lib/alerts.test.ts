import { describe, expect, test } from '@jest/globals';

import type { BudgetEntryRow, BudgetRow } from '@/db/schema';

import { alertKey, FRESH_MS, pendingAlerts } from './alerts';

const base = { created_at: '2026-11-01T00:00:00.000Z', updated_at: '2026-11-23T08:00:00.000Z', updated_by: null, deleted_at: null };
const budget = (extra: Partial<BudgetRow> = {}): BudgetRow => ({ ...base, id: 'b', name: 'Dates', amount_cents: 100_00, currency: 'USD', period: 'monthly', start_date: null, end_date: null, category: null, plan_id: null, note: null, shared: 1, created_by: 'me', ...extra });
const spend = (cents: number, extra: Partial<BudgetEntryRow> = {}): BudgetEntryRow => ({ ...base, id: `e${cents}`, budget_id: 'b', amount_cents: cents, currency: null, shared: 1, created_by: 'me', note: null, spent_on: '2026-11-10', category: null, paid_by: 'me', memory_id: null, plan_id: null, ...extra });
const NOW = Date.parse('2026-11-23T10:00:00.000Z');
const none = new Set<string>();

describe('pendingAlerts', () => {
  test('quiet below 80%', () => {
    expect(pendingAlerts([budget()], [spend(79_00)], '2026-11-23', NOW, none)).toEqual({ alerts: [], mark: [] });
  });

  test('80% says the budget is almost used up, once', () => {
    const first = pendingAlerts([budget()], [spend(80_00)], '2026-11-23', NOW, none);
    expect(first.alerts).toHaveLength(1);
    expect(first.alerts[0]).toMatchObject({ title: 'Dates is almost used up', url: '/money/budget/b', key: alertKey('b', '2026-11-01', 80) });
    expect(first.alerts[0].body).toBe('80% spent, $20 left.');
    const again = pendingAlerts([budget()], [spend(85_00)], '2026-11-23', NOW, new Set(first.mark));
    expect(again.alerts).toEqual([]);
  });

  test('100% speaks even after 80% did, and jumping past 100% sends only that one', () => {
    const afterEighty = pendingAlerts([budget()], [spend(105_00)], '2026-11-23', NOW, new Set([alertKey('b', '2026-11-01', 80)]));
    expect(afterEighty.alerts.map((alert) => alert.title)).toEqual(['Dates is over budget']);
    expect(afterEighty.alerts[0].body).toBe('You’re $5 over. A good moment to talk about it.');
    const jump = pendingAlerts([budget()], [spend(150_00)], '2026-11-23', NOW, none);
    expect(jump.alerts).toHaveLength(1);
    expect(jump.mark).toEqual([alertKey('b', '2026-11-01', 100), alertKey('b', '2026-11-01', 80)]);
  });

  test('a new month starts clean', () => {
    const november = pendingAlerts([budget()], [spend(90_00)], '2026-11-23', NOW, none);
    const december = pendingAlerts([budget()], [spend(90_00, { spent_on: '2026-12-02' })], '2026-12-03', Date.parse('2026-12-03T10:00:00.000Z'), new Set(november.mark));
    expect(december.alerts).toHaveLength(0);
    const decemberFresh = pendingAlerts([budget()], [spend(90_00, { spent_on: '2026-12-02', updated_at: '2026-12-03T08:00:00.000Z' })], '2026-12-03', Date.parse('2026-12-03T10:00:00.000Z'), new Set(november.mark));
    expect(decemberFresh.alerts).toHaveLength(1);
  });

  test('old spending is marked but never announced (a restore or first sync)', () => {
    const old = pendingAlerts([budget()], [spend(90_00, { updated_at: new Date(NOW - FRESH_MS - 1000).toISOString() })], '2026-11-23', NOW, none);
    expect(old.alerts).toEqual([]);
    expect(old.mark).toEqual([alertKey('b', '2026-11-01', 80)]);
  });

  test('trips alert only while they are on', () => {
    const trip = budget({ period: 'trip', start_date: '2026-12-20', end_date: '2026-12-27' });
    const entries = [spend(95_00, { spent_on: '2026-12-21' })];
    expect(pendingAlerts([trip], entries, '2026-12-19', NOW, none).alerts).toEqual([]);
    expect(pendingAlerts([trip], entries, '2026-12-28', NOW, none).alerts).toEqual([]);
    expect(pendingAlerts([trip], entries, '2026-12-22', NOW, none).alerts).toHaveLength(1);
  });

  test('a budget of nothing never alerts', () => {
    expect(pendingAlerts([budget({ amount_cents: 0 })], [spend(10_00)], '2026-11-23', NOW, none).alerts).toEqual([]);
  });
});
