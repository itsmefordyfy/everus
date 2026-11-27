import { useEffect, useState, useSyncExternalStore } from 'react';

import { queryKeys } from '@/db/query-keys';
import type { SyncedTable } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { DEMO_PARTNER_ID, DEMO_PARTNER_NAME } from '@/lib/demo';
import { useAppSelector } from '@/store/hooks';
import { selectDemo, selectDemoPlus } from '@/store/settings-slice';

import type { CoupleErrorCode } from '../api/protocol';
import { countConflicts, listConflicts, type SyncConflict } from '../lib/conflicts';
import { coupleSnapshot, subscribeCouple } from '../lib/couple-store';
import { planOf, type Partner } from '../lib/state';
import { ensureLocalMedia } from '../sync/media';
import { getSyncState, subscribeSyncState, type SyncPhase } from '../sync/status';

export type CoupleView = {
  /** `unknown` only on a fresh install while `CoupleSync` asks the server (treat it as solo). */
  status: 'solo' | 'linked' | 'unknown';
  coupleId: string | null;
  partner: Partner | null;
  /** The couple's shared plans (whoever pays), running now. */
  plan: { plus: boolean; ai: boolean };
};

/**
 * The sample couple shown while Settings → Demo data is on: linked to Leo. It is on the Free plan unless the "Plus in demo" switch
 * is on (owner, 2026-11-25), so locks and paywalls show in demo just as they do for a Free couple.
 */
const DEMO_PARTNER = { memberId: DEMO_PARTNER_ID, name: DEMO_PARTNER_NAME };
const DEMO_COUPLE_FREE: CoupleView = { status: 'linked', coupleId: 'demo', partner: DEMO_PARTNER, plan: { plus: false, ai: false } };
const DEMO_COUPLE_PLUS: CoupleView = { status: 'linked', coupleId: 'demo', partner: DEMO_PARTNER, plan: { plus: true, ai: false } };

/** The couple as this phone knows it (the sample couple in demo). */
export function useCouple(): CoupleView {
  const { state } = useSyncExternalStore(subscribeCouple, coupleSnapshot);
  const demo = useAppSelector(selectDemo);
  const demoPlus = useAppSelector(selectDemoPlus);
  if (demo) return demoPlus ? DEMO_COUPLE_PLUS : DEMO_COUPLE_FREE;
  if (!state) return { status: 'unknown', coupleId: null, partner: null, plan: { plus: false, ai: false } };
  return { status: state.status, coupleId: state.coupleId, partner: state.partner, plan: planOf(state) };
}

/** This phone's member id (changes once on a reconnect). */
export function useMyMemberId(): string {
  return useSyncExternalStore(subscribeCouple, coupleSnapshot).memberId;
}

export type SyncStatusView = {
  phase: SyncPhase;
  lastSyncedAt: string | null;
  error: CoupleErrorCode | null;
  /** Edits set aside because the partner's version arrived first ("Edited by both of you"). */
  conflicts: number;
};

export function useSyncStatus(): SyncStatusView {
  const sync = useSyncExternalStore(subscribeSyncState, getSyncState);
  const conflicts = useDbQuery(queryKeys.syncConflicts, (db) => countConflicts(db));
  return { ...sync, conflicts: conflicts.data ?? 0 };
}

/** Every set-aside edit, or one row's (an item screen shows "Edited by both of you" when there is one). */
export function useConflicts(filter: { table?: SyncedTable; rowId?: string } = {}) {
  const key = filter.table && filter.rowId ? queryKeys.syncConflict(filter.table, filter.rowId) : [...queryKeys.syncConflicts, 'list', filter.table ?? null];
  return useDbQuery<SyncConflict[]>(key, (db) => listConflicts(filter, db));
}

/**
 * A file URI to show for a row's media column (see `ensureLocalMedia`): the local file, else the
 * couple's copy downloaded on first need. Null while loading, or when there's nothing to show.
 */
export function useLocalMedia(table: SyncedTable, id: string | null | undefined, column: string, refreshKey?: string | null): string | null {
  const [shown, setShown] = useState<{ key: string; uri: string | null } | null>(null);
  const key = id ? `${table}|${id}|${column}|${refreshKey ?? ''}` : '';
  useEffect(() => {
    if (!id) return;
    let current = true;
    void ensureLocalMedia(table, id, column)
      .catch(() => null)
      .then((uri) => {
        if (current) setShown({ key, uri });
      });
    return () => {
      current = false;
    };
  }, [table, id, column, key]);
  return shown?.key === key ? shown.uri : null;
}
