import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { LOCAL_TABLES } from '@/db/schema';
import { isSynced, SYNCED_TABLES } from '@/db/sync-tables';
import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';

import { clearMood, getEntry, listEntries, listMoods, removeEntry, saveEntry, setMood, shareEntryAsNote } from './journal';

let db: TestDatabase;

const outbox = () => db.getAllAsync<{ tbl: string; id: string }>('SELECT tbl, id FROM sync_outbox ORDER BY tbl, id');

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

describe('the private space never leaves the phone', () => {
  test('journal_entries and moods are not synced tables', () => {
    const synced = SYNCED_TABLES.map((table) => table.name as string);
    expect(synced).not.toContain('journal_entries');
    expect(synced).not.toContain('moods');
    expect(isSynced('journal_entries')).toBe(false);
    expect(isSynced('moods')).toBe(false);
    expect(LOCAL_TABLES).toEqual(expect.arrayContaining(['journal_entries', 'moods']));
  });

  test('writing, editing and removing entries and moods queues nothing for sync', async () => {
    await saveEntry(db, { id: 'e1', kind: 'entry', title: null, body: 'Only mine', mood: 3, prompt_id: null });
    await saveEntry(db, { id: 'e1', kind: 'entry', title: 'Edited', body: 'Only mine', mood: 4, prompt_id: null });
    await setMood(db, { date: '2026-11-22', mood: 2 });
    await removeEntry(db, 'e1');
    await clearMood(db, '2026-11-22');
    expect(await outbox()).toEqual([]);
  });
});

describe('moods: one per day', () => {
  test('a second check on the same day replaces the first', async () => {
    await setMood(db, { date: '2026-11-22', mood: 2, note: 'Long day' });
    await setMood(db, { date: '2026-11-22', mood: 4 });
    const rows = await listMoods(db, '2026-11-01', '2026-11-30');
    expect(rows).toHaveLength(1);
    // The note stays when only the level changes.
    expect(rows[0]).toMatchObject({ id: '2026-11-22', date: '2026-11-22', mood: 4, note: 'Long day' });
  });

  test('different days are different rows, read in date order within the range', async () => {
    await setMood(db, { date: '2026-11-22', mood: 5 });
    await setMood(db, { date: '2026-11-20', mood: 3 });
    await setMood(db, { date: '2026-10-01', mood: 1 });
    expect((await listMoods(db, '2026-11-01', '2026-11-30')).map((row) => [row.date, row.mood])).toEqual([
      ['2026-11-20', 3],
      ['2026-11-22', 5],
    ]);
  });

  test('clearing removes the day for real', async () => {
    await setMood(db, { date: '2026-11-22', mood: 5 });
    await clearMood(db, '2026-11-22');
    expect(await db.getAllAsync('SELECT * FROM moods')).toEqual([]);
  });
});

describe('entries', () => {
  test('saved, edited in place (one id per form) and removed for real', async () => {
    await saveEntry(db, { id: 'e1', kind: 'gratitude', title: null, body: '1. Rain', mood: null, prompt_id: null });
    await saveEntry(db, { id: 'e1', kind: 'gratitude', title: null, body: '1. Rain\n2. Tea', mood: 5, prompt_id: null });
    expect(await listEntries(db)).toHaveLength(1);
    expect(await getEntry(db, 'e1')).toMatchObject({ body: '1. Rain\n2. Tea', mood: 5 });
    await removeEntry(db, 'e1');
    expect(await getEntry(db, 'e1')).toBeNull();
    expect(await db.getAllAsync('SELECT * FROM journal_entries')).toEqual([]);
  });

  test('newest first', async () => {
    await saveEntry(db, { id: 'old', kind: 'entry', title: null, body: 'a', mood: null, prompt_id: null }, '2026-11-01T10:00:00.000Z');
    await saveEntry(db, { id: 'new', kind: 'entry', title: null, body: 'b', mood: null, prompt_id: null }, '2026-11-20T10:00:00.000Z');
    expect((await listEntries(db)).map((row) => row.id)).toEqual(['new', 'old']);
  });
});

describe('sharing an entry', () => {
  test('creates one synced love note and leaves the entry private and unchanged', async () => {
    await saveEntry(db, { id: 'e1', kind: 'entry', title: null, body: 'You make Mondays easy.', mood: 2, prompt_id: null });
    const entry = await getEntry(db, 'e1');
    if (!entry) throw new Error('missing');
    await shareEntryAsNote(db, entry, { noteId: 'n1', partnerId: 'p1' });
    // A double tap reuses the dialog's note id: still one note.
    await shareEntryAsNote(db, entry, { noteId: 'n1', partnerId: 'p1' });
    const notes = await db.getAllAsync<{ id: string; kind: string; body: string; to_member: string }>('SELECT id, kind, body, to_member FROM notes');
    expect(notes).toEqual([{ id: 'n1', kind: 'note', body: 'You make Mondays easy.', to_member: 'p1' }]);
    expect(await outbox()).toEqual([{ tbl: 'notes', id: 'n1' }]);
    expect(await getEntry(db, 'e1')).toMatchObject({ body: 'You make Mondays easy.', mood: 2 });
  });
});
