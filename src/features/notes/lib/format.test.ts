import { expect, test } from '@jest/globals';

import { clock, relativeTime } from './format';

const NOW = new Date('2026-11-22T12:00:00.000Z');

test('clock shows m:ss', () => {
  expect(clock(0)).toBe('0:00');
  expect(clock(65_400)).toBe('1:05');
  expect(clock(120_000)).toBe('2:00');
});

test('relativeTime: now, minutes, hours, then a date', () => {
  expect(relativeTime('2026-11-22T11:59:30.000Z', NOW)).toEqual({ unit: 'now' });
  expect(relativeTime('2026-11-22T11:45:00.000Z', NOW)).toEqual({ unit: 'minutes', value: 15 });
  expect(relativeTime('2026-11-22T09:00:00.000Z', NOW)).toEqual({ unit: 'hours', value: 3 });
  expect(relativeTime('2026-11-20T09:00:00.000Z', NOW)).toEqual({ unit: 'date' });
});
