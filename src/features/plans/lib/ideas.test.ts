import { describe, expect, test } from '@jest/globals';

import { DATE_IDEAS, IDEA_CATEGORIES } from '../content/date-ideas';
import { filterIdeas, ideaPlanId, inCategory, shuffleIdeas } from './ideas';

describe('the idea deck', () => {
  test('has at least 60 ideas with unique ids, each described with a budget and tags', () => {
    expect(DATE_IDEAS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(DATE_IDEAS.map((idea) => idea.id)).size).toBe(DATE_IDEAS.length);
    for (const idea of DATE_IDEAS) {
      expect(idea.title.trim()).not.toBe('');
      expect(idea.description.length).toBeGreaterThan(20);
      expect(['free', 'low', 'medium', 'high']).toContain(idea.budget);
      expect(idea.tags.length).toBeGreaterThan(0);
    }
  });

  test('every category has ideas', () => {
    for (const category of IDEA_CATEGORIES) expect(filterIdeas(DATE_IDEAS, { category, budget: 'any' }).length).toBeGreaterThanOrEqual(6);
  });
});

describe('filterIdeas', () => {
  const idea = DATE_IDEAS.find((item) => item.id === 'living-room-dance');

  test('a category takes its own ideas and tagged ones', () => {
    expect(idea && inCategory(idea, 'home')).toBe(true);
    expect(idea && inCategory(idea, 'distance')).toBe(true);
    expect(idea && inCategory(idea, 'adventure')).toBe(false);
  });

  test('Free lists every free idea, whatever its category', () => {
    const free = filterIdeas(DATE_IDEAS, { category: 'free', budget: 'any' });
    expect(free.length).toBeGreaterThan(0);
    expect(DATE_IDEAS.filter((item) => item.budget === 'free').every((item) => free.includes(item))).toBe(true);
  });

  test('a budget keeps ideas that cost at most that much', () => {
    const low = filterIdeas(DATE_IDEAS, { category: 'all', budget: 'low' });
    expect(low.every((item) => item.budget === 'free' || item.budget === 'low')).toBe(true);
    expect(filterIdeas(DATE_IDEAS, { category: 'all', budget: 'any' })).toHaveLength(DATE_IDEAS.length);
  });
});

describe('shuffleIdeas', () => {
  test('the same seed deals the same order; the deck keeps every idea', () => {
    const a = shuffleIdeas(DATE_IDEAS, 42);
    expect(shuffleIdeas(DATE_IDEAS, 42)).toEqual(a);
    expect(shuffleIdeas(DATE_IDEAS, 7)).not.toEqual(a);
    expect([...a].sort((x, y) => x.id.localeCompare(y.id))).toEqual([...DATE_IDEAS].sort((x, y) => x.id.localeCompare(y.id)));
  });

  test('a saved idea always gets the same plan id', () => {
    expect(ideaPlanId('fly-a-kite')).toBe('idea:fly-a-kite');
  });
});
