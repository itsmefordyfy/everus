import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useAppSelector } from '@/store/hooks';
import { selectCloudBackupPrivate } from '@/store/settings-slice';

import { BackupFlowError, restoreBackup } from '../api/backup-file';
import { backUpToCloud, latestCloudBackup, prepareCloudRestore, readCloudStatus, type CloudBackupStatus } from '../api/cloud-backup';
import { cloudProvider } from '../cloud/cloud-provider';
import { CloudError, type CloudBackupEntry, type CloudErrorCode, type CloudStatus } from '../cloud/types';
import { isBackupError, type BackupFile } from '../lib/backup';

export type CloudStep = 'idle' | 'uploading' | 'looking' | 'restoring';
export type CloudProblem = CloudErrorCode | 'none_found' | 'not_backup' | 'newer' | 'broken' | 'other_couple';

/** A backup downloaded from iCloud and read, waiting for the person to confirm the merge. */
export type PendingCloudRestore = { backup: BackupFile; entry: CloudBackupEntry };

/**
 * The cloud half of Backup and export: whether iCloud is ready (checked whenever the screen shows, the person may have just
 * turned iCloud Drive on in Settings), Back up now, and restoring the newest backup from iCloud. A restore merges (only
 * what this phone lacks is added), so it can't lose newer work and is safe to repeat.
 */
export function useCloudBackup() {
  const includePrivate = useAppSelector(selectCloudBackupPrivate);
  const [status, setStatus] = useState<CloudStatus | 'checking'>('checking');
  const [step, setStep] = useState<CloudStep>('idle');
  const [problem, setProblem] = useState<CloudProblem | null>(null);
  const [saved, setSaved] = useState<CloudBackupStatus>(() => readCloudStatus());
  const [pending, setPending] = useState<PendingCloudRestore | null>(null);

  const refresh = useCallback(async () => {
    setStatus('checking');
    setStatus(await cloudProvider.status().catch((): CloudStatus => 'unavailable'));
    setSaved(readCloudStatus());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const fail = (caught: unknown) => {
    if (caught instanceof CloudError) setProblem(caught.code);
    else if (isBackupError(caught)) setProblem(caught.problem);
    else if (caught instanceof BackupFlowError) setProblem(caught.reason === 'other_couple' ? 'other_couple' : 'failed');
    else setProblem('failed');
  };

  /** Back up now; true once iCloud confirmed the upload. */
  const backUpNow = async (): Promise<boolean> => {
    if (step !== 'idle') return false;
    setProblem(null);
    setStep('uploading');
    try {
      await backUpToCloud(includePrivate);
      return true;
    } catch (caught) {
      fail(caught);
      return false;
    } finally {
      setSaved(readCloudStatus());
      setStep('idle');
    }
  };

  /** Finds and reads the newest iCloud backup; the screen then asks before `confirmRestore`. */
  const findBackup = async () => {
    if (step !== 'idle') return;
    setProblem(null);
    setStep('looking');
    try {
      const entry = await latestCloudBackup();
      if (!entry) setProblem('none_found');
      else setPending({ backup: await prepareCloudRestore(entry), entry });
    } catch (caught) {
      fail(caught);
    } finally {
      setStep('idle');
    }
  };

  /** Merges the found backup in; the number of items added, or null when it failed. */
  const confirmRestore = async (): Promise<number | null> => {
    if (!pending) return null;
    setStep('restoring');
    try {
      const { added } = await restoreBackup(pending.backup);
      return added;
    } catch (caught) {
      fail(caught);
      return null;
    } finally {
      setPending(null);
      setStep('idle');
    }
  };

  return { status, step, problem, saved, pending, refresh, backUpNow, findBackup, confirmRestore, cancelRestore: () => setPending(null), clearProblem: () => setProblem(null) };
}
