import { kvGet, kvRemove, kvSet } from '@/lib/kv';

/**
 * Small facts about the connection kept on this phone (key-value store), beside what `@/features/couple` saves.
 *
 * `couple:archive-pending` (the lead's privacy rule): set when this phone stops sharing (Unlink here, or the partner
 * unlinked). While set, Connect first asks to start a new story, so an earlier couple's shared story is never sent
 * to a new partner. Cleared by "Start fresh".
 */
export const ARCHIVE_PENDING_KEY = 'couple:archive-pending';
const CONNECTED_SINCE_PREFIX = 'us:connected-since:';

export function isArchivePending(): boolean {
  return kvGet(ARCHIVE_PENDING_KEY) === '1';
}

export function markArchivePending(): void {
  kvSet(ARCHIVE_PENDING_KEY, '1');
}

export function clearArchivePending(): void {
  kvRemove(ARCHIVE_PENDING_KEY);
}

/** The day (`YYYY-MM-DD`) this phone first saw itself connected in `coupleId`; null if never noted. */
export function connectedSince(coupleId: string): string | null {
  return kvGet(CONNECTED_SINCE_PREFIX + coupleId);
}

/** Notes the day once; later calls keep the first day. */
export function noteConnected(coupleId: string, day: string): void {
  if (!kvGet(CONNECTED_SINCE_PREFIX + coupleId)) kvSet(CONNECTED_SINCE_PREFIX + coupleId, day);
}
