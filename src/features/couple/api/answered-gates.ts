import { AppState } from 'react-native';

import { kvGetJson, kvRemove, kvSetJson } from '@/lib/kv';
import { currentUserId } from '@/lib/supabase';

import { answeredSince, parseAnsweredGates, sameGates } from '../lib/answered-gates';
import { readCoupleState, subscribeCouple } from '../lib/couple-store';
import { getSyncState, subscribeSyncState } from '../sync/status';
import { rpc } from './couple-api';
import { CoupleError } from './protocol';

/**
 * The partner-answered gates (`lib/answered-gates.ts`), kept in the key-value store so the first frame has the
 * last answer, refreshed from the server after each finished sync, when the app comes to the front and when the
 * couple changes. Only for a linked phone with an identity (never makes one); solo clears it. A failed ask keeps
 * what was there: the nudge is a courtesy.
 */

export const ANSWERED_GATES_KEY = 'couple:answered-gates';

const EMPTY: readonly string[] = [];

let gates: readonly string[] | null = null;
const listeners = new Set<() => void>();

function current(): readonly string[] {
  if (gates === null) {
    const stored = parseAnsweredGates(kvGetJson<unknown>(ANSWERED_GATES_KEY, null));
    gates = stored.length ? stored : EMPTY;
  }
  return gates;
}

function save(next: readonly string[]): void {
  if (sameGates(next, current())) return;
  gates = next.length ? next : EMPTY;
  if (next.length) kvSetJson(ANSWERED_GATES_KEY, next);
  else kvRemove(ANSWERED_GATES_KEY);
  for (const listener of listeners) listener();
}

/** The gates as last known (newest first); empty while solo. */
export function answeredGatesSnapshot(): readonly string[] {
  return current();
}

export type AnsweredGatesDeps = {
  linked: () => boolean;
  userId: () => Promise<string | null>;
  ask: (since: string) => Promise<unknown>;
  now: () => Date;
};

const defaults: AnsweredGatesDeps = {
  linked: () => readCoupleState()?.status === 'linked',
  userId: currentUserId,
  ask: (since) => rpc('everus_answered_gates', { p_since: since }),
  now: () => new Date(),
};

let running: Promise<readonly string[]> | null = null;

/**
 * Asks the server again (one ask at a time; callers during one share it). Resolves with the gates now known and
 * never rejects.
 */
export function refreshAnsweredGates(overrides: Partial<AnsweredGatesDeps> = {}): Promise<readonly string[]> {
  const deps = { ...defaults, ...overrides };
  running ??= (async () => {
    if (!deps.linked()) {
      save(EMPTY);
      return current();
    }
    try {
      if (!(await deps.userId())) return current();
      save(parseAnsweredGates(await deps.ask(answeredSince(deps.now()))));
    } catch (error) {
      // Out of the couple on the server: nothing of the partner's is ours to show.
      if (error instanceof CoupleError && error.code === 'not_member') save(EMPTY);
    }
    return current();
  })().finally(() => {
    running = null;
  });
  return running;
}

let stopWatching: (() => void) | null = null;

/** While anyone listens: refresh after each finished sync, on coming to the front, and when the couple changes. */
function watch(): () => void {
  let lastSynced = getSyncState().lastSyncedAt;
  let linked = readCoupleState()?.status === 'linked';
  const refresh = () => void refreshAnsweredGates();
  const offSync = subscribeSyncState(() => {
    const { lastSyncedAt } = getSyncState();
    if (lastSyncedAt === lastSynced) return;
    lastSynced = lastSyncedAt;
    refresh();
  });
  const offCouple = subscribeCouple(() => {
    const now = readCoupleState()?.status === 'linked';
    if (now === linked) return;
    linked = now;
    refresh();
  });
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') refresh();
  });
  refresh();
  return () => {
    offSync();
    offCouple();
    appState.remove();
  };
}

export function subscribeAnsweredGates(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) stopWatching = watch();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopWatching?.();
      stopWatching = null;
    }
  };
}

/** Tests: forget the in-memory copy so the next read comes from the key-value store. */
export function resetAnsweredGatesForTests(): void {
  gates = null;
  running = null;
}
