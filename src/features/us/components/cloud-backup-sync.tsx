import { useEffect } from 'react';
import { AppState } from 'react-native';

import { onDataChanged } from '@/lib/data-changed';
import { useAppSelector } from '@/store/hooks';
import { selectCloudBackup, selectCloudBackupPrivate } from '@/store/settings-slice';

import { backUpToCloud, cloudDirtySince, markCloudDirty } from '../api/cloud-backup';
import { resumeCloudMediaRestore } from '../api/cloud-media';
import { cloudProvider } from '../cloud/cloud-provider';

/** How long changes settle before a backup runs, so a burst of edits is one upload. */
const SETTLE_MS = 2 * 60_000;

/**
 * Automatic backup (owner's request, 2026-11-23): while it is on, any change to this phone's data is backed up to iCloud
 * once things settle, and again when the app goes to the background or comes back with changes waiting. Switched off,
 * nothing is uploaded; changes are still noted, so switching it on backs up what is new. A phone with nowhere to back up
 * to (no iCloud, Android) keeps the changes noted. A failed try is recorded for the Backup screen and retried with the
 * next change or launch. Rendered once, in the root layout, and never in demo mode.
 */
export function CloudBackupSync() {
  const enabled = useAppSelector(selectCloudBackup);
  const includePrivate = useAppSelector(selectCloudBackupPrivate);

  useEffect(() => onDataChanged(markCloudDirty), []);

  // Files still to bring back from iCloud after a restore (a new phone): continued at launch and on every return.
  useEffect(() => {
    void resumeCloudMediaRestore();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void resumeCloudMediaRestore();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const run = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (!cloudDirtySince()) return;
      void cloudProvider
        .status()
        .then((status) => (status === 'available' ? backUpToCloud(includePrivate) : undefined))
        .catch(() => undefined);
    };
    const later = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, SETTLE_MS);
    };
    // Changes waiting from before (the last launch, or while it was off).
    later();
    const stopListening = onDataChanged(later);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') run();
      else if (state === 'active') later();
    });
    return () => {
      if (timer) clearTimeout(timer);
      stopListening();
      subscription.remove();
    };
  }, [enabled, includePrivate]);

  return null;
}
