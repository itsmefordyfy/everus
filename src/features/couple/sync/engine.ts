import type { SQLiteDatabase } from 'expo-sqlite';

import type { SyncedTable } from '@/db/schema';
import { isSynced, PRIVACY_TABLES, SYNCED_TABLES } from '@/db/sync-tables';
import { runInTransaction } from '@/db/transaction';
import { applyRemoteRowInTransaction } from '@/db/write';
import { notifyDataChanged } from '@/lib/data-changed';
import { newId } from '@/lib/id';

import { readCoupleState, saveCoupleState } from '../lib/couple-store';
import { SOLO } from '../lib/state';
import { isCoupleError, START_CURSOR, type CoupleServer, type PullCursor, type PulledRecord, type PushRecord } from '../api/protocol';
import { clearHiddenSent, hiddenOwnersOf, loadHidden, loadHiddenSent, markHiddenSent, notPrivateSql, withoutPrivateLinks } from './privacy';
import { forgetMediaStates, getMediaState, LOCAL_MEDIA_COLUMNS, mediaBasePath, mediaColumns, mediaRef, setMediaState, type MediaUploader } from './media';

/**
 * The couple's sync (spec "Data"; Pawfetti's Family Sharing engine, adapted). Every shared table syncs
 * to one server table as JSON rows through `everus_push` / `everus_pull`, which check membership and
 * enforce the reveals (a partner's answer, a locked capsule item, a note not yet due never reach this
 * phone early). One run:
 *
 * 1. **pull** every row changed since the stored cursor (stepped back 5 s on the first run of a session,
 *    because rows can commit slightly out of `server_at` order) and apply it;
 * 2. **push** the outbox (rows written here: `db/write.ts` queues them), parents first, in batches;
 * 3. **pull again** if anything was pushed: answering a question reveals the partner's answer, which the
 *    server makes visible by moving it past this phone's cursor.
 *
 * Pulling first is what makes conflicts visible: a row this phone changed and hasn't pushed, that the
 * partner also changed, arrives while it is still in the outbox. **The server's version is kept and this
 * phone's is saved to `sync_conflicts`** ("Edited by both of you", "Use my version"); nothing is lost
 * silently. Otherwise the newer `updated_at` wins.
 *
 * A failed request throws and leaves every change waiting (an outbox entry is removed only after the
 * server took it, and only if the row wasn't changed again meanwhile). `not_member` means this phone
 * is no longer in the couple (unlinked by the partner, or replaced by a reconnect): the outbox is
 * dropped so nothing is pushed into a couple this phone left, and the phone is solo again; its rows stay
 * as the archive.
 */

export const PUSH_BATCH = 500;
export const PULL_PAGE = 500;
const STEP_BACK_MS = 5000;
const MAX_PAGES = 1000;
const CURSOR_KEY = 'cursor';

const TABLE_ORDER = new Map<string, number>(SYNCED_TABLES.map((table, index) => [table.name, index]));
/** Sent outside `data` (or not at all). */
const BOOKKEEPING = new Set(['id', 'updated_at', 'updated_by', 'deleted_at']);

type Row = Record<string, unknown>;
type OutboxEntry = { tbl: string; id: string; queued_at: string };

export type SyncDeps = {
  db: SQLiteDatabase;
  /** This phone's member id. */
  me: string;
  coupleId: string;
  server: Pick<CoupleServer, 'push' | 'pull'>;
  /** Uploads files before their rows are pushed; without one, rows go without new files. */
  media?: MediaUploader | null;
  batchSize?: number;
  pageSize?: number;
  now?: () => Date;
  /** Step the cursor back 5 s before pulling. Default: on the first run for this database in this app session. */
  stepBack?: boolean;
  /** This phone turned out not to be in the couple any more (after the local cleanup). Default: the saved state becomes solo. */
  onLeft?: (coupleId: string) => void;
};

export type SyncResult = {
  /** Rows the server sent. */
  pulled: number;
  /** Of those, rows written here. */
  applied: number;
  /** Rows the server took from this phone's outbox. */
  pushed: number;
  /** Local edits kept aside because the partner's version arrived first. */
  conflicts: number;
  /** This phone isn't in the couple any more. */
  left: boolean;
};

