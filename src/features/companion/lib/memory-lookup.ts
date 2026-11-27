/**
 * "Can you pull up the photos from Boracay last year?": a request to find the couple's own memories, answered on the
 * phone from the saved story (title, caption, place, date), never sent to Gemini. Pure.
 */
import type { MemorySummary } from '@/features/story';

/** Lower case without accents or extra spaces (the same rule as the Story search; kept here so this stays free of React Native). */
function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export type MemoryLookup = {
  /** Words to find in a memory's title, caption or place. Empty: any memory. */
  query: string;
  year: number | null;
  /** 1–12. */
  month: number | null;
  /** Only memories that have photos / videos. */
  photos: boolean;
  videos: boolean;
};

const VERB = /\b(show|pull up|pull|find|get|see|look up|look for|search|bring up|open|display|fetch|give me|do we have|did we take|have we got|where are|where is)\b/;
const NOUN = /\b(photos?|pictures?|pics?|videos?|clips?|memor(?:y|ies)|moments?|album)\b/;

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const SHORT_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec'];

const STOP = new Set(
  `show me pull up find get see look for search bring open display fetch give can could you please would will some any all the a an of from in at on to our my us we do did have has had got where is are was were there with about and or that this these those it its i want like need data info information photo photos picture pictures pic pics video videos clip clips memory memories moment moments album trip trips last year month week ago any` 
    .split(/\s+/),
);

/** Whether a message asks to see saved memories, photos or videos (a lookup verb and a thing to look up). */
export function isLookupRequest(text: string): boolean {
  const t = normalizeText(text);
  return VERB.test(t) && NOUN.test(t);
}

/** What a lookup message asks for (the place or words, the year, the month, photos or videos only). */
export function parseLookup(text: string, now: Date): MemoryLookup {
  let t = normalizeText(text).replace(/[^\p{L}\p{N}\s]/gu, ' ');
  let year: number | null = null;
  let month: number | null = null;
  const thisYear = now.getFullYear();
  if (/\blast year\b/.test(t)) year = thisYear - 1;
  else if (/\bthis year\b/.test(t)) year = thisYear;
  const explicit = /\b(19|20)\d{2}\b/.exec(t);
  if (explicit) year = Number(explicit[0]);
  for (const [index, name] of MONTHS.entries()) {
    if (new RegExp(`\\b${name}\\b`).test(t)) month = index + 1;
  }
  if (month === null) {
    for (const short of SHORT_MONTHS) {
      // "may" and "mar" read as ordinary words too, so only a clear short month name counts.
      if (short === 'may' || short === 'mar') continue;
      if (new RegExp(`\\b${short}\\b`).test(t)) month = SHORT_MONTHS.indexOf(short) + 1 > 12 ? 9 : SHORT_MONTHS.indexOf(short) + 1;
    }
  }
  const photos = /\b(photos?|pictures?|pics?)\b/.test(t);
  const videos = /\b(videos?|clips?)\b/.test(t);
  t = t.replace(/\b(19|20)\d{2}\b/g, ' ');
  const words = t.split(/\s+/).filter((word) => word && !STOP.has(word) && !MONTHS.includes(word) && !SHORT_MONTHS.includes(word));
  return { query: words.join(' '), year, month, photos, videos };
}

const yearOf = (day: string) => Number(day.slice(0, 4));
const monthOf = (day: string) => Number(day.slice(5, 7));

/**
 * The saved memories that fit, newest first. All of the words must appear in the title, caption or place; when none
 * has them all, the ones with some of the words (most first) are offered instead.
 */
export function lookupMemories(memories: readonly MemorySummary[], lookup: MemoryLookup): MemorySummary[] {
  const inScope = memories.filter((memory) => {
    if (lookup.year !== null && yearOf(memory.happenedOn) !== lookup.year) return false;
    if (lookup.month !== null && monthOf(memory.happenedOn) !== lookup.month) return false;
    if (lookup.photos && !lookup.videos && memory.photoCount === 0) return false;
    if (lookup.videos && !lookup.photos && memory.videoCount === 0) return false;
    if (lookup.photos && lookup.videos && memory.photoCount + memory.videoCount === 0) return false;
    return true;
  });
  const words = normalizeText(lookup.query).split(' ').filter(Boolean);
  const newestFirst = (a: MemorySummary, b: MemorySummary) => (a.happenedOn < b.happenedOn ? 1 : a.happenedOn > b.happenedOn ? -1 : a.createdAt < b.createdAt ? 1 : -1);
  if (words.length === 0) return [...inScope].sort(newestFirst);
  const scored = inScope.map((memory) => {
    const haystack = normalizeText([memory.title, memory.caption ?? '', memory.placeName ?? ''].join(' '));
    return { memory, hits: words.filter((word) => haystack.includes(word)).length };
  });
  const all = scored.filter((entry) => entry.hits === words.length).map((entry) => entry.memory);
  if (all.length > 0) return all.sort(newestFirst);
  return scored
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits || newestFirst(a.memory, b.memory))
    .map((entry) => entry.memory);
}

/** A saved lookup reply: only the search, never the memories (they are looked up again when it is shown). */
export type StoredLookup = { lookup: MemoryLookup };

export const encodeLookup = (lookup: MemoryLookup): string => JSON.stringify({ v: 2, lookup });

export function decodeLookup(body: string): MemoryLookup | null {
  try {
    const value: unknown = JSON.parse(body);
    if (typeof value !== 'object' || value === null) return null;
    const { v, lookup } = value as { v?: unknown; lookup?: Record<string, unknown> };
    if (v !== 2 || typeof lookup !== 'object' || lookup === null) return null;
    const year = typeof lookup.year === 'number' && Number.isInteger(lookup.year) ? lookup.year : null;
    const month = typeof lookup.month === 'number' && lookup.month >= 1 && lookup.month <= 12 ? Math.trunc(lookup.month) : null;
    return { query: typeof lookup.query === 'string' ? lookup.query.slice(0, 120) : '', year, month, photos: lookup.photos === true, videos: lookup.videos === true };
  } catch {
    return null;
  }
}

/** A short phrase for what was searched: "Boracay, 2025". */
export function lookupLabel(lookup: MemoryLookup): string {
  const month = lookup.month !== null ? new Date(2000, lookup.month - 1, 1).toLocaleDateString('en', { month: 'long' }) : null;
  return [lookup.query.trim(), [month, lookup.year].filter((part) => part !== null).join(' ')].filter(Boolean).join(', ');
}
