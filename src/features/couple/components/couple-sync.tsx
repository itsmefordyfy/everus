import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { onDataChanged } from '@/lib/data-changed';
import { myMemberId } from '@/lib/member';

import { coupleServer } from '../api/couple-api';
import { refreshCoupleState } from '../api/linking';
import { isCoupleError } from '../api/protocol';
import { useCouple } from '../hooks/use-couple';
import { syncOnce } from '../sync/engine';
import { setMediaDownloader } from '../sync/media';
import { nativeMediaDownloader, nativeMediaUploader } from '../sync/media-native';
import { joinCoupleChannel, type CoupleChannel } from '../sync/realtime';
import { createSyncScheduler } from '../sync/scheduler';
import { setSyncRunner, setSyncState } from '../sync/status';

// Set when the feature loads, before any screen asks for a partner's photo (screens' effects run before this component's).
setMediaDownloader(nativeMediaDownloader);

/** Takes no props; mounted once. */
export type CoupleSyncProps = Record<string, never>;

/** Coming back to the app checks the couple at most this often (it is one small request). */
const REFRESH_MIN_MS = 15_000;

/**
 * The couple's background work, rendered once by the root layout; it draws nothing.
 *
 * - **Always:** asks the server what this phone is (`refreshCoupleState`) at launch and on every
 *   return to the app: a partner who scanned this phone's code links it, a partner who unlinked makes
 *   it solo, a reinstall whose Keychain identity is still in a couple comes back linked.
 * - **While linked:** syncs at launch, ~2 s after local changes, when the partner's phone says it
 *   pushed (Broadcast channel), on return to the app, and every minute while in front; one run at a
 *   time, backing off while failing (`sync/scheduler.ts`). Nothing runs in the background.
 *
 * Push tokens are not registered here (the notifications feature does that).
 */
export function CoupleSync() {
  const db = useSQLiteContext();
  const couple = useCouple();
  const coupleId = couple.status === 'linked' ? couple.coupleId : null;

  useEffect(() => {
    let last = 0;
    const refresh = () => {
      if (Date.now() - last < REFRESH_MIN_MS) return;
      last = Date.now();
      refreshCoupleState({ db }).catch((error: unknown) => {
        // Offline or not configured: the saved state stands until the next look.
        if (__DEV__ && !isCoupleError(error, 'network') && !isCoupleError(error, 'not_configured')) console.warn('[couple] state', error);
      });
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [db]);

  useEffect(() => {
    if (!coupleId) return;
    let channel: CoupleChannel | null = null;

    const run = async () => {
      setSyncState({ phase: 'syncing' });
      try {
        const result = await syncOnce({ db, me: myMemberId(), coupleId, server: coupleServer, media: nativeMediaUploader });
        if (result.pushed > 0) channel?.notify();
        setSyncState({ phase: 'idle', error: null, lastSyncedAt: new Date().toISOString() });
      } catch (error) {
        const code = isCoupleError(error) ? error.code : 'unknown';
        setSyncState({ phase: code === 'network' ? 'offline' : 'error', error: code });
        if (__DEV__ && code !== 'network') console.warn('[couple] sync', error);
        throw error;
      }
    };

    const scheduler = createSyncScheduler({ run, active: AppState.currentState === 'active' });
    scheduler.request();
    setSyncRunner(() => scheduler.request());
    const join = () => {
      channel = joinCoupleChannel(coupleId, { me: myMemberId(), onPartnerChanged: () => scheduler.changed() });
    };
    join();
    // Rows the sync itself pulled ('sync') aren't changes to send.
    const stopData = onDataChanged((origin) => {
      if (origin === 'local') scheduler.dataChanged();
    });
    const subscription = AppState.addEventListener('change', (state) => {
      const active = state === 'active';
      // iOS drops the socket in the background anyway; closing it stops the client's reconnects.
      if (!active && channel) {
        void channel.stop();
        channel = null;
      } else if (active && !channel) join();
      scheduler.setActive(active);
    });
    return () => {
      scheduler.stop();
      setSyncRunner(null);
      stopData();
      subscription.remove();
      void channel?.stop();
      setSyncState({ phase: 'idle', error: null });
    };
  }, [coupleId, db]);

  return null;
}
