import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getDb } from '@/db/init';
import { liveRow } from '@/db/read';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';

import { syncMyTimeZone } from '../api/distance';
import { deviceTimeZone } from '../lib/zones';

/**
 * While the couple is apart, keeps my person row's time zone equal to this phone's, now and whenever the app comes back to
 * the front (a flight lands, the phone is in a new zone), so the partner's clock for me is always right. Draws nothing.
 * Off while "We're apart" is off: nothing about where this phone is leaves it then.
 */
export function TimeZoneSync() {
  const profile = useDbQuery(['distance', 'apart'], (db) => liveRow('couple_profile', COUPLE_PROFILE_ID, db));
  const apart = profile.data?.apart === 1;
  useEffect(() => {
    if (!apart) return;
    const update = () => {
      const zone = deviceTimeZone();
      if (zone) void syncMyTimeZone(zone, getDb()).catch(() => undefined);
    };
    update();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => subscription.remove();
  }, [apart]);
  return null;
}
