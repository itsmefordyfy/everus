import { describe, expect, test } from '@jest/globals';

import { BackupError, countBackupRows, isSafeStoredPath, mayRestoreWhileLinked, parseBackup, planMedia, planRestore, serializeBackup, type BackupInput } from './backup';

const TABLES = ['memories', 'people', 'journal_entries'];

const input: BackupInput = {
  createdAt: '2026-11-22T10:00:00.000Z',
  appVersion: '1.0.0',
  memberId: 'me',
  coupleId: null,
  tables: {
    memories: [{ id: 'm1', title: 'Beach day', happened_on: '2026-06-01', is_favorite: 1, caption: null }],
    people: [{ id: 'me', display_name: 'Sam', photo: 'documents://people/a.jpg' }],
    journal_entries: [{ id: 'j1', kind: 'entry', body: 'Only mine' }],
  },
  media: [{ path: 'documents://people/a.jpg', base64: 'aGVsbG8=' }],
  skippedMedia: ['documents://memories/v.mov'],
};

describe('serializeBackup / parseBackup', () => {
  test('round trip keeps every row, the media and the metadata', () => {
    const parsed = parseBackup(serializeBackup(input), TABLES);
    expect(parsed).toEqual({ format: 'everus-backup', version: 1, ...input });
    expect(countBackupRows(parsed)).toBe(3);
  });

  test('unknown tables, rows without an id and odd values are dropped', () => {
    const raw = JSON.stringify({
      format: 'everus-backup',
      version: 1,
      tables: {
        memories: [{ id: 'm1', title: 'Ok', 'bad name': 'x', nested: { a: 1 }, flag: true }, { title: 'no id' }, 'nope'],
        sqlite_master: [{ id: 'x' }],
        sync_outbox: [{ id: 'y' }],
      },
      media: [{ path: 'documents://../../etc/passwd', base64: 'aGk=' }, { path: '/var/x.jpg', base64: 'aGk=' }, { path: 'documents://memories/ok.jpg', base64: 'aGk=' }],
    });
    const parsed = parseBackup(raw, TABLES);
    expect(parsed.tables).toEqual({ memories: [{ id: 'm1', title: 'Ok', flag: 1 }] });
    expect(parsed.media).toEqual([{ path: 'documents://memories/ok.jpg', base64: 'aGk=' }]);
  });

  test('another file, a newer version and damaged JSON are refused with their reason', () => {
    const problem = (raw: string) => {
      try {
        parseBackup(raw, TABLES);
        return null;
      } catch (error) {
        return error instanceof BackupError ? error.problem : 'other';
      }
    };
    expect(problem('just some text')).toBe('not_backup');
    expect(problem(JSON.stringify({ format: 'something-else', version: 1 }))).toBe('not_backup');
    expect(problem(JSON.stringify({ format: 'everus-backup', version: 99, tables: {} }))).toBe('newer');
    expect(problem('{"format":"everus-backup", "tables": [')).toBe('broken');
  });
});

describe('planRestore', () => {
  test('adds only ids this phone does not have, each once', () => {
    const backup = { tables: { memories: [{ id: 'm1' }, { id: 'm2' }, { id: 'm2' }], people: [{ id: 'me' }] } };
    const existing: Record<string, Set<string>> = { memories: new Set(['m1']), people: new Set() };
    const plan = planRestore(backup, (table) => existing[table] ?? new Set());
    expect(plan.map(({ table, row }) => `${table}/${row.id}`)).toEqual(['memories/m2', 'people/me']);
  });
});

describe('planMedia', () => {
  test('embeds the smallest files up to the caps and names the rest', () => {
    const files = [
      { path: 'documents://a/big.mov', size: 50 },
      { path: 'documents://a/one.jpg', size: 10 },
      { path: 'documents://a/two.jpg', size: 20 },
      { path: 'documents://a/missing.jpg', size: null },
      { path: 'documents://a/one.jpg', size: 10 },
    ];
    expect(planMedia(files, { file: 40, total: 25 })).toEqual({ embed: ['documents://a/one.jpg'], skip: ['documents://a/two.jpg', 'documents://a/big.mov', 'documents://a/missing.jpg'] });
  });
});

describe('isSafeStoredPath', () => {
  test('stays inside the documents folder', () => {
    expect(isSafeStoredPath('documents://memories/abc-1.jpg')).toBe(true);
    expect(isSafeStoredPath('documents://memories/../x.jpg')).toBe(false);
    expect(isSafeStoredPath('documents:///etc/x')).toBe(false);
    expect(isSafeStoredPath('file:///x.jpg')).toBe(false);
    expect(isSafeStoredPath(42)).toBe(false);
  });
});

describe('mayRestoreWhileLinked', () => {
  test('a connected phone takes only its own couple’s backup', () => {
    expect(mayRestoreWhileLinked({ coupleId: 'c1' }, null)).toBe(true);
    expect(mayRestoreWhileLinked({ coupleId: 'c1' }, 'c1')).toBe(true);
    expect(mayRestoreWhileLinked({ coupleId: 'c0' }, 'c1')).toBe(false);
    expect(mayRestoreWhileLinked({ coupleId: null }, 'c1')).toBe(false);
  });
});
