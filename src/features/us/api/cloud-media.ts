import { Directory, File } from 'expo-file-system';

import { kvGet, kvSet } from '@/lib/kv';
import { mediaUri } from '@/lib/media';

import { cloudProvider } from '../cloud/cloud-provider';
import { CloudError } from '../cloud/types';
import { cloudMediaPath, parseCopied, serializeCopied, transferMedia } from '../lib/cloud-media';

/**
 * The files half of the iCloud backup: every kept photo, video and voice note goes into the app's iCloud container as
 * its own file (once), and a new phone brings back what it is missing. See `lib/cloud-media.ts` for why not inside the
 * backup document.
 */

const COPIED_KEY = 'backup:cloud-media-copied:v1';
const WANTED_KEY = 'backup:cloud-media-wanted:v1';
/** One run's time: the rest continues on the next backup or launch. */
const BUDGET_MS = 4 * 60_000;
const DOWNLOAD_TIMEOUT_SECONDS = 90;

const localFile = (stored: string): File | null => {
  const uri = mediaUri(stored);
  return uri ? new File(uri) : null;
};

/** `pending`: not copied yet (failed or out of time); `unfinished`: the ones this run ran out of time for (another run will do them). */
export type MediaUploadResult = { copied: number; pending: number; unfinished: number };

/** Copies the files these rows point at into iCloud, the ones not copied before. Throws `CloudError('full')` when iCloud storage is full. */
export async function uploadMediaToCloud(storedPaths: readonly string[]): Promise<MediaUploadResult> {
  if (!cloudProvider.uploadMedia) return { copied: 0, pending: 0, unfinished: 0 };
  const copiedBefore = parseCopied(kvGet(COPIED_KEY));
  const copied = new Set(copiedBefore);
  const todo = storedPaths.filter((path) => !copied.has(path) && cloudMediaPath(path));
  const upload = cloudProvider.uploadMedia;
  let result: Awaited<ReturnType<typeof transferMedia>>;
  try {
    result = await transferMedia(
      todo,
      async (stored) => {
        const file = localFile(stored);
        const relative = cloudMediaPath(stored);
        // A file this phone doesn't have (a partner's photo not downloaded yet) isn't this backup's to copy.
        if (!file?.exists || !relative) return true;
        try {
          await upload(file.uri, relative);
        } catch (error) {
          // A full iCloud ends the run (the next file would fail the same way); one unreadable file is only retried later.
          if (error instanceof CloudError && error.code === 'full') throw error;
          return false;
        }
        // Remembered at once, so a run that ends early (full, killed) keeps what it copied.
        copied.add(stored);
        return true;
      },
      BUDGET_MS,
    );
  } finally {
    if (copied.size !== copiedBefore.size) kvSet(COPIED_KEY, serializeCopied(copied));
  }
  return { copied: result.done.length, pending: result.failed.length + result.notTried.length, unfinished: result.notTried.length };
}

/**
 * Fetches the files these paths name that this phone doesn't have from iCloud (a new phone after a restore). Whatever
 * isn't back yet is remembered and continued by `resumeCloudMediaRestore`. Never throws.
 */
export async function restoreMissingMediaFromCloud(storedPaths: readonly string[]): Promise<void> {
  const wanted = new Set([...parseCopied(kvGet(WANTED_KEY)), ...storedPaths]);
  kvSet(WANTED_KEY, serializeCopied(wanted));
  await resumeCloudMediaRestore();
}

let resuming: Promise<void> | null = null;

/** Continues bringing back files from iCloud (every launch and return to the app); one at a time, and quiet when nothing is wanted. */
export function resumeCloudMediaRestore(): Promise<void> {
  resuming ??= (async () => {
    const download = cloudProvider.downloadMedia;
    const wanted = [...parseCopied(kvGet(WANTED_KEY))];
    if (!download || wanted.length === 0) return;
    const still: string[] = [];
    const missing = wanted.filter((stored) => {
      const file = localFile(stored);
      return !!file && !file.exists && cloudMediaPath(stored);
    });
    const result = await transferMedia(
      missing,
      async (stored) => {
        const file = localFile(stored);
        const relative = cloudMediaPath(stored);
        if (!file || !relative) return true;
        try {
          const folder = file.parentDirectory;
          if (!folder.exists) new Directory(folder.uri).create({ intermediates: true, idempotent: true });
          await download(relative, file.uri, DOWNLOAD_TIMEOUT_SECONDS);
          return true;
        } catch {
          // Not in iCloud (yet, or ever): the partner's sync may still bring it; asked again on the next launch.
          still.push(stored);
          return true;
        }
      },
      BUDGET_MS,
    ).catch(() => null);
    const left = new Set([...still, ...(result?.notTried ?? [])]);
    kvSet(WANTED_KEY, serializeCopied(left));
  })()
    .catch(() => undefined)
    .finally(() => {
      resuming = null;
    });
  return resuming;
}
