import { useSyncExternalStore } from 'react';

import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { dailyGate } from '@/features/connect';
import { useAnsweredByPartner } from '@/features/couple';
import { usePartner } from '@/features/notes';
import { useToday } from '@/hooks/use-today';
import { localDay } from '@/lib/dates';
import { kvGet, kvSet } from '@/lib/kv';

import { readFeedSource } from '../api/feed';
import { buildFeed, unreadCount, type FeedItem } from '../lib/feed';

const SEEN_KEY = 'activity:seen-at';

/** The moment the person last looked at the center (0 before the first look). */
export function readSeenAt(): number {
  const value = Number(kvGet(SEEN_KEY));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

// A small shared store, so Home's bell drops its count the moment the center marks things seen, with no effect or refocus needed.
let seen = readSeenAt();
const listeners = new Set<() => void>();

export function markSeen(at: number = Date.now()): void {
  kvSet(SEEN_KEY, String(at));
  seen = at;
  for (const listener of listeners) listener();
}

const subscribeSeen = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export type Activity = {
  items: readonly FeedItem[];
  /** How many are newer than the last look. */
  unread: number;
  loading: boolean;
  error: boolean;
  refetch: () => void;
  linked: boolean;
  now: Date;
};

/** The notifications feed and its unread count, from the partner's activity already on this phone. */
export function useActivity(): Activity {
  const partner = usePartner();
  const now = useToday();
  const today = localDay(now);
  const answered = useAnsweredByPartner();
  const partnerAnsweredToday = partner.linked && answered.includes(dailyGate(today));
  const seenAt = useSyncExternalStore(subscribeSeen, () => seen, () => seen);

  const query = useDbQuery(queryKeys.table('activity', `${partner.me}:${partner.memberId ?? ''}:${today}:${partnerAnsweredToday}`), (db) =>
    readFeedSource(db, { me: partner.me, partnerId: partner.linked ? partner.memberId : null, partnerName: partner.name, now, today, partnerAnsweredToday }),
  );
  const items = query.data ? buildFeed(query.data) : [];
  return { items, unread: unreadCount(items, seenAt), loading: query.isPending, error: query.isError, refetch: () => void query.refetch(), linked: partner.linked, now };
}
