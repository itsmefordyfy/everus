import type { DateIdea, IdeaBudget, IdeaCategory } from '../content/date-ideas';

/** The deck's filters and shuffle. Pure, so the same seed always deals the same order. */

export type IdeaFilter = { category: IdeaCategory | 'all'; budget: IdeaBudget | 'any' };

const BUDGET_RANK: Record<IdeaBudget, number> = { free: 0, low: 1, medium: 2, high: 3 };

/** Whether an idea belongs under a category: its own, a tag naming it, or (for Free) a free budget. */
export function inCategory(idea: DateIdea, category: IdeaCategory | 'all'): boolean {
  if (category === 'all') return true;
  if (idea.category === category || idea.tags.includes(category)) return true;
  return category === 'free' && idea.budget === 'free';
}

/** Ideas in the category, costing at most `budget` (a budget filter of "low" keeps free and low ones). */
export function filterIdeas(ideas: readonly DateIdea[], filter: IdeaFilter): DateIdea[] {
  return ideas.filter((idea) => inCategory(idea, filter.category) && (filter.budget === 'any' || BUDGET_RANK[idea.budget] <= BUDGET_RANK[filter.budget]));
}

/** A small seeded generator (mulberry32): the deck's order survives a re-render, a new seed deals again. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The ideas in a shuffled order decided by `seed` (Fisher–Yates); the input is left as it was. */
export function shuffleIdeas<T>(ideas: readonly T[], seed: number): T[] {
  const next = random(seed);
  const result = [...ideas];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(next() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

/** The plan id a saved idea gets: one per idea, so saving twice (or by both of you) keeps one row. */
export function ideaPlanId(ideaId: string): string {
  return `idea:${ideaId}`;
}