const EMPTY = { pulled: 0, applied: 0, conflicts: 0 };

const steppedBack = new WeakSet<SQLiteDatabase>();

const warn = (...args: unknown[]) => {
  if (__DEV__ && process.env.NODE_ENV !== 'test') console.warn('[couple]', ...args);
};

// ——— Cursor ———

async function readCursor(db: SQLiteDatabase, coupleId: string): Promise<PullCursor> {
  const row = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM sync_state WHERE key = ?', CURSOR_KEY);
  if (!row?.value) return START_CURSOR;
  try {
    const saved = JSON.parse(row.value) as Partial<PullCursor> & { coupleId?: string };
    // A cursor of another couple (relinked) means nothing here.
    if (saved.coupleId !== coupleId || typeof saved.since !== 'string') return START_CURSOR;
    return { since: saved.since, afterTbl: saved.afterTbl ?? '', afterId: saved.afterId ?? '' };
  } catch {
    return START_CURSOR;
  }
}

async function writeCursor(db: SQLiteDatabase, coupleId: string, cursor: PullCursor): Promise<void> {
  await db.runAsync('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', CURSOR_KEY, JSON.stringify({ coupleId, ...cursor }));
}

function stepBack(cursor: PullCursor): PullCursor {
  if (cursor.since === null) return cursor;
  return { since: new Date(Date.parse(cursor.since) - STEP_BACK_MS).toISOString(), afterTbl: '', afterId: '' };
}

// ——— Values ———

/** How SQLite stores a value, so a pulled value and a local one compare equal when they are. */
function normalized(value: unknown): string {
  if (value === undefined || value === null) return 'null';
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (typeof value === 'object') return JSON.stringify(JSON.stringify(value));
  return JSON.stringify(value);
}

/** Whether the incoming row says something other than the local one (stamps and file paths aside). */
function differs(table: string, local: Row, incoming: Row): boolean {
  if (local.deleted_at !== null && local.deleted_at !== undefined) return true;
  const remote = new Set(mediaColumns(table).map(([, column]) => column));
  for (const [column, value] of Object.entries(incoming)) {
    if (BOOKKEEPING.has(column) || column === 'created_at' || LOCAL_MEDIA_COLUMNS.has(column) || remote.has(column)) continue;
    if (!(column in local)) continue;
    if (normalized(local[column]) !== normalized(value)) return true;
  }
  return false;
}

/**
 * Columns left out of a push while they are null, so a row that doesn't use them is sent exactly as before the column existed (an
 * older server or app is never shown something new): a note's envelope style (Pro, migration v11) is set once when it is sent
 * and notes aren't edited afterwards, so "null" always means "the default envelope".
 */
const OMIT_WHEN_NULL: Readonly<Record<string, readonly string[]>> = { notes: ['envelope'] };

/** A local row as it is pushed: its columns minus the bookkeeping and this phone's file paths, plus the ids the server's rules read. */
export function toPushRecord(table: SyncedTable, row: Row, me: string): PushRecord {
  const local = new Set(mediaColumns(table).map(([column]) => column));
  const data: Row = {};
  for (const [column, value] of Object.entries(row)) {
    if (BOOKKEEPING.has(column) || local.has(column)) continue;
    if (value === null && OMIT_WHEN_NULL[table]?.includes(column)) continue;
    data[column] = value;
  }
  const writer = typeof row.updated_by === 'string' && row.updated_by !== '' ? row.updated_by : me;
  // The local tables have no sender / author column: the member who last wrote the row is it (only the
  // sender edits a note, only the author a capsule item; the server refuses anyone else's).
  if (table === 'notes') data.from_member = writer;
  if (table === 'capsule_items') data.created_by = writer;
  return { tbl: table, id: String(row.id), data, updated_at: String(row.updated_at), updated_by: me, deleted: row.deleted_at !== null && row.deleted_at !== undefined };
}

async function saveConflict(db: SQLiteDatabase, table: string, rowId: string, mine: Row, now: string): Promise<void> {
  // One per row: the latest of this phone's versions.
  await db.runAsync('DELETE FROM sync_conflicts WHERE tbl = ? AND row_id = ?', table, rowId);
  await db.runAsync('INSERT INTO sync_conflicts (id, tbl, row_id, mine, created_at) VALUES (?, ?, ?, ?, ?)', newId(), table, rowId, JSON.stringify(mine), now);
}

