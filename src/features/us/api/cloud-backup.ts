import { Directory, File, Paths } from 'expo-file-system';

import { kvGet, kvGetJson, kvRemove, kvSet, kvSetJson } from '@/lib/kv';

import { cloudProvider } from '../cloud/cloud-provider';
import { CloudError, type CloudBackupEntry, type CloudErrorCode } from '../cloud/types';
import { backupsToRemove, cloudBackupName } from '../lib/cloud-backup';
import type { BackupFile } from '../lib/backup';
import { cloudBackupTables } from './backup-data';
import { readBackupFile, writeBackupFile } from './backup-file';
import { uploadMediaToCloud } from './cloud-media';

/**
 * Backups to the phone's cloud (iCloud, `cloud/cloud-provider`): the same `.everus` document the backup file is, uploaded
 * to the app's private iCloud space, the newest few kept. A backup counts as done only once iCloud confirms the upload.
 */

/** How long Back up now waits for iCloud to confirm before calling it queued; checked this often. */
const UPLOAD_CONFIRM_MS = 60_000;
const UPLOAD_POLL_MS = 2_000;
const STATUS_KEY = 'backup:cloud:v1';
const DIRTY_KEY = 'backup:cloud-dirty:v1';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Waits for iCloud to confirm an upload: a copy on the phone isn't a backup. Still uploading after the wait: `queued`, tried again with the next change. */
async function confirmUploaded(name: string): Promise<void> {
  if (!cloudProvider.confirmUpload) return;
  const deadline = Date.now() + UPLOAD_CONFIRM_MS;
  for (;;) {
    const status = await cloudProvider.confirmUpload(name);
    if (status === 'uploaded') return;
    if (status === 'full') throw new CloudError('full');
    if (status === 'failed') throw new CloudError('failed');
    if (Date.now() >= deadline) throw new CloudError('queued');
    await wait(UPLOAD_POLL_MS);
  }
}

/** The last cloud backup that finished, and the last attempt's error (cleared by the next success). */
export type CloudBackupStatus = {
  lastSuccessAt: string | null;
  rows: number | null;
  /** Whether that backup carried the private journal, mood and Evy talks. */
  includedPrivate: boolean;
  /** Photos, videos and voice notes still waiting to be copied to iCloud (a long library takes a few runs). */
  mediaPending: number;
  lastError: CloudErrorCode | null;
  lastErrorAt: string | null;
};

const EMPTY_STATUS: CloudBackupStatus = { lastSuccessAt: null, rows: null, includedPrivate: false, mediaPending: 0, lastError: null, lastErrorAt: null };

export function readCloudStatus(): CloudBackupStatus {
  return { ...EMPTY_STATUS, ...kvGetJson<Partial<CloudBackupStatus>>(STATUS_KEY, {}) };
}

/** Something changed since the last cloud backup (set by every write; cleared by a backup). */
export function markCloudDirty(): void {
  kvSet(DIRTY_KEY, new Date().toISOString());
}

export function cloudDirtySince(): string | null {
  return kvGet(DIRTY_KEY);
}

let running: Promise<void> | null = null;

/** Makes a backup and uploads it; one at a time (a second call waits for the first). Throws a `CloudError`. */
export function backUpToCloud(includePrivate: boolean): Promise<void> {
  if (running) return running;
  running = (async () => {
    const startedDirty = cloudDirtySince();
    const now = new Date();
    try {
      const name = cloudBackupName(now);
      const { file, rows, createdAt, mediaPaths } = await writeBackupFile({ name, only: cloudBackupTables(includePrivate), embedMedia: false });
      await cloudProvider.upload(file.uri, name);
      await confirmUploaded(name);
      // The files themselves, each once, as files of their own: videos and every photo, never skipped for size.
      const media = await uploadMediaToCloud(mediaPaths);
      // Only the newest few stay; one that can't be removed is no harm.
      const backups = await cloudProvider.list().catch(() => [] as CloudBackupEntry[]);
      for (const old of backupsToRemove(backups)) await cloudProvider.remove(old);
      if (file.exists) file.delete();
      kvSetJson(STATUS_KEY, { lastSuccessAt: createdAt, rows, includedPrivate: includePrivate, mediaPending: media.pending, lastError: null, lastErrorAt: null } satisfies CloudBackupStatus);
      // A change made while this ran stays to back up next time; so do files still waiting to be copied.
      if (cloudDirtySince() === startedDirty && media.unfinished === 0) kvRemove(DIRTY_KEY);
    } catch (error) {
      const code: CloudErrorCode = error instanceof CloudError ? error.code : 'failed';
      kvSetJson(STATUS_KEY, { ...readCloudStatus(), lastError: code, lastErrorAt: now.toISOString() } satisfies CloudBackupStatus);
      throw error instanceof CloudError ? error : new CloudError('failed');
    } finally {
      running = null;
    }
  })();
  return running;
}

/** The newest backup in the cloud, or null when there's none for this account. */
export async function latestCloudBackup(): Promise<CloudBackupEntry | null> {
  const backups = await cloudProvider.list();
  return [...backups].sort((a, b) => Date.parse(b.modified) - Date.parse(a.modified))[0] ?? null;
}

/** Downloads a cloud backup and reads it (nothing on the phone is changed yet); `restoreBackup` then merges it in. */
export async function prepareCloudRestore(entry: CloudBackupEntry): Promise<BackupFile> {
  const directory = new Directory(Paths.cache, 'cloud-restore');
  if (directory.exists) directory.delete();
  directory.create({ intermediates: true });
  const file = new File(directory, 'backup.everus');
  await cloudProvider.download(entry, file.uri);
  try {
    return await readBackupFile(file);
  } finally {
    if (directory.exists) directory.delete();
  }
}
