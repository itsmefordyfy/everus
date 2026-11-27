import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { onDataChanged } from '@/lib/data-changed';
import { myMemberId } from '@/lib/member';

import { liveRow, liveRows } from './read';
import { openTestDatabase, type TestDatabase } from './testing/node-database';
import { applyRemoteRow, applyRemoteRows, removeRow, writeRow, writeRows } from './write';

let db: TestDatabase;

const outbox = () => db.getAllAsync<{ tbl: string; id: string }>('SELECT tbl, id FROM sync_outbox ORDER BY tbl, id');
const row = <T,>(table: string, id: string) => db.getFirstAsync<T>(`SELECT * FROM ${table} WHERE id = ?`, id);

const memory = (id: string, extra: Record<string, unknown> = {}) => ({ id, title: 'Beach day', happened_on: '2026-06-01', ...extra });

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

describe('writeRow', () => {
  test('inserts a synced row with its stamps and queues it for sync', async () => {
    await writeRow('memories', memory('m1'), { now: '2026-11-22T10:00:00.000Z' });
    expect(await row('memories', 'm1')).toMatchObject({
      title: 'Beach day',
      created_at: '2026-11-22T10:00:00.000Z',
      updated_at: '2026-11-22T10:00:00.000Z',
      updated_by: myMemberId(),
      deleted_at: null,
      is_favorite: 0,
    });
    expect(await outbox()).toEqual([{ tbl: 'memories', id: 'm1' }]);
  });

  test('an update keeps created_at and untouched columns, bumps updated_at, and queues once', async () => {
    await writeRow('memories', memory('m1', { caption: 'Sun' }), { now: '2026-11-22T10:00:00.000Z' });
    await writeRow('memories', { id: 'm1', is_favorite: true }, { now: '2026-11-22T11:00:00.000Z' });
    expect(await row('memories', 'm1')).toMatchObject({ caption: 'Sun', is_favorite: 1, created_at: '2026-11-22T10:00:00.000Z', updated_at: '2026-11-22T11:00:00.000Z' });
    expect(await outbox()).toEqual([{ tbl: 'memories', id: 'm1' }]);
  });

  test('a local-only table is never queued for sync', async () => {
    await writeRow('journal_entries', { id: 'j1', kind: 'entry', body: 'Only mine' });
    await writeRow('moods', { id: 'd1', date: '2026-11-22', mood: 4 });
    expect(await row('journal_entries', 'j1')).toMatchObject({ body: 'Only mine' });
    expect(await outbox()).toEqual([]);
  });

  test('objects are stored as JSON and booleans as 0/1', async () => {
    await writeRow('answers', { id: 'daily:2026-11-22:me', gate: 'daily:2026-11-22', kind: 'quiz', prompt_id: 'q1', member_id: 'me', value: { picks: [1, 2] } });
    expect((await row<{ value: string }>('answers', 'daily:2026-11-22:me'))?.value).toBe('{"picks":[1,2]}');
  });

  test('says the data changed', async () => {
    const listener = jest.fn();
    const stop = onDataChanged(listener);
    await writeRow('memories', memory('m1'));
    stop();
    expect(listener).toHaveBeenCalledWith('local');
  });

  test('writing a deleted row brings it back', async () => {
    await writeRow('plan_votes', { id: 'p1:me', plan_id: 'p1', member_id: 'me', vote: 'love' });
    await removeRow('plan_votes', 'p1:me');
    await writeRow('plan_votes', { id: 'p1:me', plan_id: 'p1', member_id: 'me', vote: 'maybe' });
    expect(await row('plan_votes', 'p1:me')).toMatchObject({ vote: 'maybe', deleted_at: null });
  });

  test('refuses a row without an id', async () => {
    await expect(writeRow('memories', { title: 'No id' })).rejects.toThrow(/id/);
  });

  test('writeRows saves several rows in one transaction, all or nothing', async () => {
    await expect(writeRows([
      { table: 'memories', row: memory('m1') },
      { table: 'memory_media', row: { id: 'x1', memory_id: 'm1' } },
    ])).rejects.toThrow();
    expect(await row('memories', 'm1')).toBeNull();
    await writeRows([
      { table: 'memories', row: memory('m1') },
      { table: 'memory_media', row: { id: 'x1', memory_id: 'm1', kind: 'photo' } },
    ]);
    expect(await outbox()).toEqual([{ tbl: 'memories', id: 'm1' }, { tbl: 'memory_media', id: 'x1' }]);
  });
});

