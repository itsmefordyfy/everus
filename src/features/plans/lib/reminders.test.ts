import { describe, expect, test } from '@jest/globals';

import type { PlanRow } from '@/db/schema';

import { buildPlanReminders, type PlanReminderWords } from './reminders';

const words: PlanReminderWords = {
  dayBeforeTitle: (title) => `Tomorrow: ${title}`,
  dayBeforeBody: (time, place) => [time, place].filter(Boolean).join(' · '),
  headsUpTitle: (title) => `Coming up: ${title}`,
  headsUpBody: (inDays, time) => `In ${inDays} days, ${time}`,
  soonTitle: (title) => `${title} in 2 hours`,
  soonBody: (place) => place ?? 'Have a lovely time',
};
const clock = (at: Date) => `${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`;

const plan = (id: string, planned_for: string | null, extra: Partial<PlanRow> = {}): PlanRow => ({
  id,
  created_by: null,
  shared: 1,
  kind: 'date_idea',
  title: `Dinner ${id}`,
  notes: null,
  budget_cents: null,
  currency: null,
  status: 'planned',
  planned_for,
  place_name: 'Blue Door',
  link: null,
  memory_id: null,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  updated_by: null,
  deleted_at: null,
  ...extra,
});

const NOW = new Date(2026, 10, 22, 12, 0);

describe('buildPlanReminders', () => {
  test('a heads-up ahead at 9 AM, from the Settings choice', () => {
    const reminders = buildPlanReminders([plan('a', new Date(2026, 10, 28, 19, 30).toISOString())], NOW, words, clock, 3);
    expect(reminders.map((r) => r.id)).toEqual(['plan:a:heads-up', 'plan:a:day-before', 'plan:a:soon']);
    expect(reminders[0].at).toEqual(new Date(2026, 10, 25, 9, 0));
    expect(reminders[0]).toMatchObject({ title: 'Coming up: Dinner a', body: 'In 3 days, 19:30' });
    // One day (or the day only) is covered by the evening-before reminder.
    expect(buildPlanReminders([plan('a', new Date(2026, 10, 28, 19, 30).toISOString())], NOW, words, clock, 1).map((r) => r.id)).toEqual(['plan:a:day-before', 'plan:a:soon']);
  });

  test('the evening before at 6 PM and two hours before', () => {
    const reminders = buildPlanReminders([plan('a', new Date(2026, 10, 28, 19, 30).toISOString())], NOW, words, clock);
    expect(reminders.map((r) => r.id)).toEqual(['plan:a:day-before', 'plan:a:soon']);
    expect(reminders[0].at).toEqual(new Date(2026, 10, 27, 18, 0));
    expect(reminders[1].at).toEqual(new Date(2026, 10, 28, 17, 30));
    expect(reminders[0]).toMatchObject({ title: 'Tomorrow: Dinner a', body: '19:30 · Blue Door', url: '/plan/a' });
    expect(reminders[1]).toMatchObject({ title: 'Dinner a in 2 hours', body: 'Blue Door' });
  });

  test('only what is still ahead', () => {
    // Tomorrow at 1 PM: the evening before (today 6 PM) is still ahead; at 1:30 PM today only the 2-hour one.
    const tomorrow = plan('t', new Date(2026, 10, 23, 13, 0).toISOString());
    expect(buildPlanReminders([tomorrow], NOW, words, clock).map((r) => r.id)).toEqual(['plan:t:day-before', 'plan:t:soon']);
    const today = plan('n', new Date(2026, 10, 22, 15, 0).toISOString());
    expect(buildPlanReminders([today], NOW, words, clock).map((r) => r.id)).toEqual(['plan:n:soon']);
    const past = plan('p', new Date(2026, 10, 21, 15, 0).toISOString());
    expect(buildPlanReminders([past], NOW, words, clock)).toEqual([]);
  });

  test('ideas, done, skipped, goals and undated plans get none', () => {
    const when = new Date(2026, 11, 5, 19).toISOString();
    const plans = [plan('i', when, { status: 'idea' }), plan('d', when, { status: 'done' }), plan('s', when, { status: 'skipped' }), plan('g', when, { kind: 'goal' }), plan('u', null)];
    expect(buildPlanReminders(plans, NOW, words, clock)).toEqual([]);
  });

  test('sorted by time across plans', () => {
    const later = plan('later', new Date(2026, 11, 10, 19).toISOString());
    const sooner = plan('sooner', new Date(2026, 11, 1, 19).toISOString());
    const times = buildPlanReminders([later, sooner], NOW, words, clock).map((r) => r.at.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
