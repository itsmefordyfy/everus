import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAppSelector } from '@/store/hooks';
import { selectJournalLock } from '@/store/settings-slice';

import { shouldRelock } from '../lib/lock';

export type PrivateLock = {
  /** The lock is on and the owner hasn't unlocked (or the app was away too long). */
  locked: boolean;
  /** Whether the space has been opened since entering it; until then nothing private is rendered. */
  opened: boolean;
  /** After a successful check: open the space. Also called just before the lock is turned on from inside. */
  markUnlocked: () => void;
};

const PrivateLockContext = createContext<PrivateLock | null>(null);

/**
 * The private space's lock state, held by its layout: it exists only while the owner is inside, so every visit starts
 * locked (when the lock is on). Coming back after more than a minute in the background locks it again.
 */
export function PrivateLockProvider({ children }: { children: ReactNode }) {
  const lockOn = useAppSelector(selectJournalLock);
  const [unlocked, setUnlocked] = useState(false);
  const [opened, setOpened] = useState(!lockOn);
  const backgroundedAt = useRef<number | null>(null);
  const lockOnRef = useRef(lockOn);
  useEffect(() => {
    lockOnRef.current = lockOn;
  }, [lockOn]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      // Only the background counts: the Face ID sheet makes the app briefly `inactive`.
      if (state === 'background') backgroundedAt.current = Date.now();
      else if (state === 'active') {
        if (shouldRelock({ lockOn: lockOnRef.current, backgroundedAt: backgroundedAt.current, now: Date.now() })) setUnlocked(false);
        backgroundedAt.current = null;
      }
    });
    return () => subscription.remove();
  }, []);

  const value: PrivateLock = {
    locked: lockOn && !unlocked,
    opened: opened || !lockOn,
    markUnlocked: () => {
      setUnlocked(true);
      setOpened(true);
    },
  };
  return <PrivateLockContext value={value}>{children}</PrivateLockContext>;
}

/** The private space's lock (inside `PrivateLockProvider`); outside it, an always-open lock. */
export function usePrivateLock(): PrivateLock {
  return use(PrivateLockContext) ?? { locked: false, opened: true, markUnlocked: () => {} };
}
