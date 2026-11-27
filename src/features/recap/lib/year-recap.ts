import type { MilestoneKind } from '@/db/schema';
import { addMonths, daysBetween, localDay } from '@/lib/dates';

import { RECAP_STRINGS } from '../strings';

/**
 * The Year in Love recap, built from what the couple already has on this phone for one calendar year (the phone's own
 * time zone). Pure: it counts and picks, it never invents. It is fed counts and titles only: no note bodies, no
 * journal or mood rows (those are private to one phone) and nothing marked "Only me" (so both phones tell the same
 * story).
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_HIGHLIGHTS = 6;
const MAX_PLACES = 5;
/** Fewer items than this in the whole year reads as a small story, kindly. */
const SPARSE_BELOW = 5;

export type RecapMemoryCover = { mediaId: string; kind: 'photo' | 'video'; uri: string | null; thumbUri: string | null };

export type RecapMemory = {
  id: string;
  title: string;
  /** `YYYY-MM-DD`. */
  happenedOn: string;
  placeName: string | null;
  isFavorite: boolean;
  /** "Only me" memories are left out of the recap. */
  isPrivate: boolean;
  photoCount: number;
  videoCount: number;
  createdAt: string;
  cover: RecapMemoryCover | null;
};

export type RecapMilestone = { id: string; title: string; date: string; kind: MilestoneKind; repeatsYearly: boolean; isPrivate: boolean };

/** A note's kind and direction and when it reached its reader: never its words. `kind: 'pulse'` is a heart. */
export type RecapNote = { kind: string; sentByMe: boolean; /** ISO timestamp it was delivered (its `deliver_at`, else when it was written). */ at: string };

export type RecapAnswer = { gate: string; memberId: string };

export type RecapInput = {
  startDate: string | null;
  memories: readonly RecapMemory[];
  milestones: readonly RecapMilestone[];
  notes: readonly RecapNote[];
  /** Daily-question answers (`kind = 'daily'`), both people's. */
  answers: readonly RecapAnswer[];
};

export type RecapHighlight = { id: string; title: string; date: string; placeName: string | null; cover: RecapMemoryCover };
export type RecapMemoryRef = { id: string; title: string; date: string };
export type RecapMilestoneItem = { id: string; title: string; date: string; kind: MilestoneKind; /** Years it marks (0: the first time, or a one-off). */ years: number };
export type RecapStat = { key: 'memories' | 'photos' | 'notes' | 'hearts' | 'questions' | 'milestones'; value: number; label: string };

export type YearRecap = {
  year: number;
  hasData: boolean;
  /** Something to tell, but only a little. */
  sparse: boolean;
  headline: string;
  memories: { count: number; photos: number; videos: number; favourites: number; first: RecapMemoryRef | null; last: RecapMemoryRef | null; busiestMonth: { month: number; count: number } | null; byMonth: number[] };
  places: string[];
  placeCount: number;
  highlights: RecapHighlight[];
  milestones: RecapMilestoneItem[];
  notes: { sent: number; received: number; total: number };
  hearts: { sent: number; received: number; total: number };
  questionsTogether: number;
  /** Days together at the end of the year (today for the current year), or null before the start date / with none. */
  daysTogether: { days: number; endsOn: string; isNow: boolean } | null;
  stats: RecapStat[];
  closing: string;
};

const yearOf = (day: string) => Number(day.slice(0, 4));

/** The phone-local calendar day of an ISO timestamp, or null when it isn't a date. */
export function localDayOfIso(iso: string): string | null {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? localDay(new Date(ms)) : null;
}

/** The day a milestone falls in `year` (a yearly one returns each year from its first; Feb 29 lands on Feb 28 in a common year), or null. */
export function milestoneOccurrenceIn(milestone: Pick<RecapMilestone, 'date' | 'repeatsYearly'>, year: number): { date: string; years: number } | null {
  if (!DAY.test(milestone.date)) return null;
  const origin = yearOf(milestone.date);
  if (!milestone.repeatsYearly) return origin === year ? { date: milestone.date, years: 0 } : null;
  if (year < origin) return null;
  const years = year - origin;
  return { date: addMonths(milestone.date, years * 12), years };
}

