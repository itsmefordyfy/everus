import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { LIVE, liveRow, liveRows } from '@/db/read';
import { COUPLE_PROFILE_ID, type CoupleProfileRow, type MilestoneRow, type PersonRow } from '@/db/schema';
import { runInTransaction } from '@/db/transaction';
import { removeRow, writeRowInTransaction, writeStamp } from '@/db/write';
import { notifyDataChanged } from '@/lib/data-changed';

import { rowFromDraft, type MilestoneDraft } from '../lib/form';

export function readMilestones(db: SQLiteDatabase): Promise<MilestoneRow[]> {
  return liveRows('milestones', { orderBy: 'date DESC, created_at DESC' }, db);
}

export function readMilestone(db: SQLiteDatabase, id: string): Promise<MilestoneRow | null> {
  return liveRow('milestones', id, db);
}

/**
 * Saves the form under the id it made when it opened, so a second tap or a retry updates the same row. The linked
 * memory is kept two-way in the same transaction, as Story does from its side: the memory points back at this
 * milestone when it points at none yet, and a memory taken off stops pointing here.
 */
export async function saveMilestone(draft: MilestoneDraft, id: string, db: SQLiteDatabase = getDb()): Promise<void> {
  const stamp = writeStamp();
  await runInTransaction(db, async () => {
    const before = await db.getFirstAsync<{ memory_id: string | null }>('SELECT memory_id FROM milestones WHERE id = ?', id);
    const row = rowFromDraft(draft, id);
    await writeRowInTransaction(db, 'milestones', row, stamp);
    const memoryId = row.memory_id;
    if (memoryId) {
      const memory = await db.getFirstAsync<{ milestone_id: string | null }>(`SELECT milestone_id FROM memories WHERE id = ? AND ${LIVE}`, memoryId);
      if (memory && !memory.milestone_id) await writeRowInTransaction(db, 'memories', { id: memoryId, milestone_id: id }, stamp);
    }
    const previous = before?.memory_id ?? null;
    if (previous && previous !== memoryId) {
      const old = await db.getFirstAsync<{ milestone_id: string | null }>(`SELECT milestone_id FROM memories WHERE id = ? AND ${LIVE}`, previous);
      if (old?.milestone_id === id) await writeRowInTransaction(db, 'memories', { id: previous, milestone_id: null }, stamp);
    }
  });
  notifyDataChanged();
}

/** Removes it on both phones; a memory linked to it stays (its `milestone_id` is cleared by the write layer). */
export function removeMilestone(id: string): Promise<void> {
  return removeRow('milestones', id);
}

export type MemoryChoice = { id: string; title: string; happened_on: string };

/** The newest memories, for "Linked memory" (a long story is cut at `limit`, newest kept). */
export function readMemoryChoices(db: SQLiteDatabase, limit = 100): Promise<MemoryChoice[]> {
  return db.getAllAsync<MemoryChoice>('SELECT id, title, happened_on FROM memories WHERE deleted_at IS NULL ORDER BY happened_on DESC, created_at DESC LIMIT ?', limit);
}

export function readMemoryChoice(db: SQLiteDatabase, id: string): Promise<MemoryChoice | null> {
  return db.getFirstAsync<MemoryChoice>('SELECT id, title, happened_on FROM memories WHERE id = ? AND deleted_at IS NULL', id);
}

/** What the reminders are built from. */
export type ReminderSource = { profile: CoupleProfileRow | null; milestones: MilestoneRow[]; people: PersonRow[] };

export async function readReminderSource(db: SQLiteDatabase): Promise<ReminderSource> {
  const [profile, milestones, people] = await Promise.all([liveRow('couple_profile', COUPLE_PROFILE_ID, db), readMilestones(db), liveRows('people', { orderBy: 'created_at' }, db)]);
  return { profile, milestones, people };
}
