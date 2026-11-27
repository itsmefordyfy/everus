import type { SQLiteDatabase } from 'expo-sqlite';

import type { SyncedTable } from './schema';

/** Marks a synced row as changed here and not yet pushed. Queuing twice keeps one entry (the latest time). */
export async function queueOutbox(db: SQLiteDatabase, table: SyncedTable, id: string, now: string): Promise<void> {
  await db.runAsync('INSERT INTO sync_outbox (tbl, id, queued_at) VALUES (?, ?, ?) ON CONFLICT(tbl, id) DO UPDATE SET queued_at = excluded.queued_at', table, id, now);
}

export async function dropFromOutbox(db: SQLiteDatabase, table: SyncedTable, id: string): Promise<void> {
  await db.runAsync('DELETE FROM sync_outbox WHERE tbl = ? AND id = ?', table, id);
}