function pickHighlights(memories: readonly RecapMemory[]): RecapHighlight[] {
  const withPhoto = memories.filter((memory): memory is RecapMemory & { cover: RecapMemoryCover } => !!memory.cover && memory.photoCount + memory.videoCount > 0);
  // Favourites first, then the memories with the most pictures, then the earliest; shown oldest first like a story.
  const chosen = [...withPhoto]
    .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || b.photoCount + b.videoCount - (a.photoCount + a.videoCount) || a.happenedOn.localeCompare(b.happenedOn) || a.id.localeCompare(b.id))
    .slice(0, MAX_HIGHLIGHTS);
  return chosen
    .sort((a, b) => a.happenedOn.localeCompare(b.happenedOn) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .map((memory) => ({ id: memory.id, title: memory.title, date: memory.happenedOn, placeName: memory.placeName?.trim() || null, cover: memory.cover }));
}

function placesOf(memories: readonly RecapMemory[]): { places: string[]; count: number } {
  const seen = new Map<string, { name: string; count: number }>();
  for (const memory of memories) {
    const name = memory.placeName?.trim();
    if (!name) continue;
    const key = name.toLocaleLowerCase('en-US');
    const known = seen.get(key);
    if (known) known.count += 1;
    else seen.set(key, { name, count: 1 });
  }
  const ranked = [...seen.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { places: ranked.slice(0, MAX_PLACES).map((place) => place.name), count: ranked.length };
}

function headlineFor(year: number, counts: { memories: number; milestones: number; closeness: number }): string {
  const S = RECAP_STRINGS.headline;
  if (counts.memories > 0) return S.memories(year, counts.memories);
  if (counts.milestones > 0) return S.milestones(year, counts.milestones);
  if (counts.closeness > 0) return S.closeness(year);
  return S.empty(year);
}

/**
 * The recap of calendar `year`. `now` is the phone's clock: a note that hasn't reached its reader yet and a milestone
 * that hasn't come yet don't count, and days together stop at today for the current year.
 */
export function buildYearRecap(input: RecapInput, year: number, now: Date = new Date()): YearRecap {
  const today = localDay(now);

  const memories = input.memories.filter((memory) => !memory.isPrivate && DAY.test(memory.happenedOn) && yearOf(memory.happenedOn) === year);
  const byDate = [...memories].sort((a, b) => a.happenedOn.localeCompare(b.happenedOn) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const ref = (memory: RecapMemory | undefined): RecapMemoryRef | null => (memory ? { id: memory.id, title: memory.title, date: memory.happenedOn } : null);
  const byMonth = Array.from({ length: 12 }, () => 0);
  for (const memory of memories) byMonth[Number(memory.happenedOn.slice(5, 7)) - 1] += 1;
  const peak = Math.max(0, ...byMonth);
  const busiest = peak > 0 ? { month: byMonth.indexOf(peak) + 1, count: peak } : null;
  const { places, count: placeCount } = placesOf(memories);

  const milestones: RecapMilestoneItem[] = [];
  for (const milestone of input.milestones) {
    if (milestone.isPrivate) continue;
    const hit = milestoneOccurrenceIn(milestone, year);
    if (hit && hit.date <= today) milestones.push({ id: milestone.id, title: milestone.title, date: hit.date, kind: milestone.kind, years: hit.years });
  }
  // The couple's own anniversary, when they haven't kept it as a milestone that day.
  if (input.startDate && DAY.test(input.startDate) && year > yearOf(input.startDate)) {
    const date = addMonths(input.startDate, (year - yearOf(input.startDate)) * 12);
    if (date <= today && !milestones.some((item) => item.date === date && (item.kind === 'anniversary' || item.kind === 'first_date'))) {
      milestones.push({ id: `anniversary:${year}`, title: RECAP_STRINGS.milestones.anniversary, date, kind: 'anniversary', years: year - yearOf(input.startDate) });
    }
  }
  milestones.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));

  const notes = { sent: 0, received: 0, total: 0 };
  const hearts = { sent: 0, received: 0, total: 0 };
  for (const note of input.notes) {
    const day = localDayOfIso(note.at);
    // On its way (a later delivery time) isn't a note exchanged yet.
    if (!day || day > today || yearOf(day) !== year) continue;
    const bucket = note.kind === 'pulse' ? hearts : notes;
    bucket[note.sentByMe ? 'sent' : 'received'] += 1;
    bucket.total += 1;
  }

  // A daily question counts as answered together once both of them have an answer for its day.
  const answered = new Map<string, Set<string>>();
  for (const answer of input.answers) {
    const day = /^daily:(\d{4}-\d{2}-\d{2})$/.exec(answer.gate)?.[1];
    if (!day || yearOf(day) !== year) continue;
    const members = answered.get(day) ?? new Set<string>();
    members.add(answer.memberId);
    answered.set(day, members);
  }
  const questionsTogether = [...answered.values()].filter((members) => members.size >= 2).length;

  const endsOn = `${year}-12-31` < today ? `${year}-12-31` : today;
  const daysTogether = input.startDate && DAY.test(input.startDate) && input.startDate <= endsOn ? { days: daysBetween(input.startDate, endsOn), endsOn, isNow: endsOn === today } : null;

  const photos = memories.reduce((sum, memory) => sum + memory.photoCount, 0);
  const videos = memories.reduce((sum, memory) => sum + memory.videoCount, 0);
  const closeness = notes.total + hearts.total + questionsTogether;
  // The couple's own anniversary is derived, not something they kept: it never makes a quiet year look like it has a story.
  const keptMilestones = milestones.filter((item) => !item.id.startsWith('anniversary:')).length;
  const items = memories.length + keptMilestones + closeness;
  const S = RECAP_STRINGS.stats;
  const stats: RecapStat[] = (
    [
      { key: 'memories', value: memories.length, label: S.memories(memories.length) },
      { key: 'photos', value: photos, label: S.photos(photos) },
      { key: 'milestones', value: milestones.length, label: S.milestones(milestones.length) },
      { key: 'notes', value: notes.total, label: S.notes(notes.total) },
      { key: 'hearts', value: hearts.sent, label: S.hearts(hearts.sent) },
      { key: 'questions', value: questionsTogether, label: S.questions(questionsTogether) },
    ] satisfies RecapStat[]
  ).filter((stat) => stat.value > 0);

  return {
    year,
    hasData: items > 0,
    sparse: items > 0 && items < SPARSE_BELOW,
    headline: headlineFor(year, { memories: memories.length, milestones: keptMilestones, closeness }),
    memories: {
      count: memories.length,
      photos,
      videos,
      favourites: memories.filter((memory) => memory.isFavorite).length,
      first: ref(byDate[0]),
      last: byDate.length > 1 ? ref(byDate[byDate.length - 1]) : null,
      busiestMonth: busiest,
      byMonth,
    },
    places,
    placeCount,
    highlights: pickHighlights(memories),
    milestones,
    notes,
    hearts,
    questionsTogether,
    daysTogether,
    stats,
    closing: RECAP_STRINGS.closing(year),
  };
}

/**
 * The years the picker offers, newest first: every year that has something to tell, plus the current year (the
 * default, which shows the kind empty state when it has nothing yet).
 */
export function recapYears(input: RecapInput, now: Date = new Date()): number[] {
  const current = now.getFullYear();
  const found: number[] = [];
  for (const memory of input.memories) if (DAY.test(memory.happenedOn)) found.push(yearOf(memory.happenedOn));
  for (const milestone of input.milestones) if (DAY.test(milestone.date)) found.push(yearOf(milestone.date));
  for (const note of input.notes) {
    const day = localDayOfIso(note.at);
    if (day) found.push(yearOf(day));
  }
  for (const answer of input.answers) {
    const day = /^daily:(\d{4}-\d{2}-\d{2})$/.exec(answer.gate)?.[1];
    if (day) found.push(yearOf(day));
  }
  const first = Math.min(current, ...found);
  const years: number[] = [];
  for (let year = current; year >= first; year -= 1) {
    if (year === current || buildYearRecap(input, year, now).hasData) years.push(year);
  }
  return years;
}
