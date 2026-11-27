import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { notifyDataChanged } from '@/lib/data-changed';
import { nowTimestamp } from '@/lib/id';
import { myMemberId } from '@/lib/member';

import { getDb } from './init';
import { queueOutbox } from './outbox';
import type { SyncedTable, TableName } from './schema';
import { hasSharingFlag, isSynced, PRIVACY_CHILDREN } from './sync-tables';
import { runInTransaction } from './transaction';

/**
 * Every local write goes through here (never raw INSERT/UPDATE/DELETE in feature code), so each one
 * is stamped (`updated_at`, `updated_by`), queued for sync when the table is shared, deletes take
 * their dependents with them, and `notifyDataChanged()` refreshes every screen.
 */

/** Overrides for tests and the sync engine; screens never pass it. */
export type WriteContext = {
  db?: SQLiteDatabase;
  /** Who wrote it; defaults to this phone's member id. */
  memberId?: string;
  /** ISO timestamp used for every stamp in this write; defaults to now. */
  now?: string;
};

export type RowWrite = { table: TableName; row: Record<string, unknown> };

/** When and by whom a write happens; one per call so a cascade shares one time. */
export type WriteStamp = { now: string; memberId: string };

type Link = { table: TableName; column: string };

/** Rows removed with their parent (soft for synced tables, hard for local ones). */
export const DEPENDENTS: Partial<Record<TableName, readonly Link[]>> = {
  memories: [
    { table: 'memory_media', column: 'memory_id' },
    { table: 'album_memories', column: 'memory_id' },
  ],
  albums: [{ table: 'album_memories', column: 'album_id' }],
  capsules: [
    { table: 'capsule_items', column: 'capsule_id' },
    { table: 'capsule_opens', column: 'capsule_id' },
  ],
  notes: [
    { table: 'note_reads', column: 'note_id' },
    { table: 'note_reactions', column: 'note_id' },
  ],
  plans: [{ table: 'plan_votes', column: 'plan_id' }],
  budgets: [{ table: 'budget_entries', column: 'budget_id' }],
  savings_accounts: [{ table: 'savings_entries', column: 'account_id' }],
  challenge_runs: [{ table: 'challenge_days', column: 'run_id' }],
  ai_chats: [{ table: 'ai_messages', column: 'chat_id' }],
};

/** Tables that remember who made each row (`created_by`, migration v2): stamped on insert unless the caller names someone. */
export const CREATOR_TABLES: ReadonlySet<TableName> = new Set<TableName>(['memories', 'plans', 'milestones', 'albums', 'budgets', 'savings_accounts', 'budget_entries', 'visit_plans']);

/** Rows that only point at the parent: they stay, with the link cleared (and the change synced). */
export const DETACHES: Partial<Record<TableName, readonly Link[]>> = {
  memories: [
    { table: 'milestones', column: 'memory_id' },
    { table: 'plans', column: 'memory_id' },
    { table: 'albums', column: 'cover_memory_id' },
    { table: 'budget_entries', column: 'memory_id' },
  ],
  plans: [
    { table: 'budgets', column: 'plan_id' },
    { table: 'budget_entries', column: 'plan_id' },
  ],
  milestones: [{ table: 'memories', column: 'milestone_id' }],
};

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

export function writeStamp(context: WriteContext = {}): WriteStamp {
  return { now: context.now ?? nowTimestamp(), memberId: context.memberId ?? myMemberId() };
}

/** Booleans become 0/1, objects and arrays JSON, dates ISO; `undefined` means "leave as is". */
function toBindable(value: unknown): SQLiteBindValue | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Uint8Array) return value;
  return JSON.stringify(value);
}

function bindableEntries(row: Record<string, unknown>): [string, SQLiteBindValue][] {
  const entries: [string, SQLiteBindValue][] = [];
  for (const [column, value] of Object.entries(row)) {
    if (!IDENTIFIER.test(column)) throw new Error(`Not a column name: ${column}`);
    const bindable = toBindable(value);
    if (bindable !== undefined) entries.push([column, bindable]);
  }
  return entries;
}

function idOf(row: Record<string, unknown>): string {
  const id = row.id;
  if (typeof id !== 'string' || id === '') throw new Error('A row needs a non-empty string id (newId(), or a composite id).');
  return id;
}

