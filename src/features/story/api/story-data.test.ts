import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRow } from '@/db/write';
import { myMemberId } from '@/lib/member';

import { emptyDraft, planMemorySave, type DraftMedia, type MemoryDraft } from '../lib/memory-form';
import {
  addToAlbum,
  createAlbum,
  deleteAlbum,
  deleteMemory,
  readAlbumDetail,
  readAlbumSummaries,
  readMemoryAlbumIds,
  readMemoryDetail,
  readMemorySummaries,
  removeFromAlbum,
  reorderAlbums,
  saveMemory,
  setFavorite,
} from './story-data';

let db: TestDatabase;
const discard = jest.fn<(stored: string) => void>();

const TODAY = '2026-11-22';
const picked = (id: string): DraftMedia => ({ id, kind: 'photo', uri: `file:///tmp/${id}.jpg`, thumbUri: null, width: 3000, height: 2000, durationMs: null, saved: false });
const kept = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { uri: `documents://memories/${id}.jpg`, thumbUri: null, width: 1600, height: 1067 }]));
const draft = (extra: Partial<MemoryDraft>): MemoryDraft => ({ ...emptyDraft(TODAY), title: 'Beach day', ...extra });

const outboxOf = (table: string) => db.getAllAsync<{ id: string }>('SELECT id FROM sync_outbox WHERE tbl = ? ORDER BY id', table).then((rows) => rows.map((row) => row.id));

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  discard.mockClear();
  db = await openTestDatabase();
  await createAlbum('trips', 'Trips', true, db);
  await createAlbum('summer', 'Summer', true, db);
});

afterEach(() => db.close());

async function saveNew(id: string, extra: Partial<MemoryDraft> = {}, files = kept('a', 'b')) {
  const input = draft({ media: [picked('a'), picked('b')], albumIds: ['trips'], ...extra });
  await saveMemory(planMemorySave(id, input, files, { media: [], albumIds: [] }), { db, discard });
}

