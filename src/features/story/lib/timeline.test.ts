import { describe, expect, test } from '@jest/globals';

import { milestone, summary } from './test-data';
import { buildTimeline, pairMemories } from './timeline';

const keys = (rows: ReturnType<typeof buildTimeline>) => rows.map((row) => row.key);

describe('buildTimeline', () => {
  test('groups memories by month, newest first', () => {
    const rows = buildTimeline([summary('a', '2026-03-02'), summary('b', '2026-11-20'), summary('c', '2026-11-03')], [], '2026-11-22');
    expect(keys(rows)).toEqual(['month:2026-11', 'memory:b', 'memory:c', 'month:2026-03', 'memory:a']);
    expect(rows[0]).toMatchObject({ type: 'month', count: 2 });
    expect(rows[3]).toMatchObject({ type: 'month', count: 1 });
  });

  test('puts milestones inline on their date, above memories of the same day', () => {
    const rows = buildTimeline([summary('a', '2025-02-14'), summary('b', '2025-02-20')], [milestone('first-date', '2025-02-14')], '2026-11-22');
    expect(keys(rows)).toEqual(['month:2025-02', 'memory:b', 'milestone:first-date', 'memory:a']);
    // A milestone is a marker, not a memory: the heading counts memories only.
    expect(rows[0]).toMatchObject({ count: 2 });
  });

  test('gives a milestone its own month when no memory shares it', () => {
    const rows = buildTimeline([summary('a', '2026-05-01')], [milestone('m', '2024-12-25')], '2026-11-22');
    expect(keys(rows)).toEqual(['month:2026-05', 'memory:a', 'month:2024-12', 'milestone:m']);
    expect(rows[2]).toMatchObject({ count: 0 });
  });

  test('leaves out milestones that have not happened yet', () => {
    const rows = buildTimeline([], [milestone('past', '2026-11-22'), milestone('future', '2026-11-23')], '2026-11-22');
    expect(keys(rows)).toEqual(['month:2026-11', 'milestone:past']);
  });

  test('keeps the later-added memory first within a day', () => {
    const early = summary('early', '2026-01-01', { createdAt: '2026-01-01T08:00:00.000Z' });
    const late = summary('late', '2026-01-01', { createdAt: '2026-01-02T08:00:00.000Z' });
    expect(keys(buildTimeline([early, late], [], '2026-11-22'))).toEqual(['month:2026-01', 'memory:late', 'memory:early']);
  });

  test('marks the last row of each month so the rail can stop there', () => {
    const rows = buildTimeline([summary('a', '2026-11-20'), summary('b', '2026-11-03'), summary('c', '2026-10-01')], [], '2026-11-22');
    const flags = rows.flatMap((row) => (row.type === 'month' ? [] : [[row.key, row.lastInMonth]]));
    expect(flags).toEqual([
      ['memory:a', false],
      ['memory:b', true],
      ['memory:c', true],
    ]);
  });

  test('is empty for an empty story', () => {
    expect(buildTimeline([], [], '2026-11-22')).toEqual([]);
  });
});

describe('pairMemories', () => {
  const blockKeys = (blocks: ReturnType<typeof pairMemories>) =>
    blocks.map((block) => (block.type === 'pair' ? `pair:${block.memories.map((memory) => memory.id).join('+')}` : block.key));

  test('puts the memories of a month two to a row, newest first', () => {
    const rows = buildTimeline([summary('a', '2026-11-20'), summary('b', '2026-11-10'), summary('c', '2026-11-03')], [], '2026-11-22');
    expect(blockKeys(pairMemories(rows))).toEqual(['month:2026-11', 'pair:a+b', 'pair:c']);
  });

  test('never pairs across a month or a milestone, which keep rows of their own', () => {
    const rows = buildTimeline(
      [summary('a', '2026-11-20'), summary('b', '2026-11-10'), summary('c', '2026-11-03'), summary('d', '2026-10-30')],
      [milestone('m', '2026-11-10')],
      '2026-11-22',
    );
    expect(blockKeys(pairMemories(rows))).toEqual(['month:2026-11', 'pair:a', 'milestone:m', 'pair:b+c', 'month:2026-10', 'pair:d']);
  });

  test('a pair ends its month when its last memory does, so the rail stops there', () => {
    const blocks = pairMemories(buildTimeline([summary('a', '2026-11-20'), summary('b', '2026-11-10'), summary('c', '2026-10-01')], [], '2026-11-22'));
    expect(blocks.filter((block) => block.type === 'pair').map((block) => block.lastInMonth)).toEqual([true, true]);
  });

  test('keys a pair by its first memory', () => {
    const blocks = pairMemories(buildTimeline([summary('a', '2026-11-20'), summary('b', '2026-11-10')], [], '2026-11-22'));
    expect(blocks[1]).toMatchObject({ type: 'pair', key: 'pair:memory:a' });
  });
});
