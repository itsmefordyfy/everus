import { describe, expect, test } from '@jest/globals';

import { activeFilterCount, EMPTY_FILTER, isFiltering, matchesStoryFilter, monthsWithMemories, normalizeText, showsMilestone, withMonth, withYear, yearsWithMemories, type StoryFilter } from './filters';
import { milestone, summary } from './test-data';

const filter = (extra: Partial<StoryFilter>): StoryFilter => ({ ...EMPTY_FILTER, ...extra });

describe('normalizeText', () => {
  test('ignores case, accents and extra spaces', () => {
    expect(normalizeText('  Café   de   Flore ')).toBe('cafe de flore');
  });
});

describe('matchesStoryFilter', () => {
  const beach = summary('beach', '2025-07-12', { title: 'Beach day', caption: 'Sunset at La Union', placeName: 'San Juan' });

  test('matches every word in title, caption or place, in any order', () => {
    expect(matchesStoryFilter(beach, filter({ query: 'sunset beach' }))).toBe(true);
    expect(matchesStoryFilter(beach, filter({ query: 'san juan' }))).toBe(true);
    expect(matchesStoryFilter(beach, filter({ query: 'UNIÓN' }))).toBe(true);
    expect(matchesStoryFilter(beach, filter({ query: 'beach paris' }))).toBe(false);
  });

  test('an empty or blank search matches everything', () => {
    expect(matchesStoryFilter(beach, filter({ query: '   ' }))).toBe(true);
  });

  test('filters by year, and by month within that year', () => {
    expect(matchesStoryFilter(beach, filter({ year: 2025 }))).toBe(true);
    expect(matchesStoryFilter(beach, filter({ year: 2024 }))).toBe(false);
    expect(matchesStoryFilter(beach, filter({ year: 2025, month: 7 }))).toBe(true);
    expect(matchesStoryFilter(beach, filter({ year: 2025, month: 8 }))).toBe(false);
  });

  test('chips: photos, videos, favorites and with a place', () => {
    const video = summary('v', '2025-01-01', { photoCount: 0, videoCount: 1, isFavorite: true, placeName: '  ' });
    expect(matchesStoryFilter(video, filter({ chips: ['videos'] }))).toBe(true);
    expect(matchesStoryFilter(video, filter({ chips: ['photos'] }))).toBe(false);
    expect(matchesStoryFilter(video, filter({ chips: ['favorites'] }))).toBe(true);
    expect(matchesStoryFilter(video, filter({ chips: ['place'] }))).toBe(false);
    expect(matchesStoryFilter(beach, filter({ chips: ['place', 'photos'] }))).toBe(true);
  });
});

describe('milestones under a filter', () => {
  test('stay with a date filter, step aside for a search or a chip', () => {
    const anniversary = milestone('m', '2025-07-01');
    expect(showsMilestone(anniversary, EMPTY_FILTER)).toBe(true);
    expect(showsMilestone(anniversary, filter({ year: 2025, month: 7 }))).toBe(true);
    expect(showsMilestone(anniversary, filter({ year: 2026 }))).toBe(false);
    expect(showsMilestone(anniversary, filter({ query: 'beach' }))).toBe(false);
    expect(showsMilestone(anniversary, filter({ chips: ['favorites'] }))).toBe(false);
  });
});

describe('date chips', () => {
  const memories = [summary('a', '2026-11-01'), summary('b', '2024-02-10'), summary('c', '2026-03-05'), summary('d', '2026-11-09')];

  test('years newest first, months in calendar order', () => {
    expect(yearsWithMemories(memories)).toEqual([2026, 2024]);
    expect(monthsWithMemories(memories, 2026)).toEqual([3, 11]);
    expect(monthsWithMemories(memories, 2025)).toEqual([]);
  });

  test('picking the chosen year again clears it with its month', () => {
    const in2026 = withMonth(withYear(EMPTY_FILTER, 2026), 3);
    expect(in2026).toMatchObject({ year: 2026, month: 3 });
    expect(withYear(in2026, 2024)).toMatchObject({ year: 2024, month: null });
    expect(withYear(in2026, 2026)).toMatchObject({ year: null, month: null });
    expect(withMonth(in2026, 3)).toMatchObject({ year: 2026, month: null });
    expect(withMonth(EMPTY_FILTER, 3)).toBe(EMPTY_FILTER);
  });

  test('counts the filters that are on', () => {
    expect(activeFilterCount(filter({ year: 2026, month: 3, chips: ['videos'] }))).toBe(3);
    expect(isFiltering(EMPTY_FILTER)).toBe(false);
    expect(isFiltering(filter({ query: 'x' }))).toBe(true);
  });
});
