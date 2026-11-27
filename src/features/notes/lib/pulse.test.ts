import { describe, expect, test } from '@jest/globals';

import { PULSE_COOLDOWN_MS, pulseWaitMs, waitMinutes } from './pulse';

const NOW = new Date('2026-11-22T12:00:00.000Z');

describe('pulseWaitMs', () => {
  test('nothing sent yet: send now', () => {
    expect(pulseWaitMs(null, NOW)).toBe(0);
  });

  test('sent 4 minutes ago: wait the other 6', () => {
    expect(pulseWaitMs('2026-11-22T11:56:00.000Z', NOW)).toBe(6 * 60_000);
  });

  test('sent 10 minutes ago or more: send now', () => {
    expect(pulseWaitMs(new Date(NOW.getTime() - PULSE_COOLDOWN_MS).toISOString(), NOW)).toBe(0);
    expect(pulseWaitMs('2026-11-22T09:00:00.000Z', NOW)).toBe(0);
  });

  test('an unreadable or future stamp (a clock change) never blocks', () => {
    expect(pulseWaitMs('soon', NOW)).toBe(0);
    expect(pulseWaitMs('2026-11-22T13:00:00.000Z', NOW)).toBe(0);
  });
});

test('waitMinutes rounds up and never shows 0 while waiting', () => {
  expect(waitMinutes(0)).toBe(0);
  expect(waitMinutes(5_000)).toBe(1);
  expect(waitMinutes(6 * 60_000 + 1)).toBe(7);
});
