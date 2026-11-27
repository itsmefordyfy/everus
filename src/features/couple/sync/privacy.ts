import type { SQLiteDatabase } from 'expo-sqlite';

import type { SyncedTable } from '@/db/schema';
import { PRIVACY_CHILDREN, PRIVACY_LINKS, PRIVACY_TABLES } from '@/db/sync-tables';

/**
 * Shared / Only me, the sync side (see `PRIVACY_TABLES`). A private row, and what follows it, is never sent with its
 * content: it goes as a deletion with no data, once, so a copy the partner already has is removed (and the owner's own
 * stays). `sync_state` remembers which owners that deletion has been sent for (`hidden:<table>:<id>`), so later edits
 * of a private item send nothing, and sharing it again clears the mark and sends it all.
 */

type Row = Record<string, unknown>;

/** Ids of the live private rows, by owner table. */
export type HiddenOwners = ReadonlyMap<SyncedTable, ReadonlySet<string>>;

const KEY = (table: string, id: string) => `hidden:${table}:${id}`;

export async function loadHidden(db: SQLiteDatabase): Promise<HiddenOwners> {
  const hidden = new Map<SyncedTable, Set<string>>();
  for (const table of PRIVACY_TABLES) {
    const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${table} WHERE shared = 0 AND deleted_at IS NULL`);
    hidden.set(table, new Set(rows.map((row) => row.id)));
  }
  return hidden;
}

/** The owners whose deletion has already been sent, as `<table>:<id>`. */
export async function loadHiddenSent(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ key: string }>("SELECT key FROM sync_state WHERE key LIKE 'hidden:%'");
  return new Set(rows.map((row) => row.key.slice('hidden:'.length)));
}

export async function markHiddenSent(db: SQLiteDatabase, owners: readonly { table: string; id: string }[]): Promise<void> {
  for (const owner of owners) await db.runAsync('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', KEY(owner.table, owner.id), '1');
}

export async function clearHiddenSent(db: SQLiteDatabase, owners: readonly { table: string; id: string }[]): Promise<void> {
  for (const owner of owners) await db.runAsync('DELETE FROM sync_state WHERE key = ?', KEY(owner.table, owner.id));
}

/** The private owners this row belongs to: itself when it carries the flag and is private, or the private owners it hangs off. */
export function hiddenOwnersOf(table: SyncedTable, row: Row, hidden: HiddenOwners): { table: SyncedTable; id: string }[] {
  const owners: { table: SyncedTable; id: string }[] = [];
  if ((PRIVACY_TABLES as readonly string[]).includes(table) && Number(row.shared) === 0) owners.push({ table, id: String(row.id) });
  for (const link of PRIVACY_CHILDREN[table] ?? []) {
    const id = row[link.column];
    if (typeof id === 'string' && hidden.get(link.owner)?.has(id)) owners.push({ table: link.owner, id });
  }
  return owners;
}

/** A shared row's pointers to private rows, cleared (the partner has no such row to point at). */
export function withoutPrivateLinks(table: SyncedTable, data: Row, hidden: HiddenOwners): Row {
  let out = data;
  for (const link of PRIVACY_LINKS) {
    if (link.table !== table) continue;
    const id = data[link.column];
    if (typeof id === 'string' && hidden.get(link.owner)?.has(id)) out = { ...out, [link.column]: null };
  }
  return out;
}

/** SQL that leaves out the private rows and what follows them (used when the whole story is queued on the first link). */
export function notPrivateSql(table: SyncedTable): string {
  const parts: string[] = [];
  if ((PRIVACY_TABLES as readonly string[]).includes(table)) parts.push('shared = 1');
  // `IS NULL OR`: an optional link (an expense with no budget) would otherwise drop out, since `NULL NOT IN (…)` is never true.
  for (const link of PRIVACY_CHILDREN[table] ?? []) parts.push(`(${link.column} IS NULL OR ${link.column} NOT IN (SELECT id FROM ${link.owner} WHERE shared = 0))`);
  return parts.length ? ` AND ${parts.join(' AND ')}` : '';
}
