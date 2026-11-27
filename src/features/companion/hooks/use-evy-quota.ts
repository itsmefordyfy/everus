import { useEffect, useSyncExternalStore } from 'react';

import { askEvyQuota } from '../api/companion-client';
import type { CompanionQuota } from '../lib/protocol';

/**
 * What this person has of Ask Evy, as the server last said (Pro, or how many of the 3 free messages are used). Kept
 * outside React state so every chat screen and each reply share it: a reply's `quota` updates it, and opening the
 * chat asks the server again (`{ mode: 'usage' }`, which counts nothing). Null until the server has answered once.
 */
let current: CompanionQuota | null = null;
const listeners = new Set<() => void>();

export function setEvyQuota(quota: CompanionQuota | null | undefined): void {
  if (!quota) return;
  current = quota;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The quota, re-read from the server when the chat opens (and whenever `refreshKey` changes, e.g. a purchase). */
export function useEvyQuota(refreshKey: unknown = null): CompanionQuota | null {
  useEffect(() => {
    let live = true;
    void askEvyQuota().then((quota) => {
      if (live) setEvyQuota(quota);
    });
    return () => {
      live = false;
    };
  }, [refreshKey]);
  return useSyncExternalStore(subscribe, () => current);
}
