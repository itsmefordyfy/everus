import { newestFirst } from './summaries';
import type { MemorySummary, TimelineMilestone } from './types';

/** One row of the timeline list: a month heading, a memory or a milestone marker. */
export type TimelineRow<M extends TimelineMilestone = TimelineMilestone> =
  | { type: 'month'; key: string; /** `YYYY-MM` */ month: string; /** memories in that month */ count: number }
  | { type: 'memory'; key: string; memory: MemorySummary; /** The last row of its month: the rail stops under it. */ lastInMonth: boolean }
  | { type: 'milestone'; key: string; /** The milestone as given (a whole row, for its card). */ milestone: M; lastInMonth: boolean };

type Dated<M> = { kind: 'memory'; date: string; memory: MemorySummary } | { kind: 'milestone'; date: string; milestone: M };

const monthOf = (day: string) => day.slice(0, 7);

/**
 * The story newest first, in month sections: memories by the day they happened, milestones as markers on their own day
 * (a milestone sits above the memories of the same day: it names the day). Milestones after `today` aren't part of the
 * story yet and are left out.
 */
export function buildTimeline<M extends TimelineMilestone>(memories: readonly MemorySummary[], milestones: readonly M[], today: string): TimelineRow<M>[] {
  const items: Dated<M>[] = [
    ...[...memories].sort(newestFirst).map((memory): Dated<M> => ({ kind: 'memory', date: memory.happenedOn, memory })),
    ...milestones.filter((milestone) => milestone.date <= today).map((milestone): Dated<M> => ({ kind: 'milestone', date: milestone.date, milestone })),
  ];
  // Stable: memories keep their order among themselves; on the same day a milestone comes first.
  items.sort((a, b) => b.date.localeCompare(a.date) || (a.kind === b.kind ? 0 : a.kind === 'milestone' ? -1 : 1));

  const rows: TimelineRow<M>[] = [];
  let currentMonth: string | null = null;
  let heading: Extract<TimelineRow<M>, { type: 'month' }> | null = null;
  for (const item of items) {
    const month = monthOf(item.date);
    if (month !== currentMonth) {
      const last = rows[rows.length - 1];
      if (last && last.type !== 'month') last.lastInMonth = true;
      currentMonth = month;
      heading = { type: 'month', key: `month:${month}`, month, count: 0 };
      rows.push(heading);
    }
    if (item.kind === 'memory') {
      if (heading) heading.count += 1;
      rows.push({ type: 'memory', key: `memory:${item.memory.id}`, memory: item.memory, lastInMonth: false });
    } else {
      rows.push({ type: 'milestone', key: `milestone:${item.milestone.id}`, milestone: item.milestone, lastInMonth: false });
    }
  }
  const last = rows[rows.length - 1];
  if (last && last.type !== 'month') last.lastInMonth = true;
  return rows;
}

/** A row of the wide timeline: months and milestones as before, memories one or two to a row. */
export type TimelineBlock<M extends TimelineMilestone = TimelineMilestone> =
  | Exclude<TimelineRow<M>, { type: 'memory' }>
  | { type: 'pair'; key: string; memories: readonly MemorySummary[]; /** Its last memory ends the month: the rail stops under it. */ lastInMonth: boolean };

/**
 * For a wide screen (iPad, the open iPhone Duo): the memories of a month two to a row, newest first. A month heading or a
 * milestone keeps a row of its own and is never paired across, so the story still reads in date order.
 */
export function pairMemories<M extends TimelineMilestone>(rows: readonly TimelineRow<M>[]): TimelineBlock<M>[] {
  const blocks: TimelineBlock<M>[] = [];
  let open: Extract<TimelineBlock<M>, { type: 'pair' }> | null = null;
  let openMemories: MemorySummary[] = [];
  for (const row of rows) {
    if (row.type !== 'memory') {
      open = null;
      blocks.push(row);
      continue;
    }
    if (open && openMemories.length < 2) {
      openMemories.push(row.memory);
      open.lastInMonth = row.lastInMonth;
      if (openMemories.length === 2) open = null;
      continue;
    }
    openMemories = [row.memory];
    open = { type: 'pair', key: `pair:${row.key}`, memories: openMemories, lastInMonth: row.lastInMonth };
    blocks.push(open);
  }
  return blocks;
}

/** "2026-11" → its first day, for formatting a month heading. */
export const monthStart = (month: string) => `${month}-01`;