describe('saving a memory', () => {
  test('writes the memory, its photos in order and its album links, all queued for sync', async () => {
    await saveNew('mem');
    const detail = await readMemoryDetail('mem', db);
    expect(detail?.memory).toMatchObject({ title: 'Beach day', happened_on: TODAY });
    expect(detail?.media.map((item) => [item.id, item.position, item.uri])).toEqual([
      ['a', 0, 'documents://memories/a.jpg'],
      ['b', 1, 'documents://memories/b.jpg'],
    ]);
    expect(detail?.albums).toEqual([{ id: 'trips', title: 'Trips' }]);
    expect(await outboxOf('memory_media')).toEqual(['a', 'b']);
    expect(await outboxOf('album_memories')).toEqual(['trips:mem']);
  });

  test('saving twice (a double tap or a retry) leaves one memory', async () => {
    await saveNew('mem');
    await saveNew('mem');
    expect(await readMemorySummaries(db)).toHaveLength(1);
    expect(await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM memory_media')).toEqual({ count: 2 });
    expect(await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM album_memories')).toEqual({ count: 1 });
  });

  test('an edit removes taken-out photos and albums, keeps the rest, and lets the files go', async () => {
    await saveNew('mem');
    const before = await readMemoryDetail('mem', db);
    const savedParts = { media: before!.media, albumIds: await readMemoryAlbumIds('mem', db) };
    const edited = draft({ title: 'Beach', media: [{ ...picked('b'), saved: true }], albumIds: ['summer'] });
    await saveMemory(planMemorySave('mem', edited, {}, savedParts), { db, discard });

    const after = await readMemoryDetail('mem', db);
    expect(after?.memory.title).toBe('Beach');
    expect(after?.media.map((item) => [item.id, item.position])).toEqual([['b', 0]]);
    expect(after?.albums).toEqual([{ id: 'summer', title: 'Summer' }]);
    // Soft-deleted (the partner's phone removes them too), not gone.
    expect(await db.getFirstAsync('SELECT deleted_at FROM memory_media WHERE id = ?', 'a')).toEqual({ deleted_at: expect.any(String) });
    expect(discard).toHaveBeenCalledWith('documents://memories/a.jpg');
  });

  test('putting a memory back into an album it left brings the same link back', async () => {
    await saveNew('mem');
    await removeFromAlbum('trips', 'mem', db);
    expect(await readMemoryAlbumIds('mem', db)).toEqual([]);
    await addToAlbum('trips', 'mem', db);
    expect(await readMemoryAlbumIds('mem', db)).toEqual(['trips']);
    expect(await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM album_memories')).toEqual({ count: 1 });
  });
});

describe('links kept both ways', () => {
  const plain = (extra: Partial<MemoryDraft> = {}) => planMemorySave('mem', draft({ ...extra }), {}, { media: [], albumIds: [] });

  test('a memory made from a plan is written on the plan, in the same save', async () => {
    await writeRow('plans', { id: 'plan1', kind: 'date_idea', title: 'Picnic', status: 'planned' }, { db });
    await saveMemory(plain(), { db, discard, fromPlanId: 'plan1' });
    expect(await db.getFirstAsync('SELECT memory_id FROM plans WHERE id = ?', 'plan1')).toEqual({ memory_id: 'mem' });
    expect(await outboxOf('plans')).toEqual(['plan1']);
  });

  test('a plan already turned into another memory keeps it', async () => {
    await writeRow('plans', { id: 'plan1', kind: 'date_idea', title: 'Picnic', memory_id: 'other' }, { db });
    await saveMemory(plain(), { db, discard, fromPlanId: 'plan1' });
    expect(await db.getFirstAsync('SELECT memory_id FROM plans WHERE id = ?', 'plan1')).toEqual({ memory_id: 'other' });
  });

  test('linking a milestone sets its memory when it has none, and taking it off clears it', async () => {
    await writeRow('milestones', { id: 'ms1', title: 'First date', date: '2020-01-01', kind: 'first_date' }, { db });
    await writeRow('milestones', { id: 'ms2', title: 'Wedding', date: '2024-01-01', kind: 'wedding', memory_id: 'kept' }, { db });
    await saveMemory(plain({ milestoneId: 'ms1' }), { db, discard });
    expect(await db.getFirstAsync('SELECT memory_id FROM milestones WHERE id = ?', 'ms1')).toEqual({ memory_id: 'mem' });

    await saveMemory(plain({ milestoneId: 'ms2' }), { db, discard, milestoneBefore: 'ms1' });
    expect(await db.getFirstAsync('SELECT memory_id FROM milestones WHERE id = ?', 'ms1')).toEqual({ memory_id: null });
    // ms2 already had its own memory: left alone.
    expect(await db.getFirstAsync('SELECT memory_id FROM milestones WHERE id = ?', 'ms2')).toEqual({ memory_id: 'kept' });
  });

  test('a new memory names its creator', async () => {
    await saveMemory(plain(), { db, discard });
    expect(await db.getFirstAsync('SELECT created_by FROM memories WHERE id = ?', 'mem')).toEqual({ created_by: myMemberId() });
  });
});

describe('deleting', () => {
  test('a memory takes its photos and album links with it and frees its files', async () => {
    await saveNew('mem');
    await deleteMemory('mem', { db, discard });
    expect(await readMemoryDetail('mem', db)).toBeNull();
    expect(await readMemorySummaries(db)).toEqual([]);
    expect((await readAlbumSummaries(db)).find((album) => album.id === 'trips')?.count).toBe(0);
    expect(discard.mock.calls.map(([file]) => file).sort()).toEqual(['documents://memories/a.jpg', 'documents://memories/b.jpg']);
  });

  test('an album leaves its memories in place', async () => {
    await saveNew('mem');
    await deleteAlbum('trips', db);
    expect(await readAlbumDetail('trips', db)).toBeNull();
    expect(await readMemorySummaries(db)).toHaveLength(1);
    expect(await readMemoryAlbumIds('mem', db)).toEqual([]);
  });
});

describe('albums and favorites', () => {
  test('lists albums in order with counts and covers; reorders only what moved', async () => {
    await saveNew('mem');
    await reorderAlbums(['summer', 'trips'], db);
    const albums = await readAlbumSummaries(db);
    expect(albums.map((album) => [album.id, album.count, album.cover?.mediaId ?? null])).toEqual([
      ['summer', 0, null],
      ['trips', 1, 'a'],
    ]);
    const detail = await readAlbumDetail('trips', db);
    expect(detail?.memories.map((memory) => memory.id)).toEqual(['mem']);
  });

  test('creating an album twice with the same id makes one', async () => {
    await createAlbum('trips', 'Trips again', true, db);
    expect((await readAlbumSummaries(db)).filter((album) => album.id === 'trips')).toHaveLength(1);
  });

  test('favorite toggles on the memory', async () => {
    await saveNew('mem');
    await setFavorite('mem', true, db);
    expect((await readMemorySummaries(db))[0].isFavorite).toBe(true);
    await setFavorite('mem', false, db);
    expect((await readMemorySummaries(db))[0].isFavorite).toBe(false);
  });
});
