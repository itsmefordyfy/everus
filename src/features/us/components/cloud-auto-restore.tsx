import { useEffect } from 'react';
import { AppState } from 'react-native';

import { store } from '@/store';

import { autoRestoreDue, checkForCloudBackup } from '../api/auto-restore';
import { cloudProvider } from '../cloud/cloud-provider';
import { AUTO_RESTORE_DELAYS_MS, AUTO_RESTORE_REPEAT_MS } from '../lib/cloud-backup';

/**
 * A fresh install's background restore: the welcome shows straight away while this looks in iCloud for an EverUs backup,
 * a few times as iCloud catches up, and merges one it finds without asking (`checkForCloudBackup`: only what this phone
 * lacks is added). It never blocks, navigates or shows a loading screen: the app stays usable and the restored story
 * simply appears on whatever screen is open (the restore notifies the data layer). A launch that isn't a fresh install
 * does nothing. Rendered once, in the root layout, and never in demo mode.
 */
export function CloudAutoRestore() {
  useEffect(() => {
    // Read once, at the first launch's first frame: onboarding can't have finished yet.
    if (!autoRestoreDue(!store.getState().settings.onboarded)) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let busy = false;
    // A look asked for while one runs (iCloud's event, a return to the foreground) runs right after it.
    let wanted = false;
    let restored = false;
    let stopWatching: (() => void) | null = null;
    const stopLooking = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      stopWatching?.();
      stopWatching = null;
    };
    const look = async () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (restored) return;
      if (busy) {
        wanted = true;
        return;
      }
      busy = true;
      wanted = false;
      const result = await checkForCloudBackup().finally(() => {
        busy = false;
      });
      if (cancelled) return;
      if (result.restored) {
        restored = true;
        stopLooking();
        return;
      }
      if (!result.due) {
        stopLooking();
        return;
      }
      if (wanted) {
        void look();
        return;
      }
      attempt += 1;
      timer = setTimeout(() => void look(), AUTO_RESTORE_DELAYS_MS[attempt] ?? AUTO_RESTORE_REPEAT_MS);
    };

    timer = setTimeout(() => void look(), AUTO_RESTORE_DELAYS_MS[0]);
    try {
      stopWatching = cloudProvider.watch?.(() => void look()) ?? null;
    } catch {
      stopWatching = null;
    }
    // Back from the background (a network came on, iCloud synced): look again if it's still due.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !restored && autoRestoreDue(false)) void look();
    });
    return () => {
      cancelled = true;
      stopLooking();
      subscription.remove();
    };
  }, []);

  return null;
}
