import { describe, expect, test } from '@jest/globals';

import { isoWeek } from '@/lib/dates';

import { EMPTY_CHECKIN, encodeCheckin, mondayOfIsoWeek, parseCheckin, validateCheckin } from './checkin';

describe('validateCheckin', () => {
  test('needs a mood and at least one line', () => {
    expect(validateCheckin(EMPTY_CHECKIN)).toEqual({ mood: 'required', appreciated: 'required' });
    expect(validateCheckin({ ...EMPTY_CHECKIN, mood: 4, hope: 'A walk' })).toEqual({});
  });

  test('a line that is too long', () => {
    expect(validateCheckin({ ...EMPTY_CHECKIN, mood: 3, need: 'x'.repeat(501) })).toEqual({ need: 'tooLong' });
  });
});

describe('encode and parse', () => {
  test('round-trips, trimming the lines', () => {
    expect(parseCheckin(encodeCheckin({ mood: 5, appreciated: ' Dinner ', need: '', hope: 'Rest' }))).toEqual({ mood: 5, appreciated: 'Dinner', need: '', hope: 'Rest' });
  });

  test('refuses anything without a valid mood', () => {
    expect(parseCheckin(JSON.stringify({ mood: 7 }))).toBeNull();
    expect(parseCheckin('{')).toBeNull();
    expect(parseCheckin(null)).toBeNull();
  });
});

describe('mondayOfIsoWeek', () => {
  test('the Monday each week starts on, across year ends', () => {
    expect(mondayOfIsoWeek('2026-W48')).toBe('2026-11-23');
    expect(mondayOfIsoWeek('2026-W01')).toBe('2025-12-29');
    expect(mondayOfIsoWeek('2020-W53')).toBe('2020-12-28');
    expect(mondayOfIsoWeek('nope')).toBeNull();
  });

  test('agrees with isoWeek for every day of a year', () => {
    for (let day = 0; day < 366; day += 1) {
      const date = new Date(2026, 0, 1 + day, 12);
      const monday = mondayOfIsoWeek(isoWeek(date));
      const [y, m, d] = (monday ?? '').split('-').map(Number);
      const diff = Math.round((date.getTime() - new Date(y, m - 1, d, 12).getTime()) / 86_400_000);
      expect(diff).toBeGreaterThanOrEqual(0);
      expect(diff).toBeLessThan(7);
    }
  });
});
