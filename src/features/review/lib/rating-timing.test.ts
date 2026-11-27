import { describe, expect, test } from '@jest/globals';

import { msUntilMayShow, QUIET_AFTER_MOMENT_MS } from './rating-timing';

describe('msUntilMayShow', () => {
  test('waits out the quiet minute after an accomplishment', () => {
    expect(msUntilMayShow(1_000, 1_000, 3000)).toBe(QUIET_AFTER_MOMENT_MS);
    expect(msUntilMayShow(31_000, 1_000, 3000)).toBe(QUIET_AFTER_MOMENT_MS - 30_000);
  });

  test('after the quiet minute only the calm-screen settle time is left', () => {
    expect(msUntilMayShow(100_000, 1_000, 3000)).toBe(3000);
  });

  test('a clock that moved backwards never gives a negative wait', () => {
    expect(msUntilMayShow(0, 500_000, 3000)).toBeGreaterThanOrEqual(3000);
  });
});
