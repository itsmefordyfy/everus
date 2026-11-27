import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const MINUTE_MS = 60_000;

/** Milliseconds until the next local midnight (plus a second, so the new day has surely begun). */
function untilMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.max(MINUTE_MS / 60, next.getTime() - now.getTime());
}

/**
 * "Now" for screens that count in days (countdowns, "today's" question, upcoming plans): refreshed when the phone's day
 * turns over and whenever the app comes back to the front, not every second. A screen that needs the clock itself (the
 * days-together ticker) keeps its own timer.
 */
export function useToday(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const midnight = setTimeout(() => setNow(new Date()), untilMidnight(now));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date());
    });
    return () => {
      clearTimeout(midnight);
      subscription.remove();
    };
  }, [now]);
  return now;
}
