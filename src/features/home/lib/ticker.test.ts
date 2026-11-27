import { describe, expect, test } from '@jest/globals';

import { clockParts, formatClock, msToNextSecond } from './ticker';

describe('clockParts', () => {
  test('is the time lived today on the local clock', () => {
    expect(clockParts(new Date(2026, 10, 22, 14, 5, 9, 500))).toEqual({ hours: 14, minutes: 5, seconds: 9 });
    expect(clockParts(new Date(2026, 10, 22, 0, 0, 0))).toEqual({ hours: 0, minutes: 0, seconds: 0 });
  });
});

describe('formatClock', () => {
  test('pads every part to two digits', () => {
    expect(formatClock({ hours: 4, minutes: 5, seconds: 9 })).toBe('04:05:09');
    expect(formatClock({ hours: 23, minutes: 59, seconds: 59 })).toBe('23:59:59');
  });
});

describe('msToNextSecond', () => {
  test('waits for the next whole second', () => {
    expect(msToNextSecond(new Date(2026, 10, 22, 14, 5, 9, 250))).toBe(750);
    expect(msToNextSecond(new Date(2026, 10, 22, 14, 5, 9, 0))).toBe(1000);
  });
});
