import { kvGet, kvSetJson } from '@/lib/kv';

import { cloudProvider } from '../cloud/cloud-provider';
import { CloudError } from '../cloud/types';
import { afterCheck, parseAutoRestore, type AutoRestoreState, type CheckOutcome } from '../lib/cloud-backup';
import { isBackupError } from '../lib/backup';
import { BackupFlowError, restoreBackup } from './backup-file';
import { latestCloudBackup, prepareCloudRestore } from './cloud-backup';

const KEY = 'backup:auto-restore:v1';

function read(): AutoRestoreState | null {
  return parseAutoRestore(kvGet(KEY));
}

/**
 * Decides once, on this install's first launch, whether to look for a backup: only a fresh install (onboarding not done)
 * does. A phone already in use never has a cloud copy merged into it behind the owner's back. True while a look is due.
 */
export function autoRestoreDue(freshInstall: boolean): boolean {
  const state = read();
  if (!state) {
    kvSetJson(KEY, { status: freshInstall ? 'pending' : 'none', checks: 0, updatedAt: new Date().toISOString(), firstAt: null } satisfies AutoRestoreState);
    return freshInstall;
  }
  return state.status === 'pending';
}

export type AutoRestoreResult = { outcome: CheckOutcome; restored: boolean; due: boolean };

let running: Promise<AutoRestoreResult> | null = null;

/**
 * One look for a backup in iCloud and, if one is there, a merge restore of it (only what this phone lacks is added, so
 * nothing is replaced and it is safe to repeat). Never asks anything: with no Apple Account or iCloud Drive off it stops,
 * and Backup and export stays the way in. Recorded only once the restore is applied.
 */
export function checkForCloudBackup(): Promise<AutoRestoreResult> {
  running ??= (async (): Promise<AutoRestoreResult> => {
    const state = read();
    if (!state || state.status !== 'pending') return { outcome: 'none_found', restored: false, due: false };
    let outcome: CheckOutcome;
    try {
      if ((await cloudProvider.status()) !== 'available') {
        outcome = 'needs_account';
      } else {
        const entry = await latestCloudBackup();
        if (!entry) {
          outcome = 'none_found';
        } else {
          await restoreBackup(await prepareCloudRestore(entry));
          outcome = 'restored';
        }
      }
    } catch (error) {
      if (isBackupError(error) || error instanceof BackupFlowError) outcome = 'unreadable';
      else if (error instanceof CloudError && (error.code === 'signed_out' || error.code === 'unavailable')) outcome = 'needs_account';
      else outcome = 'failed';
    }
    const next = afterCheck(state, outcome, new Date().toISOString());
    kvSetJson(KEY, next);
    return { outcome, restored: outcome === 'restored', due: next.status === 'pending' };
  })().finally(() => {
    running = null;
  });
  return running;
}
