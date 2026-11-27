import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import type { SyncedTable } from '@/db/schema';
import { isSynced } from '@/db/sync-tables';
import { removeRow, writeRow, type WriteContext } from '@/db/write';
import { notifyDataChanged } from '@/lib/data-changed';

/**
 * Edits the sync set aside (spec "Conflicts are never silent"): when the partner's version of a row
 * reached the server before this phone's unsent edit, the row shows theirs and `sync_conflicts` keeps
 * mine. The item shows "Edited by both of you"; "Use my version" writes mine again as a new edit (so it
 * syncs over theirs), "Keep theirs" just forgets mine.
 */

export type SyncConflict = {
  id: string;
  table: SyncedTable;
  rowId: string;
  /** This phone's version of the row, as it was (columns as SQLite stores them). */
  mine: Record<string, unknown>;
  createdAt: string;
};

type ConflictRow = { id: string; tbl: string; row_id: string; mine: string; created_at: string };

function parse(row: ConflictRow): SyncConflict | null {
  if (!isSynced(row.tbl)) return null;
  try {
    const mine: unknown = JSON.parse(row.mine);
    if (typeof mine !== 'object' || mine === null || Array.isArray(mine)) return null;
    return { id: row.id, table: row.tbl, rowId: row.row_id, mine: mine as Record<string, unknown>, createdAt: row.created_at };
  } catch {
    return null;
  }
}

/** Every set-aside edit, newest first; or only one row's. */
export async function listConflicts(filter: { table?: SyncedTable; rowId?: string } = {}, db: SQLiteDatabase = getDb()): Promise<SyncConflict[]> {
  const conditions: string[] = [];
  const params: string[] = [];
  if (filter.table) {
    conditions.push('tbl = ?');
    params.push(filter.table);
  }
  if (filter.rowId) {
    conditions.push('row_id = ?');
    params.push(filter.rowId);
  }
  const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
  const rows = await db.getAllAsync<ConflictRow>(`SELECT id, tbl, row_id, mine, created_at FROM sync_conflicts${where} ORDER BY created_at DESC`, params);
  return rows.flatMap((row) => parse(row) ?? []);
}

export async function countConflicts(db: SQLiteDatabase = getDb()): Promise<number> {
  return (await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM sync_conflicts'))?.count ?? 0;
}

const NOT_WRITTEN = new Set(['updated_at', 'updated_by', 'deleted_at', 'created_at']);

/**
 * `mine`: my version becomes the row again, as a new local write (stamped now, queued, so it syncs over
 * theirs; a deletion is deleted again). `theirs`: the row stays as it is. Either way the conflict goes.
 */
export async function resolveConflict(id: string, choice: 'mine' | 'theirs', context: Pick<WriteContext, 'db' | 'memberId' | 'now'> = {}): Promise<void> {
  const db = context.db ?? getDb();
  const row = await db.getFirstAsync<ConflictRow>('SELECT id, tbl, row_id, mine, created_at FROM sync_conflicts WHERE id = ?', id);
  if (!row) return;
  const conflict = parse(row);
  if (conflict && choice === 'mine') {
    const { mine, table, rowId } = conflict;
    if (mine.deleted_at !== null && mine.deleted_at !== undefined) {
      await removeRow(table, rowId, { ...context, db });
    } else {
      const values = Object.fromEntries(Object.entries(mine).filter(([column]) => !NOT_WRITTEN.has(column)));
      await writeRow(table, { ...values, id: rowId }, { ...context, db });
    }
  }
  await db.runAsync('DELETE FROM sync_conflicts WHERE id = ?', id);
  notifyDataChanged();
}
