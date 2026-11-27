import { BACKUP_EXTENSION } from './backup';

/**
 * Pure rules for the automatic cloud backup: the file's name, how many to keep, and the fresh install's look for a
 * backup. The work (files, iCloud, the database) is in `api/cloud-backup.ts` and `api/auto-restore.ts`.
 */

/** The newest few stay, so one bad upload never leaves nothing to restore. */
export const CLOUD_KEEP = 3;

/** "everus-backup-2026-11-23T10-30.everus": by the minute, so a day can hold more than one. */
export function cloudBackupName(now: Date): string {
  const stamp = now.toISOString().slice(0, 16).replace(':', '-');
  return `everus-backup-${stamp}.${BACKUP_EXTENSION}`;
}

/** The backups beyond the newest `keep`, to remove from the cloud (newest first by `modified`, whatever order they come in). */
export function backupsToRemove<T extends { modified: string }>(entries: readonly T[], keep: number = CLOUD_KEEP): T[] {
  return [...entries].sort((a, b) => Date.parse(b.modified) - Date.parse(a.modified)).slice(keep);
}

/** A `file://` URI as the path the native module takes. */
export function uriToPath(uri: string): string {
  return decodeURIComponent(uri.replace(/^file:\/\//, ''));
}

/**
 * How long a fresh install keeps looking before deciding there's no backup: iCloud can take minutes, or hours offline,
 * to list a reinstalled app's backups, so it's a week.
 */
export const AUTO_RESTORE_KEEP_LOOKING_MS = 7 * 24 * 60 * 60 * 1000;

/** Waits between looks in one session, from launch: soon, then again while iCloud catches up. */
export const AUTO_RESTORE_DELAYS_MS = [0, 20_000, 60_000] as const;

/** After those, a look this often for as long as the app stays open (iPhone also looks the moment iCloud lists a backup). */
export const AUTO_RESTORE_REPEAT_MS = 120_000;

/**
 * `pending` until something is decided; then `restored`, `none` (looked enough, nothing there), `needs_account` (a week
 * without iCloud to look in; Backup and export can still restore later), `unreadable` (a newer app's backup, or not a
 * backup), `failed`.
 */
export type AutoRestoreStatus = 'pending' | 'restored' | 'none' | 'needs_account' | 'unreadable' | 'failed';
/** `firstAt`: the first look, which starts the week (null before it). */
export type AutoRestoreState = { status: AutoRestoreStatus; checks: number; updatedAt: string; firstAt: string | null };

export type CheckOutcome = 'restored' | 'none_found' | 'needs_account' | 'unreadable' | 'failed';

const STATUSES: readonly AutoRestoreStatus[] = ['pending', 'restored', 'none', 'needs_account', 'unreadable', 'failed'];

export function parseAutoRestore(raw: string | null): AutoRestoreState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<AutoRestoreState>;
    if (!value || !STATUSES.includes(value.status as AutoRestoreStatus) || typeof value.checks !== 'number') return null;
    return {
      status: value.status as AutoRestoreStatus,
      checks: value.checks,
      updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
      firstAt: typeof value.firstAt === 'string' ? value.firstAt : null,
    };
  } catch {
    return null;
  }
}

/**
 * The state after one look: a restore or an unreadable backup ends it; anything else (nothing listed, no account, a
 * failure) is looked at again until a week has passed. No account isn't final within the week: the person may sign in
 * to iCloud after setting the phone up, and right after a reinstall iOS can say the container isn't ready yet.
 */
export function afterCheck(state: AutoRestoreState, outcome: CheckOutcome, now: string): AutoRestoreState {
  const checks = state.checks + 1;
  const firstAt = state.firstAt ?? now;
  const done = (status: AutoRestoreStatus): AutoRestoreState => ({ status, checks, updatedAt: now, firstAt });
  if (outcome === 'restored' || outcome === 'unreadable') return done(outcome);
  if (Date.parse(now) - Date.parse(firstAt) > AUTO_RESTORE_KEEP_LOOKING_MS) return done(outcome === 'none_found' ? 'none' : outcome);
  return done('pending');
}
