import { describe, expect, test } from '@jest/globals';

import { callWindow, clockIn, dayDifference, dayPartOf, deviceTimeZone, formatTimeIn, hoursAhead, isAwakeAt, isValidTimeZone } from './zones';

const MANILA = 'Asia/Manila'; // UTC+8, no daylight saving
const NEW_YORK = 'America/New_York'; // UTC-5 in January
const SYDNEY = 'Australia/Sydney';

describe('time zones', () => {
  test('knows a real zone from a made-up one', () => {
    expect(isValidTimeZone(MANILA)).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone(null)).toBe(false);
    expect(isValidTimeZone(8)).toBe(false);
  });

  test('the phone reports a usable zone (or nothing)', () => {
    const zone = deviceTimeZone();
    expect(zone === null || isValidTimeZone(zone)).toBe(true);
  });

  test('the wall clock in each zone', () => {
    const at = new Date('2026-01-15T14:05:00Z');
    expect(clockIn(MANILA, at)).toEqual({ hour: 22, minute: 5, day: '2026-01-15', minutesOfDay: 22 * 60 + 5 });
    expect(clockIn(NEW_YORK, at)).toEqual({ hour: 9, minute: 5, day: '2026-01-15', minutesOfDay: 9 * 60 + 5 });
  });

  test('midnight is hour 0, never 24', () => {
    expect(clockIn(MANILA, new Date('2026-01-15T16:00:00Z'))).toMatchObject({ hour: 0, minute: 0, day: '2026-01-16' });
  });

  test('formats the time of day', () => {
    expect(formatTimeIn(MANILA, new Date('2026-01-15T14:05:00Z'), 'en-US')).toMatch(/^10:05\sPM$/);
  });

  test('says when one of you is already on the next day', () => {
    const at = new Date('2026-01-15T14:00:00Z'); // 22:00 Manila, 09:00 New York
    expect(dayDifference(MANILA, NEW_YORK, at)).toBe(0);
    expect(dayDifference(MANILA, NEW_YORK, new Date('2026-01-15T17:00:00Z'))).toBe(1); // 01:00 Jan 16 in Manila, 12:00 Jan 15 in New York
    expect(dayDifference(NEW_YORK, MANILA, new Date('2026-01-15T17:00:00Z'))).toBe(-1);
  });

  test('counts the hours between two zones, across a date line too', () => {
    const at = new Date('2026-01-15T14:00:00Z');
    expect(hoursAhead(MANILA, NEW_YORK, at)).toBe(13);
    expect(hoursAhead(NEW_YORK, MANILA, at)).toBe(-13);
    expect(hoursAhead(SYDNEY, NEW_YORK, at)).toBe(16);
    expect(hoursAhead(MANILA, MANILA, at)).toBe(0);
  });

  test('awake from seven until eleven at night', () => {
    expect(isAwakeAt(6 * 60 + 59)).toBe(false);
    expect(isAwakeAt(7 * 60)).toBe(true);
    expect(isAwakeAt(22 * 60 + 59)).toBe(true);
    expect(isAwakeAt(23 * 60)).toBe(false);
  });

  test('the part of the day', () => {
    expect(dayPartOf(4)).toBe('night');
    expect(dayPartOf(5)).toBe('morning');
    expect(dayPartOf(12)).toBe('afternoon');
    expect(dayPartOf(17)).toBe('evening');
    expect(dayPartOf(21)).toBe('night');
    expect(dayPartOf(0)).toBe('night');
  });
});

describe('call window', () => {
  test('open now when both are awake, until the first goes to sleep', () => {
    const now = new Date('2026-01-15T14:00:00Z'); // 22:00 Manila, 09:00 New York
    const window = callWindow(MANILA, NEW_YORK, now);
    expect(window).not.toBeNull();
    expect(window?.openNow).toBe(true);
    expect(window?.start.toISOString()).toBe('2026-01-15T14:00:00.000Z');
    expect(window?.end.toISOString()).toBe('2026-01-15T15:00:00.000Z'); // Manila reaches 23:00
  });

  test('when one is asleep it points at the next time both are up', () => {
    const now = new Date('2026-01-15T20:00:00Z'); // 04:00 Manila (asleep), 15:00 New York
    const window = callWindow(MANILA, NEW_YORK, now);
    expect(window?.openNow).toBe(false);
    // Manila wakes at 07:00 on Jan 16, which is 23:00Z on Jan 15 (18:00 in New York).
    expect(window?.start.toISOString()).toBe('2026-01-15T23:00:00.000Z');
    // New York goes to sleep at 23:00 local = 04:00Z.
    expect(window?.end.toISOString()).toBe('2026-01-16T04:00:00.000Z');
  });

  test('the same zone is open all day', () => {
    const now = new Date('2026-01-15T14:00:00Z');
    expect(callWindow(MANILA, MANILA, now)?.openNow).toBe(true);
  });
});
