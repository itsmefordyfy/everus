import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { SYNCED_TABLES } from '@/db/sync-tables';
import { writeRow } from '@/db/write';
import { myMemberId } from '@/lib/member';

import { allTables, hasEarlierSharedStory, startFreshStory, wipeLocalDatabase } from './local-reset';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

const count = async (table: string) => (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))?.n ?? 0;

const PARTNER = 'partner-1';

/** A phone after an earlier connection: my rows, the partner's rows, my private space and sync bookkeeping. */
async function phoneAfterEarlierConnection() {
  await writeRow('people', { id: myMemberId(), display_name: 'Sam', photo: 'documents://people/me.jpg', photo_remote_path: 'c-old/people/me-photo.jpg#1' });
  await writeRow('people', { id: PARTNER, display_name: 'Alex' }, { memberId: PARTNER });
  await writeRow('couple_profile', { id: 'profile', start_date: '2020-02-14', cover_photo: 'documents://couple/cover.jpg' });
  await writeRow('memories', { id: 'm1', title: 'Our trip', happened_on: '2025-06-01' }, { memberId: PARTNER });
  await writeRow('memory_media', { id: 'mm1', memory_id: 'm1', kind: 'photo', uri: 'documents://memories/1.jpg', position: 0 }, { memberId: PARTNER });
  await writeRow('memories', { id: 'm2', title: 'Mine', happened_on: '2025-07-01' });
  await writeRow('answers', { id: `daily:2025-07-01:${myMemberId()}`, gate: 'daily:2025-07-01', kind: 'daily', prompt_id: 'q', member_id: myMemberId(), value: 'Yes' });
  await writeRow('journal_entries', { id: 'j1', kind: 'entry', body: 'Private' });
  await writeRow('moods', { id: 'mood1', date: '2025-07-01', mood: 5 });
  await db.runAsync("INSERT INTO sync_conflicts (id, tbl, row_id, mine, created_at) VALUES ('c1', 'memories', 'm1', '{}', '2025-07-01')");
  await db.runAsync("INSERT INTO sync_state (key, value) VALUES ('cursor', 'x')");
}

describe('wipeLocalDatabase', () => {
  test('wipe clears every table and names the files the rows used', async () => {
    await phoneAfterEarlierConnection();
    await writeRow('ai_chats', { id: 'chat1', mode: 'draft' });
    await writeRow('ai_messages', { id: 'msg1', chat_id: 'chat1', role: 'user', body: 'Hi' });
    const tables = await allTables(db);
    expect(tables).toEqual(expect.arrayContaining(['people', 'journal_entries', 'sync_outbox', 'sync_state']));

    const { files } = await wipeLocalDatabase(db);
    for (const table of tables) expect([table, await count(table)]).toEqual([table, 0]);
    expect(files.sort()).toEqual(['documents://couple/cover.jpg', 'documents://memories/1.jpg', 'documents://people/me.jpg']);
  });
});

describe('earlier shared story', () => {
  test('a phone with only its own rows has none', async () => {
    await writeRow('people', { id: myMemberId(), display_name: 'Sam' });
    await writeRow('memories', { id: 'm2', title: 'Mine', happened_on: '2025-07-01' });
    expect(await hasEarlierSharedStory(db, myMemberId())).toBe(false);
  });

  test('a partner’s row (even only their person) marks one', async () => {
    await writeRow('people', { id: PARTNER, display_name: 'Alex' }, { memberId: PARTNER });
    expect(await hasEarlierSharedStory(db, myMemberId())).toBe(true);
  });

  test('a new link never carries the old couple’s rows', async () => {
    await phoneAfterEarlierConnection();
    expect(await hasEarlierSharedStory(db, myMemberId())).toBe(true);

    const { files } = await startFreshStory(db, myMemberId());

    // Every shared table is empty but my own person, so linking (which queues every shared row) has nothing old to send.
    for (const { name } of SYNCED_TABLES) {
      const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM ${name}`);
      expect([name, rows.map((row) => row.id)]).toEqual([name, name === 'people' ? [myMemberId()] : []]);
    }
    expect(await db.getFirstAsync('SELECT display_name, photo, photo_remote_path FROM people WHERE id = ?', myMemberId())).toEqual({ display_name: 'Sam', photo: 'documents://people/me.jpg', photo_remote_path: null });
    expect(await count('sync_outbox')).toBe(0);
    expect(await count('sync_conflicts')).toBe(0);
    // The private space stays.
    expect(await count('journal_entries')).toBe(1);
    expect(await count('moods')).toBe(1);
    // My photo stays; the old story's files are named for removal.
    expect(files.sort()).toEqual(['documents://couple/cover.jpg', 'documents://memories/1.jpg']);
    expect(await hasEarlierSharedStory(db, myMemberId())).toBe(false);
  });
});
