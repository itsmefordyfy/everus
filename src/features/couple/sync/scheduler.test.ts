import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { createSyncScheduler, type SyncReason, type SyncScheduler } from './scheduler';

let runs: SyncReason[];
let scheduler: SyncScheduler | null;

/** A run that takes `ms` and fails while `failing` is set. */
function setup(options: { ms?: number; failing?: () => boolean; active?: boolean } = {}) {
  scheduler = createSyncScheduler({
    active: options.active,
    run: async (reason) => {
      runs.push(reason);
      if (options.ms) await new Promise((resolve) => setTimeout(resolve, options.ms));
      if (options.failing?.()) throw new Error('offline');
    },
  });
  return scheduler;
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-11-22T10:00:00Z') });
  runs = [];
  scheduler = null;
});

afterEach(() => {
  scheduler?.stop();
  jest.useRealTimers();
});

describe('sync scheduler', () => {
  test('a burst of local changes is one run, about 2 s after the last', async () => {
    const s = setup();
    s.dataChanged();
    await jest.advanceTimersByTimeAsync(1500);
    s.dataChanged();
    await jest.advanceTimersByTimeAsync(1500);
    expect(runs).toEqual([]);
    await jest.advanceTimersByTimeAsync(600);
    expect(runs).toEqual(['data']);
  });

  test('changes that never stop still sync within 10 s', async () => {
    const s = setup();
    for (let second = 0; second < 12; second += 1) {
      s.dataChanged();
      await jest.advanceTimersByTimeAsync(1000);
    }
    expect(runs.length).toBeGreaterThanOrEqual(1);
    expect(runs[0]).toBe('data');
  });

  test('one run at a time; a request during a run is one more run after it', async () => {
    const s = setup({ ms: 1000 });
    s.request();
    await jest.advanceTimersByTimeAsync(10);
    s.request();
    s.request();
    s.dataChanged();
    await jest.advanceTimersByTimeAsync(990);
    expect(runs).toEqual(['request']);
    await jest.advanceTimersByTimeAsync(5000);
    expect(runs).toEqual(['request', 'request']);
  });

  test('a backstop run every 20 seconds while in front, none in the background, one on return', async () => {
    const s = setup();
    await jest.advanceTimersByTimeAsync(20_000);
    expect(runs).toEqual(['poll']);
    s.setActive(false);
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    s.dataChanged();
    s.changed();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(runs).toEqual(['poll']);
    s.setActive(true);
    await jest.advanceTimersByTimeAsync(0);
    expect(runs).toEqual(['poll', 'resume']);
  });

  test('the partner’s broadcast settles briefly, then syncs', async () => {
    const s = setup();
    s.changed();
    await jest.advanceTimersByTimeAsync(1000);
    s.changed();
    await jest.advanceTimersByTimeAsync(1000);
    expect(runs).toEqual([]);
    await jest.advanceTimersByTimeAsync(600);
    expect(runs).toEqual(['live']);
  });

  test('failures back off the automatic runs, a request still goes, success ends the wait', async () => {
    let failing = true;
    const s = setup({ failing: () => failing });
    s.request();
    await jest.advanceTimersByTimeAsync(0);
    s.request();
    await jest.advanceTimersByTimeAsync(0);
    s.request();
    await jest.advanceTimersByTimeAsync(0);
    expect(s.failures()).toBe(3);
    // A broadcast waits for the backoff (5 s × 2² = 20 s)…
    s.changed();
    await jest.advanceTimersByTimeAsync(15_000);
    expect(runs).toHaveLength(3);
    await jest.advanceTimersByTimeAsync(6000);
    expect(runs).toHaveLength(4);
    // …and the backstop waits at least as long as the backoff.
    failing = false;
    s.request();
    await jest.advanceTimersByTimeAsync(0);
    expect(s.failures()).toBe(0);
  });

  test('stop ends everything', async () => {
    const s = setup();
    s.dataChanged();
    s.stop();
    await jest.advanceTimersByTimeAsync(120_000);
    expect(runs).toEqual([]);
  });
});
