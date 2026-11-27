import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { LIVE, liveRow, liveRows } from '@/db/read';
import type { AlbumRow, CoupleProfileRow, MemoryMediaRow, MemoryRow, MilestoneKind, PersonRow } from '@/db/schema';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { runInTransaction } from '@/db/transaction';
import { removeRow, removeRowInTransaction, writeRow, writeRowInTransaction, writeRows, writeStamp } from '@/db/write';
import { notifyDataChanged } from '@/lib/data-changed';

import { albumLinkId, type MemorySavePlan } from '../lib/memory-form';
import { pinsFrom, type MemoryCoordinates, type MemoryPin } from '../lib/memory-map';
import { nextAlbumPosition, reorderedPositions, summarizeAlbums, summarizeMemories, type AlbumSummary, type MediaForSummary } from '../lib/summaries';
import type { MemorySummary } from '../lib/types';

/**
 * The story's reads and writes. Reads skip deleted rows; writes go through `db/write` (stamped, queued for sync,
 * dependents removed with their parent) and files are let go only after the rows that used them are gone.
 */

export type DiscardFile = (stored: string) => void;

// ——— Reads ———

const MEDIA_COLUMNS = 'id, memory_id, kind, uri, thumb_uri, width, height, duration_ms, position, created_at, updated_by';

export async function readMemorySummaries(db: SQLiteDatabase = getDb()): Promise<MemorySummary[]> {
  const memories = await liveRows('memories', {}, db);
  const media = await db.getAllAsync<MediaForSummary>(`SELECT ${MEDIA_COLUMNS} FROM memory_media WHERE ${LIVE}`);
  return summarizeMemories(memories, media);
}

/**
 * What the memory map needs: every live memory with its stored place (`lat` / `lng`, read from a photo when the memory
 * was made). Reads only the phone's own database; nothing is looked up or sent anywhere.
 */
export async function readMemoryMap(db: SQLiteDatabase = getDb()): Promise<MemoryMapData> {
  const [summaries, coordinates] = await Promise.all([
    readMemorySummaries(db),
    db.getAllAsync<MemoryCoordinates>(`SELECT id, lat, lng FROM memories WHERE ${LIVE} AND lat IS NOT NULL AND lng IS NOT NULL`),
  ]);
  const { pins, unlocated, unplaced } = pinsFrom(summaries, coordinates);
  return { pins, unlocated, unplaced, total: summaries.length };
}

export type MemoryMapData = { pins: MemoryPin[]; unlocated: number; /** The memories with no place on the map yet, newest first. */ unplaced: MemorySummary[]; total: number };

export async function readAlbumSummaries(db: SQLiteDatabase = getDb()): Promise<AlbumSummary[]> {
  const [albums, links, memories] = await Promise.all([
    liveRows('albums', {}, db),
    db.getAllAsync<{ album_id: string; memory_id: string }>(`SELECT album_id, memory_id FROM album_memories WHERE ${LIVE}`),
    readMemorySummaries(db),
  ]);
  return summarizeAlbums(albums, links, memories);
}

export type AlbumDetail = { album: AlbumRow; summary: AlbumSummary; memories: MemorySummary[] };

export async function readAlbumDetail(albumId: string, db: SQLiteDatabase = getDb()): Promise<AlbumDetail | null> {
  const album = await liveRow('albums', albumId, db);
  if (!album) return null;
  const [links, memories] = await Promise.all([
    db.getAllAsync<{ album_id: string; memory_id: string }>(`SELECT album_id, memory_id FROM album_memories WHERE album_id = ? AND ${LIVE}`, albumId),
    readMemorySummaries(db),
  ]);
  const [summary] = summarizeAlbums([album], links, memories);
  const ids = new Set(summary.memoryIds);
  return { album, summary, memories: memories.filter((memory) => ids.has(memory.id)) };
}

export type MemoryDetail = {
  memory: MemoryRow;
  media: MemoryMediaRow[];
  albums: { id: string; title: string }[];
  milestone: { id: string; title: string; date: string; kind: MilestoneKind } | null;
  /** Who added it: `created_by`, else the older approximation (see `MemorySummary.addedBy`). */
  addedBy: string | null;
};

