import { addDays } from '@/lib/dates';

import { dayOfDailyGate } from './gates';

type DailyRow = { gate: string; member_id: string; deleted_at?: string | null };

/**
 * The days that count toward the streak: with a partner, days both answered (each phone's own answers of the same
 * gate); alone, days I answered.
 */
export function completedDays(rows: readonly DailyRow[], me: string, together: boolean): Set<string> {
  const byDay = new Map<string, { me: boolean; other: boolean }>();
  for (const row of rows) {
    if (row.deleted_at) continue;
    const day = dayOfDailyGate(row.gate);
    if (!day) continue;
    const entry = byDay.get(day) ?? { me: false, other: false };
    if (row.member_id === me) entry.me = true;
    else entry.other = true;
    byDay.set(day, entry);
  }
  const days = new Set<string>();
  for (const [day, entry] of byDay) if (entry.me && (!together || entry.other)) days.add(day);
  return days;
}

/**
 * Consecutive completed days ending today, or ending yesterday while today is still open (a streak isn't broken until
 * the day is over).
 */
export function dailyStreak(rows: readonly DailyRow[], me: string, today: string, together: boolean): number {
  const days = completedDays(rows, me, together);
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

/**
 * A key for the rating question's "a week of answers in a row" accomplishment, or null while the streak is under 7 days.
 * One key per streak and per full week of it (7, 14, 21...), made from the streak's first day, so reading the same streak on
 * a later day counts nothing new and a fresh streak counts again.
 */
export function streakWeekKey(rows: readonly DailyRow[], me: string, today: string, together: boolean): string | null {
  const streak = dailyStreak(rows, me, today, together);
  if (streak < 7) return null;
  const lastDay = completedDays(rows, me, together).has(today) ? today : addDays(today, -1);
  return `${addDays(lastDay, -(streak - 1))}:w${Math.floor(streak / 7)}`;
}
