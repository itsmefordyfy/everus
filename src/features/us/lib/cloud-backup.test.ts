import { describe, expect, test } from '@jest/globals';

import { AUTO_RESTORE_KEEP_LOOKING_MS, afterCheck, backupsToRemove, cloudBackupName, parseAutoRestore, uriToPath, type AutoRestoreState } from './cloud-backup';

describe('cloud backup rules', () => {
  test('the name is by the minute, with the backup extension', () => {
    expect(cloudBackupName(new Date('2026-11-23T10:30:45.000Z'))).toBe('everus-backup-2026-11-23T10-30.everus');
  });

  test('only the newest three are kept, whatever order they arrive in', () => {
    const entries = [
      { name: 'b', modified: '2026-11-21T10:00:00.000Z' },
      { name: 'd', modified: '2026-11-23T10:00:00.000Z' },
      { name: 'a', modified: '2026-11-20T10:00:00.000Z' },
      { name: 'c', modified: '2026-11-22T10:00:00.000Z' },
    ];
    expect(backupsToRemove(entries).map((entry) => entry.name)).toEqual(['a']);
    expect(backupsToRemove(entries.slice(0, 2))).toEqual([]);
  });

  test('a file URI becomes a plain path, spaces decoded', () => {
    expect(uriToPath('file:///var/mobile/Caches/everus%20backup.everus')).toBe('/var/mobile/Caches/everus backup.everus');
  });
});

describe('the fresh install looking for a backup', () => {
  const fresh: AutoRestoreState = { status: 'pending', checks: 0, updatedAt: '2026-11-23T10:00:00.000Z', firstAt: null };

  test('a restore, or a backup it can not read, ends the looking', () => {
    expect(afterCheck(fresh, 'restored', '2026-11-23T10:01:00.000Z').status).toBe('restored');
    expect(afterCheck(fresh, 'unreadable', '2026-11-23T10:01:00.000Z').status).toBe('unreadable');
  });

  test('nothing found, no account or a failure keep looking for a week from the first look', () => {
    let state = afterCheck(fresh, 'none_found', '2026-11-23T10:00:00.000Z');
    expect(state).toMatchObject({ status: 'pending', checks: 1, firstAt: '2026-11-23T10:00:00.000Z' });
    state = afterCheck(state, 'needs_account', '2026-11-24T10:00:00.000Z');
    expect(state.status).toBe('pending');
    const later = new Date(Date.parse('2026-11-23T10:00:00.000Z') + AUTO_RESTORE_KEEP_LOOKING_MS + 1000).toISOString();
    expect(afterCheck(state, 'none_found', later).status).toBe('none');
    expect(afterCheck(state, 'needs_account', later).status).toBe('needs_account');
    expect(afterCheck(state, 'failed', later).status).toBe('failed');
  });

  test('a saved state is read back, a broken one is not', () => {
    const saved = JSON.stringify({ status: 'pending', checks: 2, updatedAt: '2026-11-23T10:00:00.000Z', firstAt: '2026-11-23T09:00:00.000Z' });
    expect(parseAutoRestore(saved)).toEqual({ status: 'pending', checks: 2, updatedAt: '2026-11-23T10:00:00.000Z', firstAt: '2026-11-23T09:00:00.000Z' });
    expect(parseAutoRestore('{"status":"nope","checks":1}')).toBeNull();
    expect(parseAutoRestore('not json')).toBeNull();
    expect(parseAutoRestore(null)).toBeNull();
  });
});
