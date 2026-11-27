import { describe, expect, test } from '@jest/globals';

import { challengeReminders } from './reminders';

const run = { id: 'r1', challenge_id: 'appreciation-7', started_on: '2026-11-20', status: 'active', created_at: '2026-11-20T08:00:00Z', deleted_at: null };
const input = (extra: Partial<typeof run> = {}) => ({ run: { ...run, ...extra }, length: 7, title: '7 Days of Appreciation', promptFor: (day: number) => `Prompt ${day}` });

describe('challengeReminders', () => {
  test('one per remaining day, at 7 PM, skipping days I did and times already past', () => {
    const now = new Date(2026, 10, 22, 20, 0); // day 3, after 7 PM
    const days = [{ run_id: 'r1', day: 4, member_id: 'me', done_at: '2026-11-22T10:00:00Z', deleted_at: null }];
    const items = challengeReminders([input()], days, 'me', now);
    expect(items.map((item) => item.id)).toEqual(['challenge:r1:5', 'challenge:r1:6', 'challenge:r1:7']);
    expect(items[0].at).toEqual(new Date(2026, 10, 24, 19, 0));
    expect(items[0].body).toBe('Prompt 5');
    expect(items[0].url).toBe('/connect/challenges/appreciation-7');
  });

  test('the partner’s marks don’t silence my reminder; stopped runs get none', () => {
    const now = new Date(2026, 10, 20, 9, 0);
    const days = [{ run_id: 'r1', day: 1, member_id: 'leo', done_at: '2026-11-20T08:00:00Z', deleted_at: null }];
    expect(challengeReminders([input()], days, 'me', now)[0].id).toBe('challenge:r1:1');
    expect(challengeReminders([input({ status: 'stopped' })], [], 'me', now)).toEqual([]);
  });

  test('only the next week of a long challenge', () => {
    const items = challengeReminders([{ ...input(), length: 30 }], [], 'me', new Date(2026, 10, 20, 9, 0));
    expect(items).toHaveLength(7);
  });
});