describe('removeRow', () => {
  test('soft-deletes and cascades to dependents, detaching links, all queued', async () => {
    await writeRows([
      { table: 'memories', row: memory('m1') },
      { table: 'memory_media', row: { id: 'x1', memory_id: 'm1', kind: 'photo' } },
      { table: 'memory_media', row: { id: 'x2', memory_id: 'm1', kind: 'video' } },
      { table: 'albums', row: { id: 'a1', title: 'Summer', cover_memory_id: 'm1' } },
      { table: 'album_memories', row: { id: 'a1:m1', album_id: 'a1', memory_id: 'm1' } },
      { table: 'milestones', row: { id: 's1', title: 'First trip', date: '2026-06-01', kind: 'custom', memory_id: 'm1' } },
      { table: 'memories', row: memory('m2') },
      { table: 'memory_media', row: { id: 'y1', memory_id: 'm2', kind: 'photo' } },
    ]);
    await db.runAsync('DELETE FROM sync_outbox');

    await removeRow('memories', 'm1', { now: '2026-11-22T12:00:00.000Z' });

    expect(await row('memories', 'm1')).toMatchObject({ deleted_at: '2026-11-22T12:00:00.000Z', updated_at: '2026-11-22T12:00:00.000Z' });
    expect(await liveRow('memories', 'm1')).toBeNull();
    expect((await liveRows('memory_media')).map((media) => media.id)).toEqual(['y1']);
    expect(await liveRows('album_memories')).toEqual([]);
    expect(await liveRow('albums', 'a1')).toMatchObject({ cover_memory_id: null });
    expect(await liveRow('milestones', 's1')).toMatchObject({ memory_id: null });
    expect(await outbox()).toEqual([
      { tbl: 'album_memories', id: 'a1:m1' },
      { tbl: 'albums', id: 'a1' },
      { tbl: 'memories', id: 'm1' },
      { tbl: 'memory_media', id: 'x1' },
      { tbl: 'memory_media', id: 'x2' },
      { tbl: 'milestones', id: 's1' },
    ]);
  });

  test('removing an album keeps its memories', async () => {
    await writeRows([
      { table: 'memories', row: memory('m1') },
      { table: 'albums', row: { id: 'a1', title: 'Summer' } },
      { table: 'album_memories', row: { id: 'a1:m1', album_id: 'a1', memory_id: 'm1' } },
    ]);
    await removeRow('albums', 'a1');
    expect(await liveRow('memories', 'm1')).not.toBeNull();
    expect(await liveRows('album_memories')).toEqual([]);
  });

  test('cascades capsules, notes, plans and challenge runs', async () => {
    await writeRows([
      { table: 'capsules', row: { id: 'c1', kind: 'capsule', title: 'Ten years' } },
      { table: 'capsule_items', row: { id: 'ci1', capsule_id: 'c1', kind: 'letter' } },
      { table: 'capsule_opens', row: { id: 'c1:me', capsule_id: 'c1', member_id: 'me', opened_at: '2026-11-22T00:00:00Z' } },
      { table: 'notes', row: { id: 'n1', kind: 'note' } },
      { table: 'note_reads', row: { id: 'n1:me', note_id: 'n1', member_id: 'me', read_at: '2026-11-22T00:00:00Z' } },
      { table: 'note_reactions', row: { id: 'n1:me', note_id: 'n1', member_id: 'me', emoji: '❤️' } },
      { table: 'plans', row: { id: 'p1', kind: 'date_idea', title: 'Picnic' } },
      { table: 'plan_votes', row: { id: 'p1:me', plan_id: 'p1', member_id: 'me', vote: 'love' } },
      { table: 'challenge_runs', row: { id: 'r1', challenge_id: 'appreciation-7', started_on: '2026-11-22', status: 'active' } },
      { table: 'challenge_days', row: { id: 'r1:1:me', run_id: 'r1', day: 1, member_id: 'me' } },
    ]);
    await removeRow('capsules', 'c1');
    await removeRow('notes', 'n1');
    await removeRow('plans', 'p1');
    await removeRow('challenge_runs', 'r1');
    for (const table of ['capsule_items', 'capsule_opens', 'note_reads', 'note_reactions', 'plan_votes', 'challenge_days'] as const) {
      expect(await liveRows(table)).toEqual([]);
    }
  });

  test('removing twice changes nothing the second time', async () => {
    await writeRow('memories', memory('m1'));
    await removeRow('memories', 'm1', { now: '2026-11-22T12:00:00.000Z' });
    await removeRow('memories', 'm1', { now: '2026-11-23T12:00:00.000Z' });
    expect(await row('memories', 'm1')).toMatchObject({ deleted_at: '2026-11-22T12:00:00.000Z' });
  });

  test('local-only rows are deleted for real, with their dependents', async () => {
    await writeRows([
      { table: 'ai_chats', row: { id: 'chat1', mode: 'draft' } },
      { table: 'ai_messages', row: { id: 'msg1', chat_id: 'chat1', role: 'user', body: 'Hi' } },
    ]);
    await removeRow('ai_chats', 'chat1');
    expect(await row('ai_chats', 'chat1')).toBeNull();
    expect(await row('ai_messages', 'msg1')).toBeNull();
    expect(await outbox()).toEqual([]);
  });
});

