import { nativeApplicationVersion } from 'expo-application';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { getDb } from '@/db/init';
import { readCoupleState, requestSync } from '@/features/couple';
import { notifyDataChanged } from '@/lib/data-changed';
import { localDay } from '@/lib/dates';
import { mediaUri } from '@/lib/media';
import { myMemberId } from '@/lib/member';

import { backupFileName, countBackupRows, mayRestoreWhileLinked, parseBackup, planMedia, serializeBackup, type BackupFile, type BackupMedia } from '../lib/backup';
import { BACKUP_TABLES, mediaPathsOf, readBackupTables, restoreBackupRows } from './backup-data';
import { restoreMissingMediaFromCloud } from './cloud-media';

/** Files and sharing for the `.everus` backup (the pure rules are `lib/backup.ts`, the rows `backup-data.ts`). */

export type ExportResult = { rows: number; skippedMedia: number };

/** `sharing_unavailable`: the phone can't share files; `other_couple`: a connected phone was given another couple's backup. */
export class BackupFlowError extends Error {
  constructor(readonly reason: 'sharing_unavailable' | 'other_couple') {
    super(reason);
    this.name = 'BackupFlowError';
  }
}

function sizeOf(stored: string): number | null {
  try {
    const uri = mediaUri(stored);
    if (!uri) return null;
    const file = new File(uri);
    return file.exists ? (file.size ?? null) : null;
  } catch {
    return null;
  }
}

export type WriteBackupOptions = {
  /** The file's name in the cache folder; the day's `EverUs backup …` by default. */
  name?: string;
  /** Which tables go in; every user table by default (a cloud backup leaves the private space out unless asked). */
  only?: readonly string[];
  /**
   * Whether the photos are written into the file (the shareable `.everus`, which has size caps). The iCloud backup passes
   * false: its files are copied to iCloud one by one (`api/cloud-media.ts`), so videos and every photo are kept.
   */
  embedMedia?: boolean;
};

/** Builds the backup file in the cache folder (replacing an earlier one of the same name) and returns it with its counts. */
export async function writeBackupFile(options: WriteBackupOptions = {}): Promise<{ file: File; rows: number; skippedMedia: number; createdAt: string; mediaPaths: string[] }> {
  const db = getDb();
  const tables = await readBackupTables(db, options.only);
  const mediaPaths = mediaPathsOf(tables);
  const embedding = options.embedMedia !== false;
  const { embed, skip } = embedding ? planMedia(mediaPaths.map((path) => ({ path, size: sizeOf(path) }))) : { embed: [], skip: [] };
  const media: BackupMedia[] = [];
  const skippedMedia = [...skip];
  for (const path of embed) {
    try {
      media.push({ path, base64: await new File(mediaUri(path)!).base64() });
    } catch {
      skippedMedia.push(path);
    }
  }
  const state = readCoupleState();
  const createdAt = new Date().toISOString();
  const text = serializeBackup({
    createdAt,
    appVersion: nativeApplicationVersion ?? null,
    memberId: myMemberId(),
    coupleId: state?.status === 'linked' ? state.coupleId : null,
    tables,
    media,
    skippedMedia,
  });
  const file = new File(Paths.cache, options.name ?? backupFileName(localDay(new Date())));
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  return { file, rows: countBackupRows({ tables }), skippedMedia: skippedMedia.length, createdAt, mediaPaths };
}

/** Writes the backup, then opens the share sheet (Save to Files, AirDrop, Drive, mail). */
export async function exportBackup(dialogTitle: string): Promise<ExportResult> {
  if (!(await Sharing.isAvailableAsync())) throw new BackupFlowError('sharing_unavailable');
  const { file, rows, skippedMedia } = await writeBackupFile();
  // iOS keeps the .everus name from the file itself; a MIME type there would rename it. Android's share intent needs one.
  await Sharing.shareAsync(file.uri, process.env.EXPO_OS === 'android' ? { mimeType: 'application/octet-stream', dialogTitle } : { dialogTitle });
  return { rows, skippedMedia };
}

/** Opens the system file picker and reads the chosen backup; null when cancelled. Throws `BackupError` for a bad file. */
export async function pickBackupFile(): Promise<BackupFile | null> {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  return readBackupFile(picked.result);
}

/** Reads and checks a backup file already on the phone (the one picked, or one downloaded from the cloud). */
export async function readBackupFile(file: File): Promise<BackupFile> {
  return parseBackup(await file.text(), BACKUP_TABLES);
}

/** Writes the backup's embedded files that this phone doesn't have (a file already here is never replaced). */
async function restoreMedia(media: readonly BackupMedia[]): Promise<void> {
  for (const { path, base64 } of media) {
    const uri = mediaUri(path);
    if (!uri) continue;
    const file = new File(uri);
    if (file.exists) continue;
    const folder = file.parentDirectory;
    if (!folder.exists) new Directory(folder.uri).create({ intermediates: true, idempotent: true });
    file.create();
    await file.write(base64, { encoding: 'base64' });
  }
}

/**
 * Restores a parsed backup into this phone by merging (only what's missing is added). A connected phone takes only a
 * backup made in its own couple, so an earlier relationship's story can never reach the current partner.
 */
export async function restoreBackup(backup: BackupFile): Promise<{ added: number }> {
  const state = readCoupleState();
  const coupleId = state?.status === 'linked' ? state.coupleId : null;
  if (!mayRestoreWhileLinked(backup, coupleId)) throw new BackupFlowError('other_couple');
  await restoreMedia(backup.media);
  const result = await restoreBackupRows(getDb(), backup, myMemberId());
  notifyDataChanged();
  requestSync();
  // Files the backup document doesn't carry (an iCloud backup keeps them as files of their own) come back in the background.
  void restoreMissingMediaFromCloud(mediaPathsOf(backup.tables));
  return result;
}
