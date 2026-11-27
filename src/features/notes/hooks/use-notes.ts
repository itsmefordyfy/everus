import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useMyMemberId } from '@/features/couple';

import { readInbox, readNote } from '../api/notes';
import { partitionNotes } from '../lib/inbox';
import { useNow } from './use-now';

/** The letters box: received, sent and scheduled, with unread marks; scheduled notes move to Sent as they come due. */
export function useNotesInbox() {
  const me = useMyMemberId();
  const now = useNow();
  const query = useDbQuery([...queryKeys.notes, 'inbox', me], (db) => readInbox(db, me));
  const inbox = query.data ? partitionNotes(query.data.notes, query.data.readIds, me, now) : null;
  return { inbox, reactions: query.data?.reactions ?? null, isPending: query.isPending, error: query.error, refetch: query.refetch, me, now };
}

/** How many received letters are unread (a badge for Connect or Home). */
export function useUnreadNotesCount(): number {
  return useNotesInbox().inbox?.unreadCount ?? 0;
}

/** The partner's latest "thinking of you", or null. */
export function useLatestPulse() {
  return useNotesInbox().inbox?.latestPulse ?? null;
}

export function useNote(id: string) {
  return useDbQuery(queryKeys.note(id), (db) => readNote(db, id));
}
