import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { MEDIA_REMOTE_COLUMN, isSynced } from '@/db/sync-tables';
import { runInTransaction } from '@/db/transaction';

/**
 * Photos, videos and voice notes of the shared tables (spec "Data"). A row holds the local file in its
 * media column (`documents://…`, this phone only, never sent) and the file's place in the couple's
 * private bucket in the paired `*_remote_path` column (`MEDIA_REMOTE_COLUMN`), sent with the row.
 *
 * A remote value is a **ref**: `<couple_id>/<table>/<id>-<column>.<ext>#<version>`. The path part is
 * the bucket object (re-uploading a changed photo replaces it); the version tells the partner's phone
 * that the file changed, so it downloads again.
 *
 * `sync_state` remembers, per (table, id, column), which local file goes with which ref
 * (`media:<table>:<id>:<column>` = `{ uri, ref }`):
 * - **upload** (sync engine, before pushing a row) when the row has a local file that isn't the one
 *   remembered: this phone chose a new photo;
 * - **removal** when the row has no local file but the remembered entry had one: this phone removed
 *   the photo, so the ref is cleared too;
 * - **no file, nothing remembered**: a partner's file not downloaded yet; the ref stays;
 * - **download** (`ensureLocalMedia`, on screen) when the row has a ref but no local file.
 * Remote paths are written without a new `updated_at` and without queuing the row, so uploading or
 * downloading never makes a change to sync (no loop).
 */

export type MediaVariant = 'full' | 'thumb';

/** Sends files to the bucket. The real one compresses images; tests count calls. */
export type MediaUploader = {
  /**
   * Uploads the local file `uri` to `<basePath>.<ext>` and returns that bucket path, or null when the
   * local file no longer exists (or a thumbnail can't be made from it). `full` sends the kept file as
   * it is (photos were shrunk to 1600 px when kept, `lib/media` `keepPhoto`); `thumb` sends a 400 px
   * JPEG made from it. Throws `CoupleError('network')` when offline.
   */
  upload(input: { uri: string; basePath: string; variant: MediaVariant }): Promise<string | null>;
};

/** Brings files from the bucket into the documents folder. */
export type MediaDownloader = {
  /** Whether a stored URI's file is on this phone. */
  exists(stored: string): boolean;
  /** A stored URI (`documents://…`) as a file URI an image or player can open. */
  resolve(stored: string): string;
  /** Downloads a bucket path under Documents; returns its stored form (`documents://…`). */
  download(path: string, name: string): Promise<string>;
};

export type MediaState = { uri: string | null; ref: string };

export const storagePathOf = (ref: string) => ref.split('#')[0];
export const mediaRef = (path: string, version: number | string) => `${path}#${version}`;

/** Ids are UUIDs or composite (`a:b`); the bucket path keeps only safe characters. */
const safe = (value: string) => value.replace(/[^A-Za-z0-9_-]/g, '_');

export const mediaBasePath = (coupleId: string, table: string, id: string, column: string) => `${coupleId}/${table}/${safe(id)}-${column}`;

export const mediaStateKey = (table: string, id: string, column: string) => `media:${table}:${id}:${column}`;

/** Media columns of a table (local column → remote column). */
export function mediaColumns(table: string): [string, string][] {
  return Object.entries(MEDIA_REMOTE_COLUMN[table] ?? {});
}

export const LOCAL_MEDIA_COLUMNS = new Set(Object.values(MEDIA_REMOTE_COLUMN).flatMap((columns) => Object.keys(columns)));

export async function getMediaState(db: SQLiteDatabase, table: string, id: string, column: string): Promise<MediaState | null> {
  const row = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM sync_state WHERE key = ?', mediaStateKey(table, id, column));
  if (!row?.value) return null;
  try {
    const parsed = JSON.parse(row.value) as Partial<MediaState>;
    return typeof parsed.ref === 'string' ? { uri: typeof parsed.uri === 'string' ? parsed.uri : null, ref: parsed.ref } : null;
  } catch {
    return null;
  }
}

/** Inside a transaction. */
export async function setMediaState(db: SQLiteDatabase, table: string, id: string, column: string, state: MediaState | null): Promise<void> {
  const key = mediaStateKey(table, id, column);
  if (!state) await db.runAsync('DELETE FROM sync_state WHERE key = ?', key);
  else await db.runAsync('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, JSON.stringify(state));
}

/** Forgets every file ↔ ref pairing (a new couple's bucket folder is empty: every file goes up again). */
export async function forgetMediaStates(db: SQLiteDatabase): Promise<void> {
  await db.runAsync("DELETE FROM sync_state WHERE key LIKE 'media:%'");
}

// ——— Download on demand ———

let defaultDownloader: MediaDownloader | null = null;

/** The app's real downloader (set by `CoupleSync`); tests pass their own. */
export function setMediaDownloader(downloader: MediaDownloader | null): void {
  defaultDownloader = downloader;
}

const downloading = new Map<string, Promise<string | null>>();

/**
 * A file URI to show for a row's media column: the local file when it's here, else the couple's copy,
 * downloaded once into the documents folder and remembered on the row (without a sync change). Null
 * when there is no file at all, or it can't be had now (offline, no longer in the couple); the screen
 * shows a placeholder and asks again later. Several screens asking at once share one download.
 */
export async function ensureLocalMedia(table: string, id: string, column: string, deps: { db?: SQLiteDatabase; downloader?: MediaDownloader | null } = {}): Promise<string | null> {
  const remoteColumn = MEDIA_REMOTE_COLUMN[table]?.[column];
  if (!isSynced(table) || !remoteColumn) throw new Error(`${table}.${column} is not a synced media column`);
  const db = deps.db ?? getDb();
  const downloader = deps.downloader ?? defaultDownloader;
  const row = await db.getFirstAsync<{ local: string | null; ref: string | null }>(`SELECT ${column} AS local, ${remoteColumn} AS ref FROM ${table} WHERE id = ?`, id);
  if (!row) return null;
  if (row.local && (!downloader || downloader.exists(row.local))) return downloader ? downloader.resolve(row.local) : row.local;
  if (!row.ref || !downloader) return null;
  const ref = row.ref;

  const key = `${table}|${id}|${column}|${ref}`;
  const running = downloading.get(key);
  if (running) return running;
  const task = (async () => {
    try {
      const path = storagePathOf(ref);
      const extension = /\.([A-Za-z0-9]{1,5})$/.exec(path)?.[1] ?? 'bin';
      const stored = await downloader.download(path, `${table}-${safe(id)}-${column}-${Date.now().toString(36)}.${extension}`);
      await runInTransaction(db, async () => {
        // Only if the row still points at that file (a newer one may have arrived meanwhile).
        const result = await db.runAsync(`UPDATE ${table} SET ${column} = ? WHERE id = ? AND ${remoteColumn} = ?`, stored, id, ref);
        if (result.changes > 0) await setMediaState(db, table, id, column, { uri: stored, ref });
      });
      return downloader.resolve(stored);
    } catch (error) {
      if (__DEV__) console.warn('[couple] media download failed', table, column, error instanceof Error ? error.message : error);
      return null;
    } finally {
      downloading.delete(key);
    }
  })();
  downloading.set(key, task);
  return task;
}
