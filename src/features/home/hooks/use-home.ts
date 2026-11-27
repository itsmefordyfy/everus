import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { queryKeys } from '@/db/query-keys';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { writeRow } from '@/db/write';
import { useToday } from '@/hooks/use-today';
import { localDay } from '@/lib/dates';
import { discardMedia, keepPhoto, pickMedia } from '@/lib/media';

import { loadHomeData } from '../api/home-data';
import { dailyGate } from '../lib/summary';
import { msToNextSecond } from '../lib/ticker';

/** Everything Home shows, re-read after any change on this phone or from the partner's, and when the day turns. */
export function useHomeData() {
  const now = useToday();
  const today = localDay(now);
  const gate = dailyGate(now);
  const query = useDbQuery(queryKeys.table('home', today), (db) => loadHomeData(db, today, gate));
  return { query, now, today };
}

const subscribeAppState = (listener: () => void) => {
  const subscription = AppState.addEventListener('change', listener);
  return () => subscription.remove();
};
const appIsActive = () => AppState.currentState === 'active';

/** Whether the app is in front (a ticker pauses in the background). */
export function useAppActive(): boolean {
  return useSyncExternalStore(subscribeAppState, appIsActive, () => true);
}

/** The clock, updated on each whole second while `active`; it holds still (no timer) otherwise. */
export function useSecondTicker(active: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, msToNextSecond(current));
    };
    // Straight away on resuming (the shown time was paused), then on every whole second.
    timer = setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [active]);
  return now;
}

/** Saves the day the couple's story began (couple_profile.start_date). */
export function saveStartDate(day: string): Promise<void> {
  return writeRow('couple_profile', { id: COUPLE_PROFILE_ID, start_date: day });
}

/**
 * Picks a cover photo (library or camera), keeps it shrunk under Documents/couple and points the profile at it; the
 * old file is removed once the new one is saved. Returns false when nothing was chosen.
 */
export async function chooseCoverPhoto(source: 'library' | 'camera', previous: string | null): Promise<boolean> {
  const picked = await pickMedia(source);
  const first = picked?.[0];
  if (!first) return false;
  const { stored } = await keepPhoto(first.uri, 'couple');
  await writeRow('couple_profile', { id: COUPLE_PROFILE_ID, cover_photo: stored });
  if (previous && previous !== stored) discardMedia(previous);
  return true;
}

export async function removeCoverPhoto(previous: string | null): Promise<void> {
  await writeRow('couple_profile', { id: COUPLE_PROFILE_ID, cover_photo: null });
  discardMedia(previous);
}
