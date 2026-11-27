import { kvGet, kvSet } from '@/lib/kv';

import type { CoupleErrorCode } from '../api/protocol';

/**
 * What the couple's sync is doing, for the Us screen and a quiet status line: syncing, offline (changes
 * kept, retried), failed, or idle with when it last finished. Plus the "sync now" that actions use.
 */

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'error';

export type SyncState = { phase: SyncPhase; lastSyncedAt: string | null; error: CoupleErrorCode | null };

const LAST_SYNCED_KEY = 'couple:last-synced';

let state: SyncState = { phase: 'idle', lastSyncedAt: kvGet(LAST_SYNCED_KEY), error: null };
const listeners = new Set<() => void>();

export function getSyncState(): SyncState {
  return state;
}

export function setSyncState(changes: Partial<SyncState>): void {
  const next = { ...state, ...changes };
  if (next.phase === state.phase && next.lastSyncedAt === state.lastSyncedAt && next.error === state.error) return;
  if (next.lastSyncedAt && next.lastSyncedAt !== state.lastSyncedAt) kvSet(LAST_SYNCED_KEY, next.lastSyncedAt);
  state = next;
  for (const listener of listeners) listener();
}

export function subscribeSyncState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let runner: (() => void) | null = null;

/** The running `CoupleSync`'s "sync now" (null while solo). */
export function setSyncRunner(run: (() => void) | null): void {
  runner = run;
}

/** Syncs as soon as possible (one run at a time; a request during a run gets one more right after). A no-op while solo. */
export function requestSync(): void {
  runner?.();
}
