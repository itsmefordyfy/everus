import { describe, expect, test } from '@jest/globals';

import { completedDays, dailyStreak, streakWeekKey } from './streak';

const ME = 'me';
const LEO = 'leo';
const row = (day: string, member: string, deleted_at: string | null = null) => ({ gate: `daily:${day}`, member_id: member, deleted_at });
const both = (...days: string[]) => days.flatMap((day) => [row(day, ME), row(day, LEO)]);

describe('dailyStreak', () => {
  test('counts consecutive days both answered, ending today', () => {
    expect(dailyStreak(both('2026-11-20', '2026-11-21', '2026-11-22'), ME, '2026-11-22', true)).toBe(3);
  });

  test('an open today does not break the streak', () => {
    expect(dailyStreak([...both('2026-11-20', '2026-11-21'), row('2026-11-22', ME)], ME, '2026-11-22', true)).toBe(2);
  });

  test('a missed day breaks it', () => {
    expect(dailyStreak(both('2026-11-18', '2026-11-19', '2026-11-21', '2026-11-22'), ME, '2026-11-22', true)).toBe(2);
    expect(dailyStreak(both('2026-11-19', '2026-11-20'), ME, '2026-11-22', true)).toBe(0);
  });

  test('a day only one of us answered does not count together, but counts alone', () => {
    const rows = [row('2026-11-21', ME), row('2026-11-22', ME)];
    expect(dailyStreak(rows, ME, '2026-11-22', true)).toBe(0);
    expect(dailyStreak(rows, ME, '2026-11-22', false)).toBe(2);
  });

  test('crosses month and year ends, ignores other gates and deleted rows', () => {
    const rows = [...both('2025-12-31', '2026-01-01'), { gate: 'tot:tot-01', member_id: ME, deleted_at: null }, row('2025-12-30', ME), row('2025-12-30', LEO, '2026-01-01T00:00:00Z')];
    expect(dailyStreak(rows, ME, '2026-01-01', true)).toBe(2);
    expect(completedDays(rows, ME, true)).toEqual(new Set(['2025-12-31', '2026-01-01']));
  });
});

describe('streakWeekKey', () => {
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `2026-11-${String(from + i).padStart(2, '0')}`);

  test('is null under a week', () => {
    expect(streakWeekKey(both(...run(1, 6)), ME, '2026-11-06', true)).toBeNull();
  });

  test('names the streak by its first day and its full weeks', () => {
    expect(streakWeekKey(both(...run(1, 7)), ME, '2026-11-07', true)).toBe('2026-11-01:w1');
    expect(streakWeekKey(both(...run(1, 14)), ME, '2026-11-14', true)).toBe('2026-11-01:w2');
  });

  test('reads the same streak the same way whether or not today is finished', () => {
    const rows = both(...run(1, 7));
    expect(streakWeekKey(rows, ME, '2026-11-08', true)).toBe('2026-11-01:w1');
    expect(streakWeekKey([...rows, row('2026-11-08', ME)], ME, '2026-11-08', true)).toBe('2026-11-01:w1');
  });

  test('a new streak after a gap gets its own key', () => {
    const rows = [...both(...run(1, 7)), ...both(...run(10, 16))];
    expect(streakWeekKey(rows, ME, '2026-11-16', true)).toBe('2026-11-10:w1');
  });
});