export async function readMemoryDetail(memoryId: string, db: SQLiteDatabase = getDb()): Promise<MemoryDetail | null> {
  const memory = await liveRow('memories', memoryId, db);
  if (!memory) return null;
  const [media, albums, milestone] = await Promise.all([
    liveRows('memory_media', { where: 'memory_id = ?', params: [memoryId], orderBy: 'position, created_at, id' }, db),
    db.getAllAsync<{ id: string; title: string }>(
      `SELECT a.id, a.title FROM album_memories l JOIN albums a ON a.id = l.album_id
       WHERE l.memory_id = ? AND l.deleted_at IS NULL AND a.deleted_at IS NULL ORDER BY a.position, a.created_at`,
      memoryId,
    ),
    memory.milestone_id
      ? db.getFirstAsync<{ id: string; title: string; date: string; kind: MilestoneKind }>(`SELECT id, title, date, kind FROM milestones WHERE id = ? AND ${LIVE}`, memory.milestone_id)
      : Promise.resolve(null),
  ]);
  const oldest = [...media].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
  return { memory, media, albums, milestone: milestone ?? null, addedBy: memory.created_by ?? oldest?.updated_by ?? memory.updated_by };
}

/** The memory's album ids (the edit form's starting choice). */
export async function readMemoryAlbumIds(memoryId: string, db: SQLiteDatabase = getDb()): Promise<string[]> {
  const rows = await db.getAllAsync<{ album_id: string }>(`SELECT album_id FROM album_memories WHERE memory_id = ? AND ${LIVE}`, memoryId);
  return rows.map((row) => row.album_id);
}

export async function readPeople(db: SQLiteDatabase = getDb()): Promise<PersonRow[]> {
  return liveRows('people', { orderBy: 'created_at' }, db);
}

export async function readCoupleProfile(db: SQLiteDatabase = getDb()): Promise<CoupleProfileRow | null> {
  return liveRow('couple_profile', COUPLE_PROFILE_ID, db);
}

// ——— Writes ———

/**
 * One Save of the memory form, in one transaction: the memory, its new and moved items and album links, and the
 * removed items and links (soft-deleted, so the partner's phone removes them too). Files of removed items go after.
 *
 * Links kept two-way in the same transaction: a memory made from a plan ("Turn into a memory", `fromPlanId`) is
 * written on the plan (`plans.memory_id`); a memory linked to a milestone also becomes that milestone's memory when
 * the milestone has none yet, and a milestone it was taken off stops pointing at it (`milestoneBefore`).
 */
export async function saveMemory(
  plan: MemorySavePlan,
  { db = getDb(), discard, fromPlanId = null, milestoneBefore = null }: { db?: SQLiteDatabase; discard: DiscardFile; fromPlanId?: string | null; milestoneBefore?: string | null },
): Promise<void> {
  const stamp = writeStamp();
  await runInTransaction(db, async () => {
    for (const { table, row } of plan.writes) await writeRowInTransaction(db, table, row, stamp);
    for (const id of plan.removedMediaIds) await removeRowInTransaction(db, 'memory_media', id, stamp);
    for (const id of plan.removedAlbumLinkIds) await removeRowInTransaction(db, 'album_memories', id, stamp);
    const memoryId = plan.writes.find((write) => write.table === 'memories')?.row.id;
    if (typeof memoryId === 'string') await linkBothWays(db, memoryId, { fromPlanId, milestoneBefore }, stamp);
  });
  notifyDataChanged();
  for (const file of plan.discardFiles) discard(file);
}

async function linkBothWays(db: SQLiteDatabase, memoryId: string, { fromPlanId, milestoneBefore }: { fromPlanId: string | null; milestoneBefore: string | null }, stamp: ReturnType<typeof writeStamp>): Promise<void> {
  const memory = await db.getFirstAsync<{ milestone_id: string | null }>(`SELECT milestone_id FROM memories WHERE id = ?`, memoryId);
  const milestoneId = memory?.milestone_id ?? null;
  if (milestoneId) {
    const milestone = await db.getFirstAsync<{ memory_id: string | null }>(`SELECT memory_id FROM milestones WHERE id = ? AND ${LIVE}`, milestoneId);
    if (milestone && !milestone.memory_id) await writeRowInTransaction(db, 'milestones', { id: milestoneId, memory_id: memoryId }, stamp);
  }
  if (milestoneBefore && milestoneBefore !== milestoneId) {
    const before = await db.getFirstAsync<{ memory_id: string | null }>(`SELECT memory_id FROM milestones WHERE id = ? AND ${LIVE}`, milestoneBefore);
    if (before?.memory_id === memoryId) await writeRowInTransaction(db, 'milestones', { id: milestoneBefore, memory_id: null }, stamp);
  }
  if (fromPlanId) {
    const source = await db.getFirstAsync<{ memory_id: string | null }>(`SELECT memory_id FROM plans WHERE id = ? AND ${LIVE}`, fromPlanId);
    // A plan already turned into another memory keeps that one.
    if (source && (!source.memory_id || source.memory_id === memoryId)) await writeRowInTransaction(db, 'plans', { id: fromPlanId, memory_id: memoryId }, stamp);
  }
}

