import { describe, expect, test } from '@jest/globals';

import { addDays, addMonths, daysBetween, isoWeek, localDay, nextAnniversary, nextYearly, togetherParts } from './dates';

/** Midday local time on a calendar day, so the phone's time zone never moves the day. */
const at = (day: string, hours = 12) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hours, 0, 0);
};

describe('localDay', () => {
  test('formats the phone-local calendar day', () => {
    expect(localDay(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    expect(localDay(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});

describe('daysBetween', () => {
  test('counts calendar days, negative when b is before a', () => {
    expect(daysBetween('2026-01-01', '2026-01-01')).toBe(0);
    expect(daysBetween('2026-01-01', '2026-01-31')).toBe(30);
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2);
    expect(daysBetween('2026-03-01', '2026-02-28')).toBe(-1);
  });

  test('ignores daylight-saving changes', () => {
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(daysBetween('2026-10-01', '2026-11-01')).toBe(31);
  });
});

describe('addDays / addMonths', () => {
  test('addDays crosses months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  test('month-end: Jan 31 + 1 month is the last day of February', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-01-31', 2)).toBe('2026-03-31');
    expect(addMonths('2026-08-31', 1)).toBe('2026-09-30');
  });
});

describe('togetherParts', () => {
  test('years, months and days on the calendar', () => {
    expect(togetherParts('2020-06-15', at('2026-11-22'))).toEqual({ years: 6, months: 5, days: 7, totalDays: daysBetween('2020-06-15', '2026-11-22') });
  });

  test('the first day counts as zero', () => {
    expect(togetherParts('2026-11-22', at('2026-11-22'))).toEqual({ years: 0, months: 0, days: 0, totalDays: 0 });
  });

  test('a start in the future reads as zero', () => {
    expect(togetherParts('2027-01-01', at('2026-11-22'))).toEqual({ years: 0, months: 0, days: 0, totalDays: 0 });
  });

  test('month-end start: Jan 31 to Feb 28 is one month', () => {
    expect(togetherParts('2026-01-31', at('2026-02-28'))).toEqual({ years: 0, months: 1, days: 0, totalDays: 28 });
    expect(togetherParts('2026-01-31', at('2026-03-01'))).toEqual({ years: 0, months: 1, days: 1, totalDays: 29 });
    expect(togetherParts('2026-01-31', at('2026-03-31'))).toEqual({ years: 0, months: 2, days: 0, totalDays: 59 });
  });

  test('a leap-day start is a full year on Feb 28 of a common year', () => {
    expect(togetherParts('2024-02-29', at('2025-02-28'))).toEqual({ years: 1, months: 0, days: 0, totalDays: 365 });
    expect(togetherParts('2024-02-29', at('2025-02-27'))).toEqual({ years: 0, months: 11, days: 29, totalDays: 364 });
    expect(togetherParts('2024-02-29', at('2028-02-29')).years).toBe(4);
  });

  test('just after midnight already counts the new day', () => {
    expect(togetherParts('2026-11-21', new Date(2026, 10, 22, 0, 1)).totalDays).toBe(1);
  });
});

describe('nextAnniversary', () => {
  test('today is the anniversary: inDays 0', () => {
    expect(nextAnniversary('2020-11-22', at('2026-11-22'))).toEqual({ date: '2026-11-22', years: 6, inDays: 0 });
  });

  test('later this year', () => {
    expect(nextAnniversary('2020-12-25', at('2026-11-22'))).toEqual({ date: '2026-12-25', years: 6, inDays: 33 });
  });

  test('already passed this year: next year', () => {
    expect(nextAnniversary('2020-06-15', at('2026-11-22'))).toEqual({ date: '2027-06-15', years: 7, inDays: daysBetween('2026-11-22', '2027-06-15') });
  });

  test('the start day itself is not an anniversary: the first one is a year later', () => {
    expect(nextAnniversary('2026-11-22', at('2026-11-22'))).toEqual({ date: '2027-11-22', years: 1, inDays: 365 });
    expect(nextAnniversary('2026-12-01', at('2026-11-22'))).toEqual({ date: '2027-12-01', years: 1, inDays: 374 });
  });

  test('leap-day anniversary falls on Feb 28', () => {
    expect(nextAnniversary('2024-02-29', at('2025-01-10'))).toEqual({ date: '2025-02-28', years: 1, inDays: 49 });
    expect(nextAnniversary('2024-02-29', at('2025-02-28'))).toEqual({ date: '2025-02-28', years: 1, inDays: 0 });
    expect(nextAnniversary('2024-02-29', at('2027-03-01')).date).toBe('2028-02-29');
  });
});

describe('nextYearly', () => {
  test('a birthday later this year, with the age turned', () => {
    expect(nextYearly('1995-12-01', at('2026-11-22'))).toEqual({ date: '2026-12-01', years: 31, inDays: 9 });
  });

  test('today counts', () => {
    expect(nextYearly('1995-11-22', at('2026-11-22'))).toEqual({ date: '2026-11-22', years: 31, inDays: 0 });
  });

  test('a date still ahead is itself, zero years', () => {
    expect(nextYearly('2027-05-01', at('2026-11-22'))).toEqual({ date: '2027-05-01', years: 0, inDays: daysBetween('2026-11-22', '2027-05-01') });
  });

  test('a Feb 29 birthday is kept on Feb 28 in a common year', () => {
    expect(nextYearly('2000-02-29', at('2026-02-01'))).toEqual({ date: '2026-02-28', years: 26, inDays: 27 });
  });
});

describe('isoWeek', () => {
  test('ISO week number with the ISO week-year', () => {
    expect(isoWeek(at('2026-11-22'))).toBe('2026-W47');
    expect(isoWeek(at('2021-01-03'))).toBe('2020-W53');
    expect(isoWeek(at('2024-12-30'))).toBe('2025-W01');
    expect(isoWeek(at('2026-01-05'))).toBe('2026-W02');
    expect(isoWeek(at('2026-01-01'))).toBe('2026-W01');
  });
});
