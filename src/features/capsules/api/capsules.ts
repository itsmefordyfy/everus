import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { LIVE, liveRow, liveRows } from '@/db/read';
import type { CapsuleItemKind, CapsuleItemRow, CapsuleKind, CapsuleOpenRow, CapsuleRow, MilestoneRow } from '@/db/schema';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { removeRow, writeRows, type RowWrite } from '@/db/write';
import { nowTimestamp } from '@/lib/id';
import { discardMedia } from '@/lib/media';

import { openId, withCount } from '../lib/capsule-state';

/** Local reads and writes for Open-When letters and time capsules (both are `capsules` rows with `capsule_items`). */

export type CapsuleSet = { capsules: CapsuleRow[]; items: CapsuleItemRow[]; opens: CapsuleOpenRow[] };

export async function readCapsuleSet(db: SQLiteDatabase, kind: CapsuleKind): Promise<CapsuleSet> {
  const capsules = await liveRows('capsules', { where: 'kind = ?', params: [kind], orderBy: 'created_at DESC' }, db);
  const items = await db.getAllAsync<CapsuleItemRow>(
    `SELECT i.* FROM capsule_items i JOIN capsules c ON c.id = i.capsule_id WHERE c.kind = ? AND c.${LIVE} AND i.${LIVE} ORDER BY i.created_at`,
    kind,
  );
  const opens = await db.getAllAsync<CapsuleOpenRow>(`SELECT o.* FROM capsule_opens o JOIN capsules c ON c.id = o.capsule_id WHERE c.kind = ? AND c.${LIVE} AND o.${LIVE}`, kind);
  return { capsules, items, opens };
}

export type CapsuleDetail = { capsule: CapsuleRow | null; items: CapsuleItemRow[]; opens: CapsuleOpenRow[] };

export async function readCapsule(db: SQLiteDatabase, id: string): Promise<CapsuleDetail> {
  const capsule = await liveRow('capsules', id, db);
  if (!capsule) return { capsule: null, items: [], opens: [] };
  const [items, opens] = await Promise.all([
    liveRows('capsule_items', { where: 'capsule_id = ?', params: [id], orderBy: 'created_at' }, db),
    liveRows('capsule_opens', { where: 'capsule_id = ?', params: [id] }, db),
  ]);
  return { capsule, items, opens };
}

/** The couple's start day and milestones, for the unlock-day suggestions. */
export async function readUnlockContext(db: SQLiteDatabase): Promise<{ startDate: string | null; milestones: MilestoneRow[] }> {
  const profile = await liveRow('couple_profile', COUPLE_PROFILE_ID, db);
  const milestones = await liveRows('milestones', { orderBy: 'date' }, db);
  return { startDate: profile?.start_date ?? null, milestones };
}

/** One thing sealed in: a letter, a photo or a voice note (`media` already kept, `documents://…`). */
export type NewItem = { kind: CapsuleItemKind; body?: string | null; media?: string | null };

function itemWrites(capsuleId: string, items: readonly NewItem[], idOf: (index: number) => string): RowWrite[] {
  return items.map((item, index) => ({
    table: 'capsule_items',
    row: { id: idOf(index), capsule_id: capsuleId, kind: item.kind, body: item.body ?? null, media: item.media ?? null },
  }));
}

/**
 * An Open-When letter: the sealed envelope (no unlock time, so the server shows it to its reader at once; the seal is
 * the ceremony) and its items. Item ids come from the form's id, so saving twice writes the same rows.
 */
export async function sealOpenWhen(input: { id: string; condition: string; title: string; forMember: string | null; items: readonly NewItem[] }): Promise<void> {
  await writeRows([
    { table: 'capsules', row: { id: input.id, kind: 'open_when', title: input.title, condition: input.condition, unlock_at: null, for_member: input.forMember, cover: null } },
    ...itemWrites(input.id, input.items, (index) => `${input.id}:${index}`),
  ]);
}

/** A time capsule with what its creator seals in, and their count in the tally. */
export async function sealCapsule(input: { id: string; title: string; unlockAt: string; cover: string | null; items: readonly NewItem[] }, me: string): Promise<void> {
  await writeRows([
    { table: 'capsules', row: { id: input.id, kind: 'capsule', title: input.title, condition: withCount(null, me, input.items.length), unlock_at: input.unlockAt, for_member: null, cover: input.cover } },
    ...itemWrites(input.id, input.items, (index) => `${input.id}:${index}`),
  ]);
}

async function myItemCount(db: SQLiteDatabase, capsuleId: string, me: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM capsule_items WHERE capsule_id = ? AND ${LIVE} AND (updated_by = ? OR updated_by IS NULL)`,
    capsuleId,
    me,
  );
  return row?.count ?? 0;
}

/** Adds my items to a capsule (either of us may, until it opens) and updates my count in its tally. */
export async function addToCapsule(capsule: Pick<CapsuleRow, 'id' | 'condition'>, formId: string, items: readonly NewItem[], me: string, db: SQLiteDatabase = getDb()): Promise<void> {
  const ids = items.map((_, index) => `${formId}:${index}`);
  const existing = await db.getAllAsync<{ id: string }>(`SELECT id FROM capsule_items WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
  const fresh = items.length - existing.length;
  const count = (await myItemCount(db, capsule.id, me)) + Math.max(0, fresh);
  await writeRows([...itemWrites(capsule.id, items, (index) => ids[index]), { table: 'capsules', row: { id: capsule.id, condition: withCount(capsule.condition, me, count) } }], { db });
}

/** Takes one of my items out of a locked capsule and updates my count. */
export async function removeFromCapsule(capsule: Pick<CapsuleRow, 'id'>, item: Pick<CapsuleItemRow, 'id' | 'media'>, me: string, db: SQLiteDatabase = getDb()): Promise<void> {
  await removeRow('capsule_items', item.id, { db });
  discardMedia(item.media);
  const current = await liveRow('capsules', capsule.id, db);
  if (current) await writeRows([{ table: 'capsules', row: { id: capsule.id, condition: withCount(current.condition, me, await myItemCount(db, capsule.id, me)) } }], { db });
}

/** I opened it (a letter or a capsule): one row per person, so a second tap changes nothing. */
export async function markOpened(capsuleId: string, me: string): Promise<void> {
  await writeRows([{ table: 'capsule_opens', row: { id: openId(capsuleId, me), capsule_id: capsuleId, member_id: me, opened_at: nowTimestamp() } }]);
}

/** Removes a letter or a capsule with everything in it (for both), then this phone's files for it. */
export async function removeCapsule(capsule: Pick<CapsuleRow, 'id' | 'cover'>, items: readonly Pick<CapsuleItemRow, 'media'>[]): Promise<void> {
  await removeRow('capsules', capsule.id);
  discardMedia(capsule.cover);
  for (const item of items) discardMedia(item.media);
}
