/**
 * The `.everus` backup file: one JSON document with every user table's rows (sync bookkeeping left out) and the
 * photos the rows point at, embedded as base64 up to a size cap. Pure: building, reading and checking the file, and
 * deciding which rows a restore adds. Reading and writing files and the database is `api/backup.ts`.
 *
 * A backup file comes from outside the app, so everything read from it is checked: table names against the known
 * list, rows must have a string id, values must be plain (text, number, null), media paths must stay inside the
 * documents folder.
 */

export const BACKUP_FORMAT = 'everus-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_EXTENSION = 'everus';

/** A cell as SQLite gives it back. */
export type BackupValue = string | number | null;
export type BackupRow = Record<string, BackupValue> & { id: string };

export type BackupMedia = {
  /** The stored form the rows use (`documents://<folder>/<file>`). */
  path: string;
  base64: string;
};

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  appVersion: string | null;
  /** The member id of the phone that made it, so a restore can make its rows this phone's. */
  memberId: string | null;
  /** The couple it was made in (null while solo): a linked phone restores only its own couple's backup. */
  coupleId: string | null;
  tables: Record<string, BackupRow[]>;
  media: BackupMedia[];
  /** Files left out (over the size cap, or missing), by stored path. */
  skippedMedia: string[];
};

export type BackupProblem = 'not_backup' | 'newer' | 'broken';

export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem);
    this.name = 'BackupError';
  }
}

export const isBackupError = (error: unknown): error is BackupError => error instanceof BackupError;

/** A file larger than this isn't embedded (most videos); photos are about 300 KB after `keepPhoto`. */
export const MAX_MEDIA_FILE_BYTES = 8 * 1024 * 1024;
/** All embedded files together stay under this, so the backup can be shared by mail or saved to Files. */
export const MAX_MEDIA_TOTAL_BYTES = 60 * 1024 * 1024;

const STORED_PREFIX = 'documents://';
const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

/** A stored path a restore may write to: under the documents folder, no climbing out, no odd characters. */
export function isSafeStoredPath(path: unknown): path is string {
  if (typeof path !== 'string' || !path.startsWith(STORED_PREFIX)) return false;
  const rest = path.slice(STORED_PREFIX.length);
  if (rest === '' || rest.length > 300 || rest.startsWith('/')) return false;
  return rest.split('/').every((part) => part !== '' && part !== '.' && part !== '..' && /^[A-Za-z0-9._-]+$/.test(part));
}

/** Which kept files go into the backup, smallest first so a cap leaves out the fewest; the rest are named as skipped. */
export function planMedia(files: readonly { path: string; size: number | null }[], caps = { file: MAX_MEDIA_FILE_BYTES, total: MAX_MEDIA_TOTAL_BYTES }): { embed: string[]; skip: string[] } {
  const embed: string[] = [];
  const skip: string[] = [];
  let total = 0;
  const unique = [...new Map(files.map((file) => [file.path, file])).values()];
  for (const file of unique.sort((a, b) => (a.size ?? Infinity) - (b.size ?? Infinity))) {
    if (file.size === null || file.size > caps.file || total + file.size > caps.total) skip.push(file.path);
    else {
      embed.push(file.path);
      total += file.size;
    }
  }
  return { embed, skip };
}

export type BackupInput = Omit<BackupFile, 'format' | 'version'>;

export function serializeBackup(input: BackupInput): string {
  const file: BackupFile = { format: BACKUP_FORMAT, version: BACKUP_VERSION, ...input };
  return JSON.stringify(file);
}

type Json = Record<string, unknown>;
const object = (value: unknown): Json | null => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : null);
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

function cleanRow(value: unknown): BackupRow | null {
  const row = object(value);
  if (!row || typeof row.id !== 'string' || row.id === '') return null;
  const clean: Record<string, BackupValue> = {};
  for (const [column, cell] of Object.entries(row)) {
    if (!IDENTIFIER.test(column)) continue;
    if (cell === null || typeof cell === 'string' || (typeof cell === 'number' && Number.isFinite(cell))) clean[column] = cell;
    else if (typeof cell === 'boolean') clean[column] = cell ? 1 : 0;
  }
  return clean as BackupRow;
}

/**
 * Reads a backup file's text, keeping only `knownTables` and well-formed rows and media. Throws `BackupError`:
 * `not_backup` (another file), `newer` (made by a later app version), `broken` (unreadable JSON).
 */
export function parseBackup(raw: string, knownTables: readonly string[]): BackupFile {
  let data: Json | null;
  try {
    data = object(JSON.parse(raw));
  } catch {
    throw new BackupError(raw.trimStart().startsWith('{') ? 'broken' : 'not_backup');
  }
  if (!data || data.format !== BACKUP_FORMAT) throw new BackupError('not_backup');
  if (typeof data.version !== 'number' || data.version < 1) throw new BackupError('broken');
  if (data.version > BACKUP_VERSION) throw new BackupError('newer');

  const known = new Set(knownTables);
  const tables: Record<string, BackupRow[]> = {};
  const rawTables = object(data.tables) ?? {};
  for (const [table, rows] of Object.entries(rawTables)) {
    if (!known.has(table) || !Array.isArray(rows)) continue;
    tables[table] = rows.map(cleanRow).filter((row): row is BackupRow => row !== null);
  }
  const media = (Array.isArray(data.media) ? data.media : []).flatMap((item): BackupMedia[] => {
    const entry = object(item);
    const base64 = text(entry?.base64);
    return entry && isSafeStoredPath(entry.path) && base64 && /^[A-Za-z0-9+/=\s]+$/.test(base64) ? [{ path: entry.path, base64 }] : [];
  });
  const skippedMedia = (Array.isArray(data.skippedMedia) ? data.skippedMedia : []).filter((path): path is string => typeof path === 'string');

  return {
    format: BACKUP_FORMAT,
    version: data.version,
    createdAt: text(data.createdAt) ?? '',
    appVersion: text(data.appVersion),
    memberId: text(data.memberId),
    coupleId: text(data.coupleId),
    tables,
    media,
    skippedMedia,
  };
}

/** How many rows a backup holds (what the restore confirmation names). */
export function countBackupRows(backup: Pick<BackupFile, 'tables'>): number {
  return Object.values(backup.tables).reduce((sum, rows) => sum + rows.length, 0);
}

/**
 * The rows a restore adds: only ids this phone doesn't have in that table (merge by id, nothing here is replaced),
 * each once even if the file repeats it, in the file's table order.
 */
export function planRestore(backup: Pick<BackupFile, 'tables'>, existing: (table: string) => ReadonlySet<string>): { table: string; row: BackupRow }[] {
  const plan: { table: string; row: BackupRow }[] = [];
  for (const [table, rows] of Object.entries(backup.tables)) {
    const have = existing(table);
    const seen = new Set<string>();
    for (const row of rows) {
      if (have.has(row.id) || seen.has(row.id)) continue;
      seen.add(row.id);
      plan.push({ table, row });
    }
  }
  return plan;
}

/** Whether a linked phone may take this backup: only one made in the same couple, or by this same phone while solo. */
export function mayRestoreWhileLinked(backup: Pick<BackupFile, 'coupleId'>, coupleId: string | null): boolean {
  return coupleId === null || backup.coupleId === coupleId;
}

/** `EverUs backup 2026-11-22.everus` */
export function backupFileName(day: string): string {
  return `EverUs backup ${day}.${BACKUP_EXTENSION}`;
}
