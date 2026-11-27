import { describe, expect, test } from '@jest/globals';

import { isMoodLevel, moodRange, moodRow, moodRuns, moodSeries, moodStats } from './moods';

describe('moodRow', () => {
  test('one row per day: the id is the date', () => {
    expect(moodRow('2026-11-22', 4)).toEqual({ id: '2026-11-22', date: '2026-11-22', mood: 4 });
  });

  test('a note is trimmed, an empty one cleared, and an absent one left as is', () => {
    expect(moodRow('2026-11-22', 3, '  tired but ok ')).toMatchObject({ note: 'tired but ok' });
    expect(moodRow('2026-11-22', 3, '   ')).toMatchObject({ note: null });
    expect('note' in moodRow('2026-11-22', 3)).toBe(false);
  });

  test('refuses a level outside 1–5', () => {
    expect(() => moodRow('2026-11-22', 6)).toThrow();
    expect(() => moodRow('2026-11-22', 0)).toThrow();
    expect(isMoodLevel(2.5)).toBe(false);
    expect(isMoodLevel(5)).toBe(true);
  });
});

describe('moodSeries', () => {
  test('30 days ending today, oldest first, with gaps as null', () => {
    const series = moodSeries(
      [
        { date: '2026-11-22', mood: 5 },
        { date: '2026-11-20', mood: 2 },
        { date: '2026-10-01', mood: 3 },
      ],
      '2026-11-22',
    );
    expect(series).toHaveLength(30);
    expect(series[0].date).toBe('2026-10-24');
    expect(series[29]).toEqual({ date: '2026-11-22', mood: 5 });
    expect(series[28]).toEqual({ date: '2026-11-21', mood: null });
    expect(series[27]).toEqual({ date: '2026-11-20', mood: 2 });
    expect(series.filter((point) => point.mood !== null)).toHaveLength(2);
  });

  test('crosses a month and a year end', () => {
    const series = moodSeries([{ date: '2025-12-31', mood: 4 }], '2026-01-02', 3);
    expect(series).toEqual([
      { date: '2025-12-31', mood: 4 },
      { date: '2026-01-01', mood: null },
      { date: '2026-01-02', mood: null },
    ]);
  });

  test('the range it reads matches the series', () => {
    expect(moodRange('2026-11-22')).toEqual({ from: '2026-10-24', to: '2026-11-22' });
  });
});

describe('moodRuns', () => {
  test('consecutive logged days form one line; a gap breaks it', () => {
    const series = moodSeries(
      [
        { date: '2026-11-01', mood: 3 },
        { date: '2026-11-02', mood: 4 },
        { date: '2026-11-04', mood: 2 },
      ],
      '2026-11-04',
      4,
    );
    expect(moodRuns(series)).toEqual([
      [
        { index: 0, mood: 3 },
        { index: 1, mood: 4 },
      ],
      [{ index: 3, mood: 2 }],
    ]);
  });
});

describe('moodStats', () => {
  test('counts logged days, averages them and finds the most common level', () => {
    const series = moodSeries(
      [
        { date: '2026-11-20', mood: 4 },
        { date: '2026-11-21', mood: 4 },
        { date: '2026-11-22', mood: 1 },
      ],
      '2026-11-22',
    );
    expect(moodStats(series)).toEqual({ logged: 3, average: 3, most: 4 });
  });

  test('nothing logged', () => {
    expect(moodStats(moodSeries([], '2026-11-22'))).toEqual({ logged: 0, average: null, most: null });
  });

  test('a tie goes to the brighter level', () => {
    const series = moodSeries(
      [
        { date: '2026-11-21', mood: 2 },
        { date: '2026-11-22', mood: 5 },
      ],
      '2026-11-22',
    );
    expect(moodStats(series).most).toBe(5);
  });
});
