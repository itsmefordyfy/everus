import Storage from 'expo-sqlite/kv-store';

import { getDb } from '@/db/init';
import { deleteEverythingOnServer, unlinkOnServer } from '@/features/notify';
import { notifyDataChanged } from '@/lib/data-changed';
import { discardMedia } from '@/lib/media';
import { MEMBER_ID_KEY, myMemberId } from '@/lib/member';

import { clearArchivePending, markArchivePending } from '../lib/link-memory';
import { startFreshStory, wipeLocalDatabase } from './local-reset';

/**
 * The flows that end or reset something: unlink, start a new story after an earlier connection, and delete
 * everything. Database work is in `local-reset.ts` (tested); this file adds the server calls, files and key-value store.
 */

/** Unlinks through the couple route (which also deletes the couple's files; offline throws and nothing changes), then marks the archive so a next link starts fresh. */
export async function unlinkPartner(): Promise<void> {
  await unlinkOnServer();
  markArchivePending();
}

/** Removes the earlier couple's shared story from this phone (my profile and private space stay) and its files. */
export async function startFresh(): Promise<void> {
  const { files } = await startFreshStory(getDb(), myMemberId());
  files.forEach(discardMedia);
  clearArchivePending();
  notifyDataChanged();
}

/**
 * Empties the key-value store but the member id: a random id naming this phone, with nothing personal in it. Keeping
 * it means screens that already read it (`useMyMemberId`) stay right until the next launch; the server identity it
 * was paired with is forgotten by `deleteEverythingOnServer`.
 */
function wipeKeyValues(): void {
  for (const key of Storage.getAllKeysSync()) {
    if (key !== MEMBER_ID_KEY) Storage.removeItemSync(key);
  }
}

/**
 * Deletes everything: the couple's shared copy on the server, its photo files and this phone's identity
 * (`deleteEverythingOnServer`, which falls back to the database-only delete while the route isn't deployed), then every
 * table, the kept files and the key-value store on this phone. While connected the server step must succeed first (offline throws and
 * nothing is deleted); a phone that was never connected has nothing shared to remove, so a failed server call there
 * doesn't stop the local wipe. Settings in memory are reset by the caller (`useResetSettings`).
 */
export async function deleteEverythingOnPhone(linked: boolean): Promise<void> {
  try {
    await deleteEverythingOnServer();
  } catch (error) {
    if (linked) throw error;
  }
  const { files } = await wipeLocalDatabase(getDb());
  files.forEach(discardMedia);
  wipeKeyValues();
  notifyDataChanged();
}