// ——— Pull ———

type Outcome = 'skipped' | 'applied' | 'conflict';

/** The pulled row's columns for this phone: data, stamps, and the local file kept only while its ref is unchanged. */
async function incomingRow(db: SQLiteDatabase, table: SyncedTable, record: PulledRecord, updatedAt: string, local: Row | null): Promise<Row> {
  const localFiles = new Set(mediaColumns(table).map(([column]) => column));
  const values: Row = { ...(local ?? {}) };
  for (const [column, value] of Object.entries(record.data)) {
    if (BOOKKEEPING.has(column) || localFiles.has(column)) continue;
    values[column] = value;
  }
  values.id = record.id;
  values.updated_at = updatedAt;
  values.updated_by = record.updated_by || null;
  values.deleted_at = null;
  if (typeof values.created_at !== 'string') values.created_at = updatedAt;
  for (const [column, remote] of mediaColumns(table)) {
    // A row from an app that doesn't send this ref leaves the local file alone.
    if (!(remote in record.data)) continue;
    const ref = typeof record.data[remote] === 'string' ? (record.data[remote] as string) : null;
    const known = await getMediaState(db, table, record.id, column);
    if (ref !== null && known?.ref === ref) continue;
    // Another file (or none): the local copy is stale; the new one is downloaded when shown.
    values[column] = null;
    if (known) await setMediaState(db, table, record.id, column, null);
  }
  return values;
}

async function applyOne(db: SQLiteDatabase, table: SyncedTable, record: PulledRecord, me: string, now: string): Promise<Outcome> {
  const incomingMs = Date.parse(record.updated_at);
  if (!Number.isFinite(incomingMs)) return 'skipped';
  const updatedAt = new Date(incomingMs).toISOString();
  const local = await db.getFirstAsync<Row>(`SELECT * FROM ${table} WHERE id = ?`, record.id);
  const queued = await db.getFirstAsync<{ queued_at: string }>('SELECT queued_at FROM sync_outbox WHERE tbl = ? AND id = ?', table, record.id);
  const fromPartner = record.updated_by !== me;
  const localMs = local ? Date.parse(String(local.updated_at)) : NaN;
  const newer = !local || !Number.isFinite(localMs) || incomingMs > localMs;
  const unqueue = () => db.runAsync('DELETE FROM sync_outbox WHERE tbl = ? AND id = ?', table, record.id);

  if (record.deleted) {
    // Nothing here to remove (a tombstone carries no content to insert).
    if (!local || (local.deleted_at !== null && local.deleted_at !== undefined)) return 'skipped';
    const conflict = !!queued && fromPartner;
    if (!conflict && !newer) return 'skipped';
    if (conflict) await saveConflict(db, table, record.id, local, now);
    if (queued) await unqueue();
    await applyRemoteRowInTransaction(db, table, { ...local, updated_at: updatedAt, updated_by: record.updated_by || null, deleted_at: updatedAt });
    return conflict ? 'conflict' : 'applied';
  }

  const values = await incomingRow(db, table, record, updatedAt, local);
  if (queued && fromPartner && local) {
    // The partner changed it too and theirs reached the server first: theirs is kept, mine set aside.
    const conflict = differs(table, local, values);
    if (conflict) await saveConflict(db, table, record.id, local, now);
    await unqueue();
    await applyRemoteRowInTransaction(db, table, values);
    return conflict ? 'conflict' : 'applied';
  }
  if (!newer) return 'skipped';
  if (queued) await unqueue();
  await applyRemoteRowInTransaction(db, table, values);
  return 'applied';
}

