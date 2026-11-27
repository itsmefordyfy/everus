import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { dropFromOutbox, queueOutbox } from '@/db/outbox';
import type { SyncedTable } from '@/db/schema';
import { SYNCED_TABLES } from '@/db/sync-tables';
import { runInTransaction } from '@/db/transaction';

import { notifyDataChanged } from './data-changed';
import { newId, nowTimestamp } from './id';
import { kvGet, kvSet } from './kv';

export const MEMBER_ID_KEY = 'member:id';

/**
 * This phone's member id: who wrote a row (`updated_by`), whose answer or vote it is, and the id of
 * the owner's own `people` row. Made on first use and kept, so it exists before any linking (the app
 * works alone and offline first).
 */
export function myMemberId(): string {
  const saved = kvGet(MEMBER_ID_KEY);
  if (saved) return saved;
  const id = newId();
  kvSet(MEMBER_ID_KEY, id);
  return id;
}

/** Columns besides `updated_by` (every synced table) that hold a member id. */
const MEMBER_COLUMNS: Partial<Record<SyncedTable, readonly string[]>> = {
  answers: ['member_id'],
  answer_reactions: ['member_id'],
  challenge_days: ['member_id'],
  plan_votes: ['member_id'],
  budget_entries: ['paid_by'],
  savings_entries: ['made_by'],
  note_reads: ['member_id'],
  note_reactions: ['member_id'],
  capsule_opens: ['member_id'],
  notes: ['to_member'],
  capsules: ['for_member'],
  // `traveler` is relative to who made the plan, so a plan's maker must follow a reconnect (the Visit planner, migration v12).
  visit_plans: ['created_by'],
};

/** A composite id (`<gate>:<member>`, `<plan>:<member>`, or the member id itself) with whole `oldId` parts swapped. */
function rekeyedId(id: string, oldId: string, nextId: string): string {
  return id
    .split(':')
    .map((part) => (part === oldId ? nextId : part))
    .join(':');
}

/**
 * Moves everything written as `oldId` to `nextId` inside an open transaction: the `people` row, composite
 * ids, `updated_by` and the member columns. Changed rows get a new `updated_at` and are queued, so the
 * couple's copy follows. If a row already exists under the new id, this phone's re-keyed row replaces
 * it (it is the owner's own data, newer by this write).
 */
export async function rekeyMemberInTransaction(db: SQLiteDatabase, oldId: string, nextId: string, now: string): Promise<void> {
  for (const { name: table } of SYNCED_TABLES) {
    const memberColumns = ['updated_by', ...(MEMBER_COLUMNS[table] ?? [])];
    const condition = [`instr(id, ?) > 0`, ...memberColumns.map((column) => `${column} = ?`)].join(' OR ');
    const rows = await db.getAllAsync<Record<string, string | null>>(
      `SELECT id, ${memberColumns.join(', ')} FROM ${table} WHERE ${condition}`,
      [oldId, ...memberColumns.map(() => oldId)],
    );
    for (const row of rows) {
      const id = row.id as string;
      const nextRowId = rekeyedId(id, oldId, nextId);
      const assignments: string[] = ['updated_at = ?'];
      const params: SQLiteBindValue[] = [now];
      for (const column of memberColumns) {
        if (row[column] === oldId) {
          assignments.push(`${column} = ?`);
          params.push(nextId);
        }
      }
      if (nextRowId !== id) {
        assignments.push('id = ?');
        params.push(nextRowId);
      }
      // Only `instr` matched, on a part that isn't the whole member id: nothing to change.
      if (assignments.length === 1) continue;
      await db.runAsync(`UPDATE OR REPLACE ${table} SET ${assignments.join(', ')} WHERE id = ?`, [...params, id]);
      if (nextRowId !== id) await dropFromOutbox(db, table, id);
      await queueOutbox(db, table, nextRowId, now);
    }
  }
}

/** Re-keys every row of member `oldId` to `nextId` (a placeholder partner to their real id, for instance). */
export async function rekeyMember(oldId: string, nextId: string, db: SQLiteDatabase = getDb()): Promise<void> {
  if (oldId === nextId) return;
  const now = nowTimestamp();
  await runInTransaction(db, () => rekeyMemberInTransaction(db, oldId, nextId, now));
  notifyDataChanged();
}

/**
 * Takes on another member id (reconnecting a new phone as the member the couple already knows): this
 * phone's rows move to it in one transaction, then it is kept as `myMemberId()`.
 */
export async function setMemberId(nextId: string, db: SQLiteDatabase = getDb()): Promise<void> {
  const oldId = myMemberId();
  if (oldId === nextId) return;
  await rekeyMember(oldId, nextId, db);
  kvSet(MEMBER_ID_KEY, nextId);
}
