import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { queueOutbox } from '@/db/outbox';
import { LOCAL_TABLES, type SyncedTable } from '@/db/schema';
import { SYNCED_TABLES, isSynced } from '@/db/sync-tables';
import { runInTransaction } from '@/db/transaction';
import { applyRemoteRowInTransaction } from '@/db/write';
import { nowTimestamp } from '@/lib/id';
import { rekeyMemberInTransaction } from '@/lib/member';

import { planRestore, type BackupFile, type BackupRow } from '../lib/backup';

/**
 * The database side of a backup: which tables go in, reading their rows, and restoring a parsed file by id. Kept free
 * of files and native modules so it runs against the test database.
 */

/** Every user table: the shared ones (parents first) and this phone's own. Sync bookkeeping is never backed up. */
export const BACKUP_TABLES: readonly string[] = [...SYNCED_TABLES.map((table) => table.name), ...LOCAL_TABLES];

/** Media columns of the shared tables (the files a backup embeds). */
const MEDIA_COLUMNS: readonly { table: SyncedTable; column: string }[] = SYNCED_TABLES.flatMap((info) => (info.media ?? []).map((column) => ({ table: info.name, column })));

/**
 * The tables an automatic cloud backup carries (owner's call, 2026-11-23): everything shared, plus the private journal,
 * mood and Evy talks only when the owner switched that on. The private space stays on the phone by default, as its
 * screens promise.
 */
export function cloudBackupTables(includePrivate: boolean): readonly string[] {
  return includePrivate ? BACKUP_TABLES : BACKUP_TABLES.filter((table) => !(LOCAL_TABLES as readonly string[]).includes(table));
}

/** All rows of every backed-up table, deleted ones included (a soft delete must survive a restore, or the row would come back). */
export async function readBackupTables(db: SQLiteDatabase, only: readonly string[] = BACKUP_TABLES): Promise<Record<string, BackupRow[]>> {
  const tables: Record<string, BackupRow[]> = {};
  for (const table of only) tables[table] = await db.getAllAsync<BackupRow>(`SELECT * FROM ${table}`);
  return tables;
}

/** The stored file paths (`documents://…`) the rows point at. */
export function mediaPathsOf(tables: Record<string, BackupRow[]>): string[] {
  const paths = new Set<string>();
  for (const { table, column } of MEDIA_COLUMNS) {
    for (const row of tables[table] ?? []) {
      const value = row[column];
      if (typeof value === 'string' && value.startsWith('documents://')) paths.add(value);
    }
  }
  return [...paths];
}

async function idsOf(db: SQLiteDatabase, table: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${table}`);
  return new Set(rows.map((row) => row.id));
}

async function columnsOf(db: SQLiteDatabase, table: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`);
  return new Set(rows.map((row) => row.name));
}

export type RestoreResult = { added: number };

/**
 * Adds a backup's rows that this phone doesn't have (by id; nothing here is overwritten, so restoring twice adds
 * nothing the second time). Rows keep their own stamps, so a restored old row never wins over a newer copy; shared
 * rows are queued so a connected phone sends them. A backup made by another member id (this phone after a reinstall)
 * becomes this phone's own: its rows move to `myMemberId`. One transaction: all or nothing.
 */
export async function restoreBackupRows(db: SQLiteDatabase, backup: Pick<BackupFile, 'tables' | 'memberId'>, myMemberId: string): Promise<RestoreResult> {
  const known = new Set(BACKUP_TABLES);
  const tables = Object.fromEntries(Object.entries(backup.tables).filter(([table]) => known.has(table)));
  const existing = new Map<string, Set<string>>();
  for (const table of Object.keys(tables)) existing.set(table, await idsOf(db, table));
  const plan = planRestore({ tables }, (table) => existing.get(table) ?? new Set());
  const now = nowTimestamp();

  await runInTransaction(db, async () => {
    const columnsByTable = new Map<string, Set<string>>();
    for (const { table, row } of plan) {
      if (isSynced(table)) {
        await applyRemoteRowInTransaction(db, table, row);
        await queueOutbox(db, table, row.id, typeof row.updated_at === 'string' ? row.updated_at : now);
        continue;
      }
      let columns = columnsByTable.get(table);
      if (!columns) {
        columns = await columnsOf(db, table);
        columnsByTable.set(table, columns);
      }
      const entries = Object.entries(row).filter(([column]) => columns.has(column)) as [string, SQLiteBindValue][];
      await db.runAsync(`INSERT OR IGNORE INTO ${table} (${entries.map(([column]) => column).join(', ')}) VALUES (${entries.map(() => '?').join(', ')})`, entries.map(([, value]) => value));
    }
    if (plan.length && backup.memberId && backup.memberId !== myMemberId) await rekeyMemberInTransaction(db, backup.memberId, myMemberId, now);
  });
  return { added: plan.length };
}