describe('applyRemoteRow', () => {
  const remote = {
    id: 'm9',
    title: 'From Alex',
    happened_on: '2026-05-05',
    is_favorite: 1,
    created_at: '2026-11-20T08:00:00.000Z',
    updated_at: '2026-11-21T08:00:00.000Z',
    updated_by: 'partner-id',
    deleted_at: null,
  };

  test('writes the row as the partner left it, without queueing it', async () => {
    await applyRemoteRow('memories', remote);
    expect(await row('memories', 'm9')).toMatchObject({ title: 'From Alex', updated_at: '2026-11-21T08:00:00.000Z', updated_by: 'partner-id' });
    expect(await outbox()).toEqual([]);
  });

  test('overwrites an older local copy without touching the outbox', async () => {
    await writeRow('memories', { ...memory('m9'), title: 'Mine' });
    await applyRemoteRow('memories', remote);
    expect(await row('memories', 'm9')).toMatchObject({ title: 'From Alex', updated_by: 'partner-id' });
    expect(await outbox()).toEqual([{ tbl: 'memories', id: 'm9' }]);
  });

  test('skips columns this version of the app doesn\'t have', async () => {
    await applyRemoteRow('memories', { ...remote, mood_color: 'pink' });
    expect(await row('memories', 'm9')).not.toHaveProperty('mood_color');
  });

  test('refuses a local-only table', async () => {
    await expect(applyRemoteRow('journal_entries' as never, { id: 'j1' })).rejects.toThrow(/not synced/);
  });

  test('applyRemoteRows applies a batch and says it came from sync, once', async () => {
    const listener = jest.fn();
    const stop = onDataChanged(listener);
    await applyRemoteRows([
      { table: 'memories', row: remote },
      { table: 'memory_media', row: { id: 'z1', memory_id: 'm9', kind: 'photo', position: 0, created_at: remote.created_at, updated_at: remote.updated_at } },
    ]);
    stop();
    expect(listener.mock.calls).toEqual([['sync']]);
    expect(await liveRows('memory_media')).toHaveLength(1);
  });
});