/** One page in one transaction, parents first, with the cursor moved past it. */
async function applyPage(db: SQLiteDatabase, records: PulledRecord[], me: string, coupleId: string, cursor: PullCursor, now: string): Promise<{ applied: number; conflicts: number }> {
  // The newest copy of each row (a page read across the step-back can hold one twice).
  const latest = new Map<string, PulledRecord>();
  for (const record of records) {
    if (!isSynced(record.tbl)) continue;
    const key = `${record.tbl}|${record.id}`;
    const seen = latest.get(key);
    if (!seen || Date.parse(seen.server_at) <= Date.parse(record.server_at)) latest.set(key, record);
  }
  const ordered = [...latest.values()].sort((a, b) => (TABLE_ORDER.get(a.tbl) ?? 0) - (TABLE_ORDER.get(b.tbl) ?? 0));
  let applied = 0;
  let conflicts = 0;
  await runInTransaction(db, async () => {
    for (const record of ordered) {
      try {
        const outcome = await applyOne(db, record.tbl as SyncedTable, record, me, now);
        if (outcome !== 'skipped') applied += 1;
        if (outcome === 'conflict') conflicts += 1;
      } catch (error) {
        // One row this phone can't take (a newer app's row missing a column this one needs) doesn't stop the rest.
        warn('could not apply', record.tbl, error instanceof Error ? error.message : error);
      }
    }
    await writeCursor(db, coupleId, cursor);
  });
  return { applied, conflicts };
}

async function pull(deps: SyncDeps, back: boolean): Promise<typeof EMPTY> {
  const { db, server, coupleId, me } = deps;
  const pageSize = deps.pageSize ?? PULL_PAGE;
  const now = (deps.now?.() ?? new Date()).toISOString();
  let cursor = await readCursor(db, coupleId);
  if (back) cursor = stepBack(cursor);
  const total = { ...EMPTY };
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const records = await server.pull(cursor, pageSize);
    if (records.length === 0) break;
    const last = records[records.length - 1];
    cursor = { since: last.server_at, afterTbl: last.tbl, afterId: last.id };
    const result = await applyPage(db, records, me, coupleId, cursor, now);
    total.pulled += records.length;
    total.applied += result.applied;
    total.conflicts += result.conflicts;
    if (records.length < pageSize) break;
  }
  // Every screen reads again; 'sync' so these rows aren't taken for new local changes to send.
  if (total.applied > 0) notifyDataChanged('sync');
  return total;
}

// ——— Push ———

async function removeEntry(db: SQLiteDatabase, entry: OutboxEntry): Promise<void> {
  // Only that version: a row written again meanwhile stays queued.
  await db.runAsync('DELETE FROM sync_outbox WHERE tbl = ? AND id = ? AND queued_at = ?', entry.tbl, entry.id, entry.queued_at);
}

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : null);

/**
 * Uploads the row's new files and writes their refs on the row (no new `updated_at`, not queued: the
 * upload isn't a change of its own). Returns false when the row must wait for a later run.
 */
async function prepareMedia(deps: SyncDeps & { media: MediaUploader }, table: SyncedTable, row: Row): Promise<boolean> {
  const { db, media, coupleId } = deps;
  const id = String(row.id);
  const version = () => (deps.now?.() ?? new Date()).getTime();
  const upload = async (uri: string, column: string, variant: 'full' | 'thumb') => {
    try {
      return await media.upload({ uri, basePath: mediaBasePath(coupleId, table, id, column), variant });
    } catch (error) {
      if (isCoupleError(error, 'network') || isCoupleError(error, 'not_member')) throw error;
      warn('upload failed', table, column, error instanceof Error ? error.message : error);
      return undefined;
    }
  };
  for (const [column, remote] of mediaColumns(table)) {
    const uri = text(row[column]);
    const ref = text(row[remote]);
    const known = await getMediaState(db, table, id, column);
    if (uri) {
      if (known && known.uri === uri) continue;
      const path = await upload(uri, column, column === 'thumb_uri' ? 'thumb' : 'full');
      if (path === undefined) return false;
      // The file is gone from the phone: the row goes as it is.
      if (path === null) continue;
      const nextRef = mediaRef(path, version());
      await runInTransaction(db, async () => {
        await db.runAsync(`UPDATE ${table} SET ${remote} = ? WHERE id = ?`, nextRef, id);
        await setMediaState(db, table, id, column, { uri, ref: nextRef });
      });
      row[remote] = nextRef;
      // A photo saved without its own thumbnail gets one (lists load these first).
      if (table === 'memory_media' && column === 'uri' && row.kind === 'photo' && !text(row.thumb_uri)) {
        const thumbPath = await upload(uri, 'thumb_uri', 'thumb');
        if (thumbPath === undefined) return false;
        if (thumbPath) {
          const thumbRef = mediaRef(thumbPath, version());
          await runInTransaction(db, async () => {
            await db.runAsync('UPDATE memory_media SET thumb_remote_path = ? WHERE id = ?', thumbRef, id);
            // No local thumbnail file: `uri: null` marks it as made from the photo, not removed.
            await setMediaState(db, table, id, 'thumb_uri', { uri: null, ref: thumbRef });
          });
          row.thumb_remote_path = thumbRef;
        }
      }
    } else if (ref && known && known.uri !== null) {
      // The file was removed on this phone: the couple's copy goes too.
      await runInTransaction(db, async () => {
        await db.runAsync(`UPDATE ${table} SET ${remote} = NULL WHERE id = ?`, id);
        await setMediaState(db, table, id, column, null);
      });
      row[remote] = null;
    }
  }
  return true;
}

