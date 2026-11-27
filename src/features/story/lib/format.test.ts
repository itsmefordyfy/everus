import { describe, expect, test } from '@jest/globals';

import { formatDuration, pictureAspect } from './format';

describe('formatDuration', () => {
  test('minutes and seconds, hours when needed', () => {
    expect(formatDuration(23_400)).toBe('0:23');
    expect(formatDuration(62_000)).toBe('1:02');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
    expect(formatDuration(null)).toBe('');
    expect(formatDuration(0)).toBe('');
  });
});

describe('pictureAspect', () => {
  test('keeps the picture’s shape within bounds', () => {
    expect(pictureAspect(1600, 1200)).toBeCloseTo(4 / 3);
    expect(pictureAspect(4000, 1000)).toBe(1.6);
    expect(pictureAspect(1000, 4000)).toBe(0.8);
    expect(pictureAspect(null, 100)).toBeCloseTo(4 / 3);
    expect(pictureAspect(0, 0, { fallback: 1 })).toBe(1);
  });
});
