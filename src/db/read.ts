import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import { getDb } from './init';
import type { RowOf, TableName } from './schema';
import { isSynced } from './sync-tables';

/**
 * Synced rows are soft-deleted (`deleted_at` set) so the deletion can sync; every read must skip them.
 * Hand-written SQL on a synced table adds `AND ${LIVE}` (or `t.deleted_at IS NULL` with an alias);
 * these helpers do it for you. Local-only tables have no `deleted_at` (their deletes are real).
 */
export const LIVE = 'deleted_at IS NULL';

export type LiveQuery = {
  /** Extra condition, e.g. `memory_id = ?`. */
  where?: string;
  params?: SQLiteBindValue[];
  /** e.g. `happened_on DESC, created_at DESC`. */
  orderBy?: string;
  limit?: number;
};

function liveCondition(table: TableName, where?: string): string {
  const conditions = [isSynced(table) ? LIVE : null, where ? `(${where})` : null].filter(Boolean);
  return conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
}

/** Rows of `table` that aren't deleted. */
export function liveRows<T extends TableName>(table: T, query: LiveQuery = {}, db: SQLiteDatabase = getDb()): Promise<RowOf<T>[]> {
  const order = query.orderBy ? ` ORDER BY ${query.orderBy}` : '';
  const limit = query.limit !== undefined ? ` LIMIT ${Math.max(0, Math.floor(query.limit))}` : '';
  return db.getAllAsync<RowOf<T>>(`SELECT * FROM ${table}${liveCondition(table, query.where)}${order}${limit}`, query.params ?? []);
}

/** One row by id, or null when it doesn't exist or was deleted. */
export function liveRow<T extends TableName>(table: T, id: string, db: SQLiteDatabase = getDb()): Promise<RowOf<T> | null> {
  return db.getFirstAsync<RowOf<T>>(`SELECT * FROM ${table}${liveCondition(table, 'id = ?')}`, id);
}

/** How many live rows match (free-plan limits count these). */
export async function liveCount(table: TableName, query: Pick<LiveQuery, 'where' | 'params'> = {}, db: SQLiteDatabase = getDb()): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table}${liveCondition(table, query.where)}`, query.params ?? []);
  return row?.count ?? 0;
}