/** `INSERT … ON CONFLICT(id) DO UPDATE`: never `INSERT OR REPLACE`, which deletes the row first. */
async function upsert(db: SQLiteDatabase, table: TableName, entries: [string, SQLiteBindValue][], keepOnUpdate: readonly string[]): Promise<void> {
  const columns = entries.map(([column]) => column);
  const updates = columns.filter((column) => column !== 'id' && !keepOnUpdate.includes(column)).map((column) => `${column} = excluded.${column}`);
  const conflict = updates.length ? `DO UPDATE SET ${updates.join(', ')}` : 'DO NOTHING';
  await db.runAsync(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')}) ON CONFLICT(id) ${conflict}`,
    entries.map(([, value]) => value),
  );
}

/**
 * Insert-or-update by id, for use inside `runInTransaction`. Only the columns given are changed on an
 * update. Stamps `created_at` (on insert, unless given), `updated_at` and, on synced tables,
 * `updated_by`, clears `deleted_at` (writing a row means it exists) and queues it for sync.
 */
export async function writeRowInTransaction(db: SQLiteDatabase, table: TableName, row: Record<string, unknown>, stamp: WriteStamp): Promise<void> {
  const id = idOf(row);
  const synced = isSynced(table);
  const values: Record<string, unknown> = { ...row, id, updated_at: stamp.now };
  if (synced) {
    values.updated_by = stamp.memberId;
    values.deleted_at = null;
  } else {
    delete values.updated_by;
    delete values.deleted_at;
  }
  // Checked first rather than an upsert: SQLite tests NOT NULL on the insert candidate before the
  // conflict, so a partial update ({ id, is_favorite }) would fail as an upsert.
  const exists = await db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ?`, id);
  if (exists) {
    delete values.created_at;
    const entries = bindableEntries(values).filter(([column]) => column !== 'id');
    await db.runAsync(`UPDATE ${table} SET ${entries.map(([column]) => `${column} = ?`).join(', ')} WHERE id = ?`, [...entries.map(([, value]) => value), id]);
    // Shared / Only me changed: what hangs off the row is stamped again, so the sync sends it (or its deletion) with the owner.
    if (synced && hasSharingFlag(table) && 'shared' in values && Number(exists.shared) !== Number(values.shared)) await touchSharingDependents(db, table as SyncedTable, id, stamp);
  } else {
    if (typeof values.created_at !== 'string') values.created_at = stamp.now;
    if (CREATOR_TABLES.has(table) && typeof values.created_by !== 'string') values.created_by = stamp.memberId;
    await upsert(db, table, bindableEntries(values), ['created_at', 'created_by']);
  }
  if (synced) await queueOutbox(db, table, id, stamp.now);
}

/**
 * Stamps and queues every live row that follows `owner`'s Shared / Only me flag (a memory's photos and album links, a plan's
 * votes, an album's links): a deletion the partner must receive needs a newer `updated_at` than the copy on the server.
 */
export async function touchSharingDependents(db: SQLiteDatabase, owner: SyncedTable, id: string, stamp: WriteStamp): Promise<void> {
  for (const [child, links] of Object.entries(PRIVACY_CHILDREN) as [SyncedTable, readonly { column: string; owner: SyncedTable }[]][]) {
    for (const link of links) {
      if (link.owner !== owner) continue;
      const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${child} WHERE ${link.column} = ? AND deleted_at IS NULL`, id);
      for (const row of rows) {
        await db.runAsync(`UPDATE ${child} SET updated_at = ?, updated_by = ? WHERE id = ?`, stamp.now, stamp.memberId, row.id);
        await queueOutbox(db, child, row.id, stamp.now);
      }
    }
  }
}

