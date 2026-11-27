import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDatabase } from './migrations';

export const DATABASE_NAME = 'everus.db';

let current: SQLiteDatabase | null = null;

/** `SQLiteProvider`'s `onInit`: migrates before any screen renders, then makes the database reachable through `getDb()`. */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await migrateDatabase(db);
  current = db;
}

/**
 * The open, migrated database, for code outside React (writes, sync, notifications). Screens read
 * through `useDbQuery`. Throws if called before `DataProviders` opened it: that is a wiring bug.
 */
export function getDb(): SQLiteDatabase {
  if (!current) throw new Error('The database is not open yet (getDb() was called before DataProviders finished initDatabase).');
  return current;
}

/** Points `getDb()` at another database: tests (an in-memory one), or null to close. */
export function setDb(db: SQLiteDatabase | null): void {
  current = db;
}
