import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRow } from '@/db/write';
import { myMemberId } from '@/lib/member';

import { parseBackup, serializeBackup } from '../lib/backup';
import { BACKUP_TABLES, cloudBackupTables, mediaPathsOf, readBackupTables, restoreBackupRows } from './backup-data';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

const count = async (table: string) => (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))?.n ?? 0;

async function fillPhone() {
  await writeRow('people', { id: myMemberId(), display_name: 'Sam', photo: 'documents://people/me.jpg' }, { now: '2026-11-01T10:00:00.000Z' });
  await writeRow('memories', { id: 'm1', title: 'Beach day', happened_on: '2026-06-01' }, { now: '2026-11-01T10:00:00.000Z' });
  await writeRow('memory_media', { id: 'mm1', memory_id: 'm1', kind: 'photo', uri: 'documents://memories/1.jpg', thumb_uri: 'documents://memories/1t.jpg', position: 0 });
  await writeRow('journal_entries', { id: 'j1', kind: 'entry', body: 'Only mine' }, { now: '2026-11-01T10:00:00.000Z' });
  await writeRow('moods', { id: 'mood1', date: '2026-11-01', mood: 4 });
}

describe('backup rows', () => {
  test('every user table is backed up, never the sync bookkeeping', () => {
    expect(BACKUP_TABLES).toEqual(expect.arrayContaining(['couple_profile', 'people', 'memories', 'journal_entries', 'moods', 'ai_messages']));
    expect(BACKUP_TABLES).not.toEqual(expect.arrayContaining(['sync_outbox']));
    expect(BACKUP_TABLES.some((table) => table.startsWith('sync_'))).toBe(false);
  });

  test('round trip through the file restores an empty phone exactly', async () => {
    await fillPhone();
    const tables = await readBackupTables(db);
    expect(mediaPathsOf(tables).sort()).toEqual(['documents://memories/1.jpg', 'documents://memories/1t.jpg', 'documents://people/me.jpg']);
    const text = serializeBackup({ createdAt: '2026-11-22T10:00:00.000Z', appVersion: '1.0.0', memberId: myMemberId(), coupleId: null, tables, media: [], skippedMedia: [] });
    const me = myMemberId();
    db.close();

    db = await openTestDatabase();
    const backup = parseBackup(text, BACKUP_TABLES);
    const result = await restoreBackupRows(db, backup, me);
    expect(result.added).toBe(5);
    expect(await db.getFirstAsync('SELECT title, updated_at FROM memories WHERE id = ?', 'm1')).toEqual({ title: 'Beach day', updated_at: '2026-11-01T10:00:00.000Z' });
    expect(await db.getFirstAsync('SELECT body FROM journal_entries WHERE id = ?', 'j1')).toEqual({ body: 'Only mine' });
    // Shared rows are queued, so a connected phone sends them; the journal never is.
    const queued = await db.getAllAsync<{ tbl: string }>('SELECT tbl FROM sync_outbox ORDER BY tbl');
    expect(queued.map((row) => row.tbl)).toEqual(['memories', 'memory_media', 'people']);
  });

  test('merge by id: nothing on the phone is replaced, and restoring twice adds nothing', async () => {
    await fillPhone();
    const backup = { memberId: myMemberId(), tables: await readBackupTables(db) };
    await writeRow('memories', { id: 'm1', title: 'Edited here' });
    backup.tables.memories = [...backup.tables.memories, { id: 'm2', title: 'Only in the backup', happened_on: '2026-07-01', is_favorite: 0, created_at: '2026-07-01T00:00:00.000Z', updated_at: '2026-07-01T00:00:00.000Z', updated_by: myMemberId(), deleted_at: null, caption: null, place_name: null, lat: null, lng: null, milestone_id: null }];

    expect((await restoreBackupRows(db, backup, myMemberId())).added).toBe(1);
    expect(await db.getFirstAsync('SELECT title FROM memories WHERE id = ?', 'm1')).toEqual({ title: 'Edited here' });
    expect(await count('memories')).toBe(2);
    expect((await restoreBackupRows(db, backup, myMemberId())).added).toBe(0);
    expect(await count('memories')).toBe(2);
  });

  test('a backup from this phone’s earlier member id becomes this phone’s own', async () => {
    const backup = {
      memberId: 'old-me',
      tables: {
        people: [{ id: 'old-me', display_name: 'Sam', created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z', updated_by: 'old-me', deleted_at: null }],
        answers: [{ id: 'daily:2026-01-02:old-me', gate: 'daily:2026-01-02', kind: 'daily', prompt_id: 'q1', member_id: 'old-me', value: 'Yes', created_at: '2026-01-02T00:00:00.000Z', updated_at: '2026-01-02T00:00:00.000Z', updated_by: 'old-me', deleted_at: null }],
      },
    };
    await restoreBackupRows(db, backup, 'new-me');
    expect(await db.getFirstAsync('SELECT display_name FROM people WHERE id = ?', 'new-me')).toEqual({ display_name: 'Sam' });
    expect(await db.getFirstAsync('SELECT member_id FROM answers WHERE id = ?', 'daily:2026-01-02:new-me')).toEqual({ member_id: 'new-me' });
    expect(await db.getFirstAsync('SELECT 1 FROM people WHERE id = ?', 'old-me')).toBeNull();
  });

  test('the automatic cloud backup leaves the private space out unless asked', async () => {
    expect(cloudBackupTables(true)).toEqual(BACKUP_TABLES);
    const shared = cloudBackupTables(false);
    for (const table of ['journal_entries', 'moods', 'ai_chats', 'ai_messages']) expect(shared).not.toContain(table);
    expect(shared).toEqual(expect.arrayContaining(['people', 'memories', 'couple_profile']));
    expect(shared.some((table) => table.startsWith('sync_'))).toBe(false);

    await fillPhone();
    const withoutPrivate = await readBackupTables(db, shared);
    expect(Object.keys(withoutPrivate)).not.toContain('journal_entries');
    expect(withoutPrivate.memories).toHaveLength(1);
    expect(Object.keys(await readBackupTables(db, cloudBackupTables(true)))).toEqual(expect.arrayContaining(['journal_entries', 'moods']));
  });

  test('restoring a cloud backup that carries no private tables adds the shared story and touches nothing private', async () => {
    await fillPhone();
    const me = myMemberId();
    const text = serializeBackup({ createdAt: '2026-11-23T10:00:00.000Z', appVersion: '1.0.0', memberId: me, coupleId: null, tables: await readBackupTables(db, cloudBackupTables(false)), media: [], skippedMedia: [] });
    db.close();

    db = await openTestDatabase();
    await writeRow('journal_entries', { id: 'j-new', kind: 'entry', body: 'Written after the reinstall' });
    const result = await restoreBackupRows(db, parseBackup(text, BACKUP_TABLES), me);
    expect(result.added).toBe(3);
    expect(await count('memories')).toBe(1);
    expect(await count('journal_entries')).toBe(1);
    expect(await db.getFirstAsync('SELECT body FROM journal_entries WHERE id = ?', 'j-new')).toEqual({ body: 'Written after the reinstall' });
  });
});