/** Deletes a memory with its photos, videos and album links (and clears links to it), then lets its files go. */
export async function deleteMemory(memoryId: string, { db = getDb(), discard }: { db?: SQLiteDatabase; discard: DiscardFile }): Promise<void> {
  const media = await db.getAllAsync<{ uri: string | null; thumb_uri: string | null }>(`SELECT uri, thumb_uri FROM memory_media WHERE memory_id = ? AND ${LIVE}`, memoryId);
  await removeRow('memories', memoryId, { db });
  for (const item of media) {
    if (item.uri) discard(item.uri);
    if (item.thumb_uri) discard(item.thumb_uri);
  }
}

export function setFavorite(memoryId: string, favorite: boolean, db: SQLiteDatabase = getDb()): Promise<void> {
  return writeRow('memories', { id: memoryId, is_favorite: favorite }, { db });
}

/** A new album at the end of the list; `id` is made by the caller (one per dialog), so a double tap makes one album. */
export async function createAlbum(id: string, title: string, shared = true, db: SQLiteDatabase = getDb()): Promise<void> {
  const albums = await liveRows('albums', {}, db);
  if (albums.some((album) => album.id === id)) return;
  await writeRow('albums', { id, title: title.trim(), position: nextAlbumPosition(albums), cover_memory_id: null, shared: shared ? 1 : 0 }, { db });
}

export function renameAlbum(id: string, title: string, shared?: boolean, db: SQLiteDatabase = getDb()): Promise<void> {
  return writeRow('albums', { id, title: title.trim(), ...(shared === undefined ? {} : { shared: shared ? 1 : 0 }) }, { db });
}

/** Deletes the album and its links; the memories stay. */
export function deleteAlbum(id: string, db: SQLiteDatabase = getDb()): Promise<void> {
  return removeRow('albums', id, { db });
}

export async function reorderAlbums(orderedIds: readonly string[], db: SQLiteDatabase = getDb()): Promise<void> {
  const albums = await liveRows('albums', {}, db);
  const changes = reorderedPositions(orderedIds, albums);
  if (changes.length) await writeRows(changes.map((change) => ({ table: 'albums' as const, row: change })), { db });
}

export function setAlbumCover(albumId: string, memoryId: string | null, db: SQLiteDatabase = getDb()): Promise<void> {
  return writeRow('albums', { id: albumId, cover_memory_id: memoryId }, { db });
}

export function addToAlbum(albumId: string, memoryId: string, db: SQLiteDatabase = getDb()): Promise<void> {
  return writeRow('album_memories', { id: albumLinkId(albumId, memoryId), album_id: albumId, memory_id: memoryId }, { db });
}

export function removeFromAlbum(albumId: string, memoryId: string, db: SQLiteDatabase = getDb()): Promise<void> {
  return removeRow('album_memories', albumLinkId(albumId, memoryId), { db });
}

/** Live media rows of some memories, in their order (the scrapbook's pictures). */
export async function readMediaOf(memoryIds: readonly string[], db: SQLiteDatabase = getDb()): Promise<MemoryMediaRow[]> {
  if (memoryIds.length === 0) return [];
  const rows: MemoryMediaRow[] = [];
  // SQLite caps bound parameters; 400 a query stays far under it.
  for (let start = 0; start < memoryIds.length; start += 400) {
    const chunk = memoryIds.slice(start, start + 400);
    rows.push(...(await liveRows('memory_media', { where: `memory_id IN (${chunk.map(() => '?').join(', ')})`, params: [...chunk], orderBy: 'memory_id, position, created_at, id' }, db)));
  }
  return rows;
}
