import { useEffect, useState } from 'react';

/** The time, refreshed every `intervalMs` while mounted: scheduled notes arrive and countdowns tick without a reload. */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
