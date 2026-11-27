import { queryKeys } from '@/db/query-keys';
import { LIVE } from '@/db/read';
import { useDbQuery } from '@/db/use-db-query';
import { useMyMemberId } from '@/features/couple';
import { isMine, useNow } from '@/features/notes';

import { heartsByMonth, type HeartRow, type HeartsByMonth } from '../lib/hearts-month';

/**
 * Hearts sent and received this calendar month and the last, from the pulse notes on this phone (no table of its own). Null
 * while they load. Re-read whenever notes change (a heart sent, or one arriving by sync); the month is taken from the phone's
 * clock, so it rolls over by itself.
 */
export function useHeartsByMonth(enabled = true): HeartsByMonth | null {
  const me = useMyMemberId();
  const now = useNow(60_000);
  const query = useDbQuery(
    [...queryKeys.notes, 'hearts'],
    (db) => db.getAllAsync<HeartRow>(`SELECT kind, updated_by, created_at, deliver_at, deleted_at FROM notes WHERE kind = 'pulse' AND ${LIVE}`),
    { enabled },
  );
  return query.data ? heartsByMonth(query.data, (row) => isMine({ updated_by: row.updated_by ?? null }, me), now) : null;
}
