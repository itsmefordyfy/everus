import { kvGetJson, kvSetJson } from '@/lib/kv';
import { myMemberId } from '@/lib/member';

import { parseStoredState, sameCoupleState, type CoupleState } from './state';

/**
 * The couple state saved on this phone (key-value store, read synchronously so the first frame knows
 * whether the phone is linked), plus listeners for the hooks. `null` until the phone has checked once
 * (a fresh install that may be a reinstall of a linked phone: `CoupleSync` asks the server).
 */

export const COUPLE_STATE_KEY = 'couple:state:v1';

type Snapshot = { state: CoupleState | null; memberId: string };

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function read(): Snapshot {
  return { state: parseStoredState(kvGetJson<unknown>(COUPLE_STATE_KEY, null)), memberId: myMemberId() };
}

/** The saved state and this phone's member id, as one stable object between changes. */
export function coupleSnapshot(): Snapshot {
  snapshot ??= read();
  return snapshot;
}

export function readCoupleState(): CoupleState | null {
  return coupleSnapshot().state;
}

function emit(): void {
  snapshot = read();
  for (const listener of listeners) listener();
}

export function saveCoupleState(state: CoupleState): void {
  if (sameCoupleState(state, readCoupleState())) return;
  kvSetJson(COUPLE_STATE_KEY, state);
  emit();
}

/** Re-reads after something outside this file changed what the snapshot holds (the member id on a reconnect). */
export function refreshCoupleSnapshot(): void {
  const next = read();
  if (snapshot && sameCoupleState(next.state, snapshot.state) && next.memberId === snapshot.memberId) return;
  emit();
}

export function subscribeCouple(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Tests: forget the in-memory copy so the next read comes from the key-value store. */
export function resetCoupleSnapshotForTests(): void {
  snapshot = null;
}
