import { addDays, daysBetween } from '@/lib/dates';

import { runDayDate, type DayLike, type RunLike } from './challenge';

export type ReminderItem = { id: string; at: Date; title: string; body: string; url: string };

/** When a challenge day's reminder rings, local time. */
export const CHALLENGE_REMINDER_TIME = '19:00';
/** How many days ahead to schedule (the phone keeps a limited number of pending notifications for every feature). */
export const CHALLENGE_REMINDER_HORIZON_DAYS = 7;

const localAt = (day: string, time: string): Date => {
  const [y, m, d] = day.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hour, minute, 0, 0);
};

export type ChallengeReminderInput = {
  run: RunLike;
  length: number;
  title: string;
  /** The day's prompt for day `n` (1-based). */
  promptFor: (day: number) => string;
};

/**
 * One reminder per remaining day of each active run, in the next week, skipping days I already marked done and
 * times already past. Ids are `challenge:<runId>:<day>`, so a reschedule replaces the whole set.
 */
export function challengeReminders(runs: readonly ChallengeReminderInput[], days: readonly DayLike[], me: string, now: Date, time = CHALLENGE_REMINDER_TIME, horizon = CHALLENGE_REMINDER_HORIZON_DAYS): ReminderItem[] {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const done = new Set(days.filter((day) => day.member_id === me && day.done_at && !day.deleted_at).map((day) => `${day.run_id}:${day.day}`));
  const items: ReminderItem[] = [];
  for (const { run, length, title, promptFor } of runs) {
    if (run.status !== 'active' || run.deleted_at) continue;
    for (let offset = 0; offset < horizon; offset += 1) {
      const date = addDays(today, offset);
      const day = daysBetween(run.started_on, date) + 1;
      if (day < 1 || day > length || done.has(`${run.id}:${day}`)) continue;
      const at = localAt(runDayDate(run.started_on, day), time);
      if (at.getTime() <= now.getTime()) continue;
      items.push({ id: `challenge:${run.id}:${day}`, at, title, body: promptFor(day), url: `/connect/challenges/${run.challenge_id}` });
    }
  }
  return items;
}
