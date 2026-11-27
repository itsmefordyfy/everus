import { describe, expect, test } from '@jest/globals';

import { CHALLENGES } from '../content/challenges';
import { activeRunFor, challengeDayId, challengeProgress, latestRunFor, runDayDate, runDayNumber } from './challenge';

const ME = 'me';
const LEO = 'leo';
const run = (id: string, extra: Record<string, unknown> = {}) => ({ id, challenge_id: 'appreciation-7', started_on: '2026-11-20', status: 'active', created_at: '2026-11-20T08:00:00Z', deleted_at: null, ...extra });
const day = (n: number, member: string, done = true) => ({ run_id: 'r1', day: n, member_id: member, done_at: done ? '2026-11-20T20:00:00Z' : null, deleted_at: null });

describe('content', () => {
  test('three challenges of 7, 30 and 14 days, one prompt a day', () => {
    expect(CHALLENGES.map((challenge) => challenge.days.length)).toEqual([7, 30, 14]);
  });
});

describe('runs', () => {
  test('the active run is the earliest when two phones started one', () => {
    const runs = [run('r2', { started_on: '2026-11-21' }), run('r1'), run('r0', { status: 'stopped', started_on: '2026-11-01' }), run('r3', { challenge_id: 'dates-14' })];
    expect(activeRunFor(runs, 'appreciation-7')?.id).toBe('r1');
    expect(activeRunFor(runs, 'communication-30')).toBeNull();
    expect(latestRunFor(runs, 'appreciation-7')?.id).toBe('r2');
  });

  test('day numbers start at 1 and stay on the last day after the run’s length', () => {
    expect(runDayNumber('2026-11-20', '2026-11-20', 7)).toBe(1);
    expect(runDayNumber('2026-11-20', '2026-11-26', 7)).toBe(7);
    expect(runDayNumber('2026-11-20', '2026-12-30', 7)).toBe(7);
    expect(runDayNumber('2026-11-20', '2026-11-19', 7)).toBe(1);
    expect(runDayDate('2026-11-30', 2)).toBe('2026-12-01');
    expect(challengeDayId('r1', 3, ME)).toBe('r1:3:me');
  });
});

describe('challengeProgress', () => {
  test('each partner’s days, the days done together and the overall fraction', () => {
    const days = [day(1, ME), day(1, LEO), day(2, ME), day(3, LEO), day(4, ME, false)];
    const progress = challengeProgress(run('r1'), days, ME, 7, '2026-11-22', true);
    expect(progress).toMatchObject({ length: 7, today: 3, mine: 2, partner: 2, together: 1, complete: false });
    expect(progress.fraction).toBeCloseTo(4 / 14);
    expect(progress.marks[0]).toEqual({ me: true, partner: true });
    expect(progress.marks[3]).toEqual({ me: false, partner: false });
  });

  test('complete only when both did every day; alone, when I did', () => {
    const all = (member: string) => Array.from({ length: 7 }, (_, index) => day(index + 1, member));
    expect(challengeProgress(run('r1'), all(ME), ME, 7, '2026-11-26', true).complete).toBe(false);
    expect(challengeProgress(run('r1'), [...all(ME), ...all(LEO)], ME, 7, '2026-11-26', true).complete).toBe(true);
    expect(challengeProgress(run('r1'), all(ME), ME, 7, '2026-11-26', false)).toMatchObject({ complete: true, fraction: 1 });
  });

  test('ignores other runs, deleted rows and days outside the run', () => {
    const days = [{ ...day(1, ME), run_id: 'other' }, { ...day(2, ME), deleted_at: '2026-11-21T00:00:00Z' }, day(9, ME), day(0, ME)];
    expect(challengeProgress(run('r1'), days, ME, 7, '2026-11-22', true).mine).toBe(0);
  });
});
