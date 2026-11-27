import type { SQLiteDatabase } from 'expo-sqlite';

import { SYNCED_TABLES } from '@/db/sync-tables';
import { runInTransaction } from '@/db/transaction';

/**
 * Removing data from this phone for real (not the soft deletes of `removeRow`): "Delete everything" and "Start a new
 * story" after an earlier connection. The files the removed rows pointed at are returned, for the caller to discard
 * (files are native; this file only touches the database, so it runs in tests).
 */

/** Every media column of the shared tables. */
const MEDIA_COLUMNS = SYNCED_TABLES.flatMap((info) => (info.media ?? []).map((column) => ({ table: info.name, column })));

async function storedFiles(db: SQLiteDatabase): Promise<string[]> {
  const files = new Set<string>();
  for (const { table, column } of MEDIA_COLUMNS) {
    const rows = await db.getAllAsync<{ value: string | null }>(`SELECT ${column} AS value FROM ${table} WHERE ${column} IS NOT NULL`);
    for (const { value } of rows) if (value) files.add(value);
  }
  return [...files];
}

/** Every table of the app's database (whatever later migrations add), never SQLite's own. */
export async function allTables(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  return rows.map((row) => row.name);
}

/**
 * Empties every table on this phone: the shared story, the private journal and mood, Evy's history and the sync
 * bookkeeping. The schema stays (the app keeps working, as a fresh install). Returns the files the rows used.
 */
export async function wipeLocalDatabase(db: SQLiteDatabase): Promise<{ files: string[] }> {
  const files = await storedFiles(db);
  const tables = await allTables(db);
  await runInTransaction(db, async () => {
    for (const table of tables) await db.runAsync(`DELETE FROM ${table}`);
  });
  return { files };
}

/**
 * Whether this phone holds a story shared in an earlier connection while it is not connected now: rows written by
 * another member (the earlier partner), including their `people` row, which linking always brings. Such a story must
 * never be sent to a new partner (the lead's privacy rule), so the Connect screen asks to start fresh first.
 */
export async function hasEarlierSharedStory(db: SQLiteDatabase, myMemberId: string): Promise<boolean> {
  for (const { name } of SYNCED_TABLES) {
    const other = name === 'people'
      ? await db.getFirstAsync('SELECT 1 FROM people WHERE id <> ? LIMIT 1', myMemberId)
      : await db.getFirstAsync(`SELECT 1 FROM ${name} WHERE updated_by IS NOT NULL AND updated_by <> ? LIMIT 1`, myMemberId);
    if (other) return true;
  }
  return false;
}

/**
 * "Start a new story": removes every shared row from this phone (the earlier couple's story, mine included) except my
 * own `people` row (my name and photo are mine, not the couple's), and the sync bookkeeping that referred to them. The
 * private journal, mood and Evy's history are untouched. Returns the files the removed rows used (my photo is kept).
 */
export async function startFreshStory(db: SQLiteDatabase, myMemberId: string): Promise<{ files: string[] }> {
  const mine = await db.getFirstAsync<{ photo: string | null }>('SELECT photo FROM people WHERE id = ?', myMemberId);
  const files = (await storedFiles(db)).filter((file) => file !== mine?.photo);
  await runInTransaction(db, async () => {
    for (const { name } of SYNCED_TABLES) {
      if (name === 'people') await db.runAsync('DELETE FROM people WHERE id <> ?', myMemberId);
      else await db.runAsync(`DELETE FROM ${name}`);
    }
    // The photo's place in the earlier couple's bucket means nothing to the next one (it uploads again on linking).
    await db.runAsync('UPDATE people SET photo_remote_path = NULL, deleted_at = NULL WHERE id = ?', myMemberId);
    await db.runAsync('DELETE FROM sync_outbox');
    await db.runAsync('DELETE FROM sync_conflicts');
  });
  return { files };
}