async function push(deps: SyncDeps): Promise<number> {
  const { db, server, me } = deps;
  const batchSize = Math.min(deps.batchSize ?? PUSH_BATCH, PUSH_BATCH);
  const entries = (await db.getAllAsync<OutboxEntry>('SELECT tbl, id, queued_at FROM sync_outbox')).sort(
    (a, b) => (TABLE_ORDER.get(a.tbl) ?? Infinity) - (TABLE_ORDER.get(b.tbl) ?? Infinity) || a.queued_at.localeCompare(b.queued_at) || a.id.localeCompare(b.id),
  );
  let sent = 0;
  // Shared / Only me: what stays on this phone, and which deletions the partner already has (see ./privacy).
  const hidden = await loadHidden(db);
  const hiddenSent = await loadHiddenSent(db);
  const nowHidden: { table: string; id: string }[] = [];
  const nowShared: { table: string; id: string }[] = [];
  for (let start = 0; start < entries.length; start += batchSize) {
    let pending: { entry: OutboxEntry; record: PushRecord; hiddenOwner?: { table: string; id: string }; sharedOwner?: { table: string; id: string } }[] = [];
    for (const entry of entries.slice(start, start + batchSize)) {
      if (!isSynced(entry.tbl)) {
        await removeEntry(db, entry);
        continue;
      }
      const table = entry.tbl;
      const row = await db.getFirstAsync<Row>(`SELECT * FROM ${table} WHERE id = ?`, entry.id);
      // Gone (re-keyed under another id), or a row the server could never take.
      if (!row || !Number.isFinite(Date.parse(String(row.updated_at)))) {
        await removeEntry(db, entry);
        continue;
      }
      const live = row.deleted_at === null || row.deleted_at === undefined;
      const owners = live ? hiddenOwnersOf(table, row, hidden) : [];
      if (owners.length > 0) {
        // Private: never sent. One deletion with no content goes for the owner (and what hangs off it) until the
        // partner is known to have it, so a copy they already hold disappears; edits after that send nothing.
        if (owners.every((owner) => hiddenSent.has(`${owner.table}:${owner.id}`))) {
          await removeEntry(db, entry);
          continue;
        }
        const record: PushRecord = { tbl: table, id: String(row.id), data: {}, updated_at: String(row.updated_at), updated_by: me, deleted: true };
        pending.push({ entry, record, hiddenOwner: owners.find((owner) => owner.table === table && owner.id === String(row.id)) });
        continue;
      }
      if (deps.media && live) {
        if (!(await prepareMedia({ ...deps, media: deps.media }, table, row))) continue;
      }
      const record = toPushRecord(table, row, me);
      record.data = withoutPrivateLinks(table, record.data, hidden);
      pending.push({ entry, record, sharedOwner: live && (PRIVACY_TABLES as readonly string[]).includes(table) ? { table, id: String(row.id) } : undefined });
    }

    while (pending.length > 0) {
      try {
        await server.push(pending.map((item) => item.record));
        break;
      } catch (error) {
        // A table this server doesn't know yet (a new app version ahead of the SQL that allows its table, e.g. the Visit planner's
        // `visit_plans`): its rows stay queued, untouched, and go on a later run once the server takes them; the rest is retried now.
        // Dropping them as "malformed" would lose what the couple planned for good.
        const unknownTable = isCoupleError(error, 'bad_table') && error.detail ? error.detail.split('/')[0] : null;
        if (unknownTable && pending.some((item) => item.record.tbl === unknownTable)) {
          warn('server does not know the table yet', unknownTable);
          pending = pending.filter((item) => item.record.tbl !== unknownTable);
          continue;
        }
        // One malformed row refuses the batch: that row is dropped (it can never go) and the rest retried.
        const refused = isCoupleError(error, 'bad_record') && error.detail ? error.detail : null;
        const bad = refused ? pending.find((item) => `${item.record.tbl}/${item.record.id}` === refused) : undefined;
        if (!bad) throw error;
        warn('server refused', refused);
        await removeEntry(db, bad.entry);
        pending = pending.filter((item) => item !== bad);
      }
    }
    if (pending.length === 0) continue;
    await runInTransaction(db, async () => {
      for (const { entry } of pending) await removeEntry(db, entry);
    });
    for (const item of pending) {
      if (item.hiddenOwner) nowHidden.push(item.hiddenOwner);
      if (item.sharedOwner) nowShared.push(item.sharedOwner);
    }
    sent += pending.length;
  }
  // Marked once the whole run is through, so a child sent after its owner's batch still saw "not sent yet".
  await markHiddenSent(db, nowHidden);
  await clearHiddenSent(db, nowShared);
  return sent;
}

