import type { MemorySummary, TimelineMilestone } from './types';

export type StoryChip = 'photos' | 'videos' | 'favorites' | 'place';

/** What the Story tab's search and filters ask for. */
export type StoryFilter = {
  /** Words to find in a memory's title, caption or place (all of them, any order). */
  query: string;
  year: number | null;
  /** 1–12; only with a year. */
  month: number | null;
  chips: readonly StoryChip[];
};

export const EMPTY_FILTER: StoryFilter = { query: '', year: null, month: null, chips: [] };

/** Lower case without accents or extra spaces, so "café" finds "Cafe" and "  Paris " finds "paris". */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const wordsOf = (query: string) => normalizeText(query).split(' ').filter(Boolean);

const yearOf = (day: string) => Number(day.slice(0, 4));
const monthNumberOf = (day: string) => Number(day.slice(5, 7));

function matchesDate(day: string, filter: StoryFilter): boolean {
  if (filter.year !== null && yearOf(day) !== filter.year) return false;
  if (filter.year !== null && filter.month !== null && monthNumberOf(day) !== filter.month) return false;
  return true;
}

export function matchesStoryFilter(memory: MemorySummary, filter: StoryFilter): boolean {
  if (!matchesDate(memory.happenedOn, filter)) return false;
  for (const chip of filter.chips) {
    if (chip === 'photos' && memory.photoCount === 0) return false;
    if (chip === 'videos' && memory.videoCount === 0) return false;
    if (chip === 'favorites' && !memory.isFavorite) return false;
    if (chip === 'place' && !memory.placeName?.trim()) return false;
  }
  const words = wordsOf(filter.query);
  if (words.length === 0) return true;
  const haystack = normalizeText([memory.title, memory.caption ?? '', memory.placeName ?? ''].join(' '));
  return words.every((word) => haystack.includes(word));
}

/**
 * Milestone markers stay on a timeline filtered only by date (they mark those days); a search or a chip is about
 * memories, so markers step aside then.
 */
export function showsMilestone(milestone: TimelineMilestone, filter: StoryFilter): boolean {
  if (wordsOf(filter.query).length > 0 || filter.chips.length > 0) return false;
  return matchesDate(milestone.date, filter);
}

/** How many filters are on (the search box not included): the number on the Filter button. */
export function activeFilterCount(filter: StoryFilter): number {
  return (filter.year !== null ? 1 : 0) + (filter.month !== null ? 1 : 0) + filter.chips.length;
}

export function isFiltering(filter: StoryFilter): boolean {
  return activeFilterCount(filter) > 0 || wordsOf(filter.query).length > 0;
}

/** The years that have memories, newest first (the year chips). */
export function yearsWithMemories(memories: readonly Pick<MemorySummary, 'happenedOn'>[]): number[] {
  return [...new Set(memories.map((memory) => yearOf(memory.happenedOn)))].sort((a, b) => b - a);
}

/** The months (1–12) of `year` that have memories, in calendar order (the month chips). */
export function monthsWithMemories(memories: readonly Pick<MemorySummary, 'happenedOn'>[], year: number): number[] {
  return [...new Set(memories.filter((memory) => yearOf(memory.happenedOn) === year).map((memory) => monthNumberOf(memory.happenedOn)))].sort((a, b) => a - b);
}

/** Picking a year again clears it (and its month); a new year drops the month it doesn't share. */
export function withYear(filter: StoryFilter, year: number): StoryFilter {
  return filter.year === year ? { ...filter, year: null, month: null } : { ...filter, year, month: null };
}

export function withMonth(filter: StoryFilter, month: number): StoryFilter {
  if (filter.year === null) return filter;
  return { ...filter, month: filter.month === month ? null : month };
}