/** Removes a row and its dependents, for use inside `runInTransaction`. Already-deleted or missing rows are left alone. */
export async function removeRowInTransaction(db: SQLiteDatabase, table: TableName, id: string, stamp: WriteStamp): Promise<void> {
  if (!isSynced(table)) {
    for (const link of DEPENDENTS[table] ?? []) {
      const children = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${link.table} WHERE ${link.column} = ?`, id);
      for (const child of children) await removeRowInTransaction(db, link.table, child.id, stamp);
    }
    await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, id);
    return;
  }

  const current = await db.getFirstAsync<{ deleted_at: string | null }>(`SELECT deleted_at FROM ${table} WHERE id = ?`, id);
  if (!current || current.deleted_at !== null) return;

  await db.runAsync(`UPDATE ${table} SET deleted_at = ?, updated_at = ?, updated_by = ? WHERE id = ?`, stamp.now, stamp.now, stamp.memberId, id);
  await queueOutbox(db, table, id, stamp.now);

  for (const link of DEPENDENTS[table] ?? []) {
    const children = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${link.table} WHERE ${link.column} = ? AND deleted_at IS NULL`, id);
    for (const child of children) await removeRowInTransaction(db, link.table, child.id, stamp);
  }
  for (const link of DETACHES[table] ?? []) {
    const linked = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${link.table} WHERE ${link.column} = ? AND deleted_at IS NULL`, id);
    for (const row of linked) {
      await db.runAsync(`UPDATE ${link.table} SET ${link.column} = NULL, updated_at = ?, updated_by = ? WHERE id = ?`, stamp.now, stamp.memberId, row.id);
      await queueOutbox(db, link.table as SyncedTable, row.id, stamp.now);
    }
  }
}

const knownColumns = new WeakMap<SQLiteDatabase, Map<string, Set<string>>>();

async function columnsOf(db: SQLiteDatabase, table: string): Promise<Set<string>> {
  let tables = knownColumns.get(db);
  if (!tables) {
    tables = new Map();
    knownColumns.set(db, tables);
  }
  let columns = tables.get(table);
  if (!columns) {
    const rows = await db.getAllAsync<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`);
    columns = new Set(rows.map((row) => row.name));
    tables.set(table, columns);
  }
  return columns;
}

/**
 * Writes a row pulled from the server exactly as it came (its own `updated_at`, `updated_by` and
 * `deleted_at`), for use inside `runInTransaction`. It doesn't touch the outbox: deciding whether the
 * pull should win over an unpushed local edit (`sync_conflicts`) is the sync engine's job, done before
 * calling this. Columns this app version doesn't know (a newer partner app) are skipped.
 */
export async function applyRemoteRowInTransaction(db: SQLiteDatabase, table: SyncedTable, row: Record<string, unknown>): Promise<void> {
  if (!isSynced(table)) throw new Error(`${table} is not synced`);
  idOf(row);
  const columns = await columnsOf(db, table);
  const known = Object.fromEntries(Object.entries(row).filter(([column]) => columns.has(column)));
  await upsert(db, table, bindableEntries(known), []);
}

// ——— The calls screens and features use ———

/** Insert-or-update `row` (by its `id`), stamped and queued for sync; then every screen refreshes. */
export async function writeRow(table: TableName, row: Record<string, unknown>, context?: WriteContext): Promise<void> {
  await writeRows([{ table, row }], context);
}

/** Several writes in one transaction (a memory and its photos): all saved, or none. */
export async function writeRows(writes: readonly RowWrite[], context?: WriteContext): Promise<void> {
  const db = context?.db ?? getDb();
  const stamp = writeStamp(context);
  await runInTransaction(db, async () => {
    for (const { table, row } of writes) await writeRowInTransaction(db, table, row, stamp);
  });
  notifyDataChanged();
}

/**
 * Deletes a row with its dependents (`DEPENDENTS`) and clears links to it (`DETACHES`). Synced rows are
 * soft-deleted (`deleted_at`) and queued, so the partner's phone deletes them too; local-only rows are
 * deleted for real. Safe to repeat.
 */
export async function removeRow(table: TableName, id: string, context?: WriteContext): Promise<void> {
  const db = context?.db ?? getDb();
  const stamp = writeStamp(context);
  await runInTransaction(db, () => removeRowInTransaction(db, table, id, stamp));
  notifyDataChanged();
}

/** One pulled row, applied as-is (see `applyRemoteRowInTransaction`). Prefer `applyRemoteRows` for a pull. */
export async function applyRemoteRow(table: SyncedTable, row: Record<string, unknown>, context?: Pick<WriteContext, 'db'>): Promise<void> {
  await applyRemoteRows([{ table, row }], context);
}

/** A pulled batch in one transaction, then one `notifyDataChanged('sync')`. */
export async function applyRemoteRows(rows: readonly { table: SyncedTable; row: Record<string, unknown> }[], context?: Pick<WriteContext, 'db'>): Promise<void> {
  const db = context?.db ?? getDb();
  await runInTransaction(db, async () => {
    for (const { table, row } of rows) await applyRemoteRowInTransaction(db, table, row);
  });
  if (rows.length) notifyDataChanged('sync');
}