// ——— Linking helpers ———

/** Queues every live shared row (first link: this phone's whole story goes into the couple). Other people's `people` rows stay out. */
export async function enqueueAllShared(db: SQLiteDatabase, me: string, now: string): Promise<void> {
  for (const { name } of SYNCED_TABLES) {
    const onlyMe = name === 'people' ? ' AND id = ?' : '';
    await db.runAsync(
      `INSERT INTO sync_outbox (tbl, id, queued_at) SELECT ?, id, ? FROM ${name} WHERE deleted_at IS NULL${onlyMe}${notPrivateSql(name)} ON CONFLICT(tbl, id) DO UPDATE SET queued_at = excluded.queued_at`,
      ...(name === 'people' ? [name, now, me] : [name, now]),
    );
  }
}

/** This phone is out of the couple: nothing waits to be pushed, the cursor and file pairings start over. Rows stay (the archive). */
export async function leaveCoupleLocally(db: SQLiteDatabase): Promise<void> {
  await runInTransaction(db, async () => {
    await db.runAsync('DELETE FROM sync_outbox');
    await db.runAsync('DELETE FROM sync_state WHERE key = ?', CURSOR_KEY);
    await forgetMediaStates(db);
    await db.runAsync("DELETE FROM sync_state WHERE key LIKE 'hidden:%'");
  });
}

/** Starts the next pull from the beginning (a new couple, or a restore). */
export async function resetCursor(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM sync_state WHERE key = ?', CURSOR_KEY);
}

// ——— One run ———

/** The saved state turns solo, unless it already moved on to another couple. */
function markSolo(coupleId: string): void {
  const state = readCoupleState();
  if (state?.status === 'linked' && state.coupleId !== coupleId) return;
  saveCoupleState(SOLO);
}

export async function syncOnce(deps: SyncDeps): Promise<SyncResult> {
  const back = deps.stepBack ?? !steppedBack.has(deps.db);
  try {
    const first = await pull(deps, back);
    steppedBack.add(deps.db);
    const pushed = await push(deps);
    const second = pushed > 0 ? await pull(deps, false) : EMPTY;
    return { pulled: first.pulled + second.pulled, applied: first.applied + second.applied, pushed, conflicts: first.conflicts + second.conflicts, left: false };
  } catch (error) {
    if (!isCoupleError(error, 'not_member')) throw error;
    await leaveCoupleLocally(deps.db);
    (deps.onLeft ?? markSolo)(deps.coupleId);
    notifyDataChanged('sync');
    return { pulled: 0, applied: 0, pushed: 0, conflicts: 0, left: true };
  }
}
