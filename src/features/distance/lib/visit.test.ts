import { describe, expect, test } from '@jest/globals';

import { daysApart, journeyFraction, visitCountdown } from './visit';

const TODAY = '2026-03-10';

describe('visit countdown', () => {
  test('nothing set', () => {
    expect(visitCountdown(null, TODAY)).toEqual({ state: 'none' });
  });

  test('days, split into weeks and days', () => {
    expect(visitCountdown('2026-03-11', TODAY)).toEqual({ state: 'upcoming', days: 1, weeks: 0, extraDays: 1 });
    expect(visitCountdown('2026-03-24', TODAY)).toEqual({ state: 'upcoming', days: 14, weeks: 2, extraDays: 0 });
    expect(visitCountdown('2026-04-02', TODAY)).toEqual({ state: 'upcoming', days: 23, weeks: 3, extraDays: 2 });
  });

  test('the day itself', () => {
    expect(visitCountdown(TODAY, TODAY)).toEqual({ state: 'today' });
  });

  test('a day that has passed', () => {
    expect(visitCountdown('2026-03-07', TODAY)).toEqual({ state: 'past', daysAgo: 3 });
  });

  test('counts across a month and a leap day', () => {
    expect(visitCountdown('2028-03-01', '2028-02-27')).toEqual({ state: 'upcoming', days: 3, weeks: 0, extraDays: 3 });
  });
});

describe('days apart', () => {
  test('since they last met', () => {
    expect(daysApart('2026-02-10', TODAY)).toBe(28);
    expect(daysApart(TODAY, TODAY)).toBe(0);
  });

  test('not set, or set in the future, is never negative', () => {
    expect(daysApart(null, TODAY)).toBeNull();
    expect(daysApart('2026-03-20', TODAY)).toBe(0);
  });
});

describe('the way back to each other', () => {
  test('a fraction between parting and meeting', () => {
    expect(journeyFraction('2026-03-01', '2026-03-21', '2026-03-01')).toBe(0);
    expect(journeyFraction('2026-03-01', '2026-03-21', '2026-03-11')).toBe(0.5);
    expect(journeyFraction('2026-03-01', '2026-03-21', '2026-03-21')).toBe(1);
  });

  test('held between 0 and 1', () => {
    expect(journeyFraction('2026-03-01', '2026-03-21', '2026-02-20')).toBe(0);
    expect(journeyFraction('2026-03-01', '2026-03-21', '2026-04-20')).toBe(1);
  });

  test('null without both days, or when the visit is not after the parting', () => {
    expect(journeyFraction(null, '2026-03-21', TODAY)).toBeNull();
    expect(journeyFraction('2026-03-01', null, TODAY)).toBeNull();
    expect(journeyFraction('2026-03-21', '2026-03-21', TODAY)).toBeNull();
    expect(journeyFraction('2026-03-21', '2026-03-01', TODAY)).toBeNull();
  });
});