describe('created_by (migration v2)', () => {
  test('an insert names its creator; a later edit by the partner keeps it', async () => {
    await writeRow('memories', memory('m1'), { now: '2026-11-22T10:00:00.000Z' });
    await writeRow('memories', { id: 'm1', title: 'Edited' }, { now: '2026-11-22T11:00:00.000Z', memberId: 'partner' });
    expect(await row('memories', 'm1')).toMatchObject({ created_by: myMemberId(), updated_by: 'partner' });
    await writeRow('plans', { id: 'p1', kind: 'date_idea', title: 'Picnic' }, { memberId: 'partner' });
    expect(await row('plans', 'p1')).toMatchObject({ created_by: 'partner' });
  });

  test('a creator named by the caller wins, and memories, plans, milestones and albums get one', async () => {
    await writeRow('memories', memory('m1', { created_by: 'someone' }));
    expect(await row('memories', 'm1')).toMatchObject({ created_by: 'someone' });
    await writeRow('milestones', { id: 'ms1', title: 'First date', date: '2020-01-01', kind: 'first_date' });
    expect(await row('milestones', 'ms1')).toMatchObject({ created_by: expect.any(String) });
    expect(await db.getFirstAsync(`SELECT name FROM pragma_table_info('notes') WHERE name = 'created_by'`)).toBeNull();
  });

  test('a pulled row keeps its creator, and a pull from an older app (no created_by) leaves it alone', async () => {
    await applyRemoteRow('memories', { ...memory('m1'), created_at: '2026-11-22T10:00:00.000Z', updated_at: '2026-11-22T10:00:00.000Z', updated_by: 'partner', created_by: 'partner', deleted_at: null }, { db });
    expect(await row('memories', 'm1')).toMatchObject({ created_by: 'partner' });
    await applyRemoteRow('memories', { ...memory('m1'), title: 'Older app edit', created_at: '2026-11-22T10:00:00.000Z', updated_at: '2026-11-22T12:00:00.000Z', updated_by: 'partner', deleted_at: null }, { db });
    expect(await row('memories', 'm1')).toMatchObject({ title: 'Older app edit', created_by: 'partner' });
  });
});

describe('Shared / Only me (migration v3)', () => {
  test('existing and new rows are shared unless said otherwise', async () => {
    await writeRow('memories', memory('m1'));
    await writeRow('plans', { id: 'p1', kind: 'date_idea', title: 'Picnic' });
    expect(await row('memories', 'm1')).toMatchObject({ shared: 1 });
    expect(await row('plans', 'p1')).toMatchObject({ shared: 1 });
    await writeRow('milestones', { id: 'ms1', title: 'First date', date: '2020-01-01', kind: 'first_date', shared: 0 });
    expect(await row('milestones', 'ms1')).toMatchObject({ shared: 0 });
  });

  test('changing the choice stamps and queues what hangs off the row; an unchanged choice does not', async () => {
    await writeRow('memories', memory('m1'), { now: '2026-11-22T10:00:00.000Z' });
    await writeRow('memory_media', { id: 'p1', memory_id: 'm1', kind: 'photo', position: 0 }, { now: '2026-11-22T10:00:00.000Z' });
    await writeRow('albums', { id: 'al', title: 'A', position: 0 }, { now: '2026-11-22T10:00:00.000Z' });
    await writeRow('album_memories', { id: 'al:m1', album_id: 'al', memory_id: 'm1' }, { now: '2026-11-22T10:00:00.000Z' });
    await db.runAsync('DELETE FROM sync_outbox');

    await writeRow('memories', { id: 'm1', caption: 'edit only', shared: 1 }, { now: '2026-11-22T11:00:00.000Z' });
    expect(await outbox()).toEqual([{ tbl: 'memories', id: 'm1' }]);

    await db.runAsync('DELETE FROM sync_outbox');
    await writeRow('memories', { id: 'm1', shared: 0 }, { now: '2026-11-22T12:00:00.000Z' });
    expect(await outbox()).toEqual([
      { tbl: 'album_memories', id: 'al:m1' },
      { tbl: 'memories', id: 'm1' },
      { tbl: 'memory_media', id: 'p1' },
    ]);
    expect(await row('memory_media', 'p1')).toMatchObject({ updated_at: '2026-11-22T12:00:00.000Z' });
    // The album itself is not part of the memory's choice.
    expect(await row('albums', 'al')).toMatchObject({ updated_at: '2026-11-22T10:00:00.000Z' });
  });
});
