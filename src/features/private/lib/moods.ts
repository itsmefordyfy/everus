import type { IconName } from '@/components/ui/icon';
import { addDays } from '@/lib/dates';

/** 1 heavy … 5 bright: a day's weather rather than a face, so it stays calm (the brief: not emoji overload). */
export type MoodLevel = 1 | 2 | 3 | 4 | 5;

export const MOOD_LEVELS: readonly { level: MoodLevel; icon: IconName }[] = [
  { level: 1, icon: 'cloud-rain' },
  { level: 2, icon: 'cloud-drizzle' },
  { level: 3, icon: 'cloud' },
  { level: 4, icon: 'cloud-sun' },
  { level: 5, icon: 'sun' },
];

export const MOOD_CHART_DAYS = 30;

export function isMoodLevel(value: unknown): value is MoodLevel {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function moodIcon(level: MoodLevel): IconName {
  return MOOD_LEVELS[level - 1].icon;
}

/**
 * The `moods` row for a day. Its id is the date, so checking in twice on one day updates the same row. A note left
 * out (`undefined`) keeps the saved one; an empty one clears it.
 */
export function moodRow(date: string, mood: number, note?: string | null): { id: string; date: string; mood: MoodLevel; note?: string | null } {
  if (!isMoodLevel(mood)) throw new Error(`A mood is 1 to 5, not ${mood}`);
  const row: { id: string; date: string; mood: MoodLevel; note?: string | null } = { id: date, date, mood };
  if (note !== undefined) row.note = note?.trim() ? note.trim() : null;
  return row;
}

/** The days the chart reads, today included. */
export function moodRange(today: string, days = MOOD_CHART_DAYS): { from: string; to: string } {
  return { from: addDays(today, -(days - 1)), to: today };
}

export type MoodPoint = { date: string; mood: MoodLevel | null };

/** One point per day ending today, oldest first; a day without a check is null. */
export function moodSeries(moods: readonly { date: string; mood: number }[], today: string, days = MOOD_CHART_DAYS): MoodPoint[] {
  const byDate = new Map<string, MoodLevel>();
  for (const row of moods) if (isMoodLevel(row.mood)) byDate.set(row.date, row.mood);
  const { from } = moodRange(today, days);
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(from, index);
    return { date, mood: byDate.get(date) ?? null };
  });
}

/** Runs of consecutive logged days: each is drawn as one line, and a day without a check breaks it. */
export function moodRuns(series: readonly MoodPoint[]): { index: number; mood: MoodLevel }[][] {
  const runs: { index: number; mood: MoodLevel }[][] = [];
  let current: { index: number; mood: MoodLevel }[] = [];
  series.forEach((point, index) => {
    if (point.mood === null) {
      if (current.length) runs.push(current);
      current = [];
    } else current.push({ index, mood: point.mood });
  });
  if (current.length) runs.push(current);
  return runs;
}

export type MoodStats = { logged: number; average: number | null; most: MoodLevel | null };

/** For the chart's summary and its screen-reader text. A tie for "most often" goes to the brighter level. */
export function moodStats(series: readonly MoodPoint[]): MoodStats {
  const levels = series.map((point) => point.mood).filter((mood): mood is MoodLevel => mood !== null);
  if (!levels.length) return { logged: 0, average: null, most: null };
  const counts = new Map<MoodLevel, number>();
  for (const level of levels) counts.set(level, (counts.get(level) ?? 0) + 1);
  let most: MoodLevel = levels[0];
  for (const [level, count] of counts) {
    const best = counts.get(most) ?? 0;
    if (count > best || (count === best && level > most)) most = level;
  }
  const average = Math.round((levels.reduce((sum, level) => sum + level, 0) / levels.length) * 10) / 10;
  return { logged: levels.length, average, most };
}
