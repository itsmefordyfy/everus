import { describe, expect, test } from '@jest/globals';

import type { AlbumRow, MemoryRow } from '@/db/schema';

import { nextAlbumPosition, reorderedPositions, summarizeAlbums, summarizeMemories, type MediaForSummary } from './summaries';
import { summary } from './test-data';

const memoryRow = (id: string, happenedOn: string, extra: Partial<MemoryRow> = {}): MemoryRow => ({
  id,
  created_by: null,
  shared: 1,
  title: id,
  caption: null,
  happened_on: happenedOn,
  place_name: null,
  lat: null,
  lng: null,
  who: null,
  is_favorite: 0,
  milestone_id: null,
  created_at: `${happenedOn}T10:00:00.000Z`,
  updated_at: `${happenedOn}T10:00:00.000Z`,
  updated_by: 'memory-writer',
  deleted_at: null,
  ...extra,
});

const media = (id: string, memoryId: string, position: number, extra: Partial<MediaForSummary> = {}): MediaForSummary => ({
  id,
  memory_id: memoryId,
  kind: 'photo',
  uri: `documents://memories/${id}.jpg`,
  thumb_uri: null,
  width: 1600,
  height: 1200,
  duration_ms: null,
  position,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_by: 'photo-writer',
  ...extra,
});

describe('summarizeMemories', () => {
  test('covers with the first item by position, counts photos and videos, newest first', () => {
    const result = summarizeMemories(
      [memoryRow('old', '2025-01-01'), memoryRow('new', '2026-01-01', { is_favorite: 1 })],
      [media('p2', 'new', 1), media('v1', 'new', 0, { kind: 'video', duration_ms: 5000 }), media('p3', 'new', 2), media('orphan', 'deleted', 0)],
    );
    expect(result.map((memory) => memory.id)).toEqual(['new', 'old']);
    expect(result[0]).toMatchObject({ isFavorite: true, photoCount: 2, videoCount: 1, cover: { mediaId: 'v1', kind: 'video', durationMs: 5000 } });
    expect(result[1]).toMatchObject({ cover: null, photoCount: 0, videoCount: 0 });
  });

  test('who added it: the writer of the oldest item, else the memory’s writer', () => {
    const result = summarizeMemories(
      [memoryRow('a', '2026-01-01'), memoryRow('b', '2026-01-02')],
      [media('p1', 'a', 0, { created_at: '2026-02-01T00:00:00.000Z', updated_by: 'later' }), media('p2', 'a', 1, { created_at: '2026-01-01T00:00:00.000Z', updated_by: 'first' })],
    );
    expect(result.find((memory) => memory.id === 'a')?.addedBy).toBe('first');
    expect(result.find((memory) => memory.id === 'b')?.addedBy).toBe('memory-writer');
  });

  test('who added it: the memory’s creator when it names one, whoever edited it last', () => {
    const result = summarizeMemories(
      [memoryRow('a', '2026-01-01', { created_by: 'creator', updated_by: 'editor' })],
      [media('p1', 'a', 0, { updated_by: 'photo-adder' })],
    );
    expect(result[0]?.addedBy).toBe('creator');
  });
});

describe('summarizeAlbums', () => {
  const album = (id: string, position: number, cover: string | null = null): AlbumRow => ({ id, title: id, cover_memory_id: cover, position, shared: 1, created_by: null, created_at: '', updated_at: '', updated_by: null, deleted_at: null });
  const memories = [summary('m1', '2026-01-01'), summary('m2', '2026-02-01', { cover: null, photoCount: 0 }), summary('m3', '2025-01-01')];

  test('orders albums, counts live memories and picks the newest with a picture as cover', () => {
    const result = summarizeAlbums(
      [album('b', 1), album('a', 0)],
      [
        { album_id: 'a', memory_id: 'm2' },
        { album_id: 'a', memory_id: 'm1' },
        { album_id: 'a', memory_id: 'gone' },
        { album_id: 'a', memory_id: 'm1' },
      ],
      memories,
    );
    expect(result.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(result[0]).toMatchObject({ count: 2, memoryIds: ['m2', 'm1'], coverMemoryId: 'm1' });
    expect(result[1]).toMatchObject({ count: 0, cover: null, coverMemoryId: null });
  });

  test('keeps the chosen cover while it is in the album', () => {
    const links = [
      { album_id: 'a', memory_id: 'm1' },
      { album_id: 'a', memory_id: 'm3' },
    ];
    expect(summarizeAlbums([album('a', 0, 'm3')], links, memories)[0].coverMemoryId).toBe('m3');
    expect(summarizeAlbums([album('a', 0, 'not-in-it')], links, memories)[0].coverMemoryId).toBe('m1');
  });
});

describe('album order', () => {
  test('writes positions only for albums that moved', () => {
    const current = [
      { id: 'a', position: 0 },
      { id: 'b', position: 1 },
      { id: 'c', position: 2 },
    ];
    expect(reorderedPositions(['a', 'c', 'b'], current)).toEqual([
      { id: 'c', position: 1 },
      { id: 'b', position: 2 },
    ]);
    expect(nextAlbumPosition(current)).toBe(3);
    expect(nextAlbumPosition([])).toBe(0);
  });
});
