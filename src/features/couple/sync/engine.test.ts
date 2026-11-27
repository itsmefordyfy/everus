import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { liveRow } from '@/db/read';
import { createTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { removeRow, writeRow, writeRows } from '@/db/write';

import { CoupleError } from '../api/protocol';
import { readCoupleState, resetCoupleSnapshotForTests, saveCoupleState } from '../lib/couple-store';
import { SOLO } from '../lib/state';
import { enqueueAllShared, syncOnce, toPushRecord } from './engine';
import { ensureLocalMedia, type MediaDownloader, type MediaUploader } from './media';
import { FakeCoupleServer } from './testing/fake-server';

const COUPLE = '7c1a1a50-0000-4000-8000-000000000001';
const A = 'member-a';
const B = 'member-b';

let a: TestDatabase;
let b: TestDatabase;
let server: FakeCoupleServer;

const at = (minute: number) => new Date(Date.UTC(2026, 10, 22, 10, minute)).toISOString();
const phone = (me: string) => (me === A ? a : b);
const write = (me: string, table: Parameters<typeof writeRow>[0], row: Record<string, unknown>, minute: number) => writeRow(table, row, { db: phone(me), memberId: me, now: at(minute) });
const sync = (me: string, extra: Partial<Parameters<typeof syncOnce>[0]> = {}) => syncOnce({ db: phone(me), me, coupleId: COUPLE, server: server.as(me), ...extra });
const outbox = (db: TestDatabase) => db.getAllAsync<{ tbl: string; id: string }>('SELECT tbl, id FROM sync_outbox ORDER BY tbl, id');
const row = <T = Record<string, unknown>>(db: TestDatabase, table: string, id: string) => db.getFirstAsync<T>(`SELECT * FROM ${table} WHERE id = ?`, id);
const memory = (id: string, extra: Record<string, unknown> = {}) => ({ id, title: 'Beach day', happened_on: '2026-06-01', ...extra });

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  resetCoupleSnapshotForTests();
  a = await createTestDatabase();
  b = await createTestDatabase();
  server = new FakeCoupleServer([A, B]);
});

afterEach(() => {
  a.close();
  b.close();
});

describe('syncOnce', () => {
  test('push then pull round trip between two phones', async () => {
    await write(A, 'people', { id: A, display_name: 'Sam' }, 1);
    await write(A, 'memories', memory('m1', { caption: 'Sun' }), 2);

    expect(await sync(A)).toMatchObject({ pushed: 2, left: false });
    expect(await outbox(a)).toEqual([]);

    const pulled = await sync(B);
    expect(pulled).toMatchObject({ applied: 2, pushed: 0 });
    expect(await row(b, 'memories', 'm1')).toMatchObject({ title: 'Beach day', caption: 'Sun', updated_by: A, updated_at: at(2), created_at: at(2), deleted_at: null });
    expect(await row(b, 'people', A)).toMatchObject({ display_name: 'Sam' });
    // Pulled rows are never queued back.
    expect(await outbox(b)).toEqual([]);

    // And the other way.
    await write(B, 'memories', { id: 'm1', is_favorite: true }, 3);
    await sync(B);
    await sync(A);
    expect(await row(a, 'memories', 'm1')).toMatchObject({ is_favorite: 1, caption: 'Sun', updated_by: B });

    // Nothing new: a sync changes nothing.
    expect(await sync(A)).toMatchObject({ applied: 0, pushed: 0 });
  });

  test('keeps my unpushed edit as a conflict', async () => {
    await write(A, 'memories', memory('m1'), 1);
    await sync(A);
    await sync(B);

    // Alex edits offline (later on the clock than Sam's edit, so time alone would pick Alex's).
    await write(A, 'memories', { id: 'm1', title: 'Our beach' }, 10);
    await write(B, 'memories', { id: 'm1', title: 'Best beach' }, 5);
    await sync(B);

    const result = await sync(A);
    expect(result.conflicts).toBe(1);
    // The server's version stays and both phones show it.
    expect(await row(a, 'memories', 'm1')).toMatchObject({ title: 'Best beach', updated_by: B });
    expect(server.row('memories', 'm1')?.data.title).toBe('Best beach');
    // Mine is kept aside, not pushed over theirs.
    const conflicts = await a.getAllAsync<{ tbl: string; row_id: string; mine: string }>('SELECT tbl, row_id, mine FROM sync_conflicts');
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({ tbl: 'memories', row_id: 'm1' });
    expect(JSON.parse(conflicts[0].mine)).toMatchObject({ title: 'Our beach', updated_at: at(10) });
    expect(await outbox(a)).toEqual([]);
  });

  test('the same edit on both phones is not a conflict', async () => {
    await write(A, 'memories', memory('m1'), 1);
    await sync(A);
    await sync(B);
    await write(A, 'memories', { id: 'm1', is_favorite: true }, 3);
    await write(B, 'memories', { id: 'm1', is_favorite: true }, 2);
    await sync(B);
    expect((await sync(A)).conflicts).toBe(0);
    expect(await a.getAllAsync('SELECT * FROM sync_conflicts')).toEqual([]);
  });

  test('drops the outbox after leaving', async () => {
    saveCoupleState({ status: 'linked', coupleId: COUPLE, partner: { memberId: B, name: 'Alex' }, plusUntil: null, aiUntil: null });
    await write(A, 'memories', memory('m1'), 1);
    // Alex unlinked (or Sam's place was taken by a reconnect) while Sam was offline.
    server.members.delete(A);

    const result = await sync(A);
    expect(result.left).toBe(true);
    expect(await outbox(a)).toEqual([]);
    expect(readCoupleState()).toEqual(SOLO);
    // Nothing reached the couple, and the phone keeps its rows (the archive).
    expect(server.pushes).toEqual([]);
    expect(await liveRow('memories', 'm1', a)).toMatchObject({ title: 'Beach day' });
  });

  test('parents before children', async () => {
    // The photo is queued before its memory…
    await write(A, 'memory_media', { id: 'p1', memory_id: 'm1', kind: 'photo', position: 0 }, 1);
    await write(A, 'memories', memory('m1'), 2);
    await write(A, 'albums', { id: 'al1', title: 'Summer', position: 0 }, 3);
    await write(A, 'album_memories', { id: 'al1:m1', album_id: 'al1', memory_id: 'm1' }, 0);

    await sync(A, { batchSize: 1 });
    // …but the memory goes first, and each table after the one it hangs off.
    expect(server.pushes.map((push) => push.records[0].tbl)).toEqual(['memories', 'memory_media', 'albums', 'album_memories']);
  });

  test('tombstone removes the row', async () => {
    await writeRows(
      [
        { table: 'memories', row: memory('m1') },
        { table: 'memory_media', row: { id: 'p1', memory_id: 'm1', kind: 'photo', position: 0 } },
      ],
      { db: a, memberId: A, now: at(1) },
    );
    await sync(A);
    await sync(B);
    expect(await liveRow('memory_media', 'p1', b)).not.toBeNull();

    await removeRow('memories', 'm1', { db: a, memberId: A, now: at(2) });
    await sync(A);
    expect(server.row('memories', 'm1')).toMatchObject({ deleted: true, data: {} });
    await sync(B);

    expect(await liveRow('memories', 'm1', b)).toBeNull();
    expect(await liveRow('memory_media', 'p1', b)).toBeNull();
    expect(await row(b, 'memories', 'm1')).toMatchObject({ deleted_at: at(2), updated_by: A });
    expect(await outbox(b)).toEqual([]);
  });

  test('partner answer arrives after I answer', async () => {
    const gate = 'daily:2026-11-22';
    const answer = (me: string, value: string) => ({ id: `${gate}:${me}`, gate, kind: 'daily', prompt_id: 'q1', member_id: me, value });
    await write(A, 'answers', answer(A, 'Tea'), 1);
    await sync(A);

    // Alex hasn't answered: Sam's answer stays on the server.
    await sync(B);
    expect(await row(b, 'answers', `${gate}:${A}`)).toBeNull();

    // Alex answers: the same run brings Sam's.
    await write(B, 'answers', answer(B, 'Coffee'), 2);
    await sync(B);
    expect(await row(b, 'answers', `${gate}:${A}`)).toMatchObject({ value: 'Tea', member_id: A });

    await sync(A);
    expect(await row(a, 'answers', `${gate}:${B}`)).toMatchObject({ value: 'Coffee', member_id: B });
  });

  test('a note to be delivered later reaches the partner only then', async () => {
    await write(A, 'notes', { id: 'n1', kind: 'note', body: 'Open me tonight', to_member: B, deliver_at: '2026-11-22T20:00:00.000Z' }, 1);
    await sync(A);
    expect(server.pushes[0].records[0].data).toMatchObject({ from_member: A });
    await sync(B);
    expect(await row(b, 'notes', 'n1')).toBeNull();
    server.now = new Date('2026-11-22T20:00:01.000Z');
    // The real server bumps released notes past the cursor; the fake keeps them in order, so read from the start.
    await b.runAsync("DELETE FROM sync_state WHERE key = 'cursor'");
    await sync(B);
    expect(await row(b, 'notes', 'n1')).toMatchObject({ body: 'Open me tonight', to_member: B });
  });

  test('drops a row the server refuses and pushes the rest', async () => {
    await write(A, 'memories', memory('m1'), 1);
    await write(A, 'memories', memory('m2'), 2);
    server.refuse.add('memories/m2');
    expect((await sync(A)).pushed).toBe(1);
    expect(server.row('memories', 'm1')).toBeDefined();
    expect(server.row('memories', 'm2')).toBeUndefined();
    expect(await outbox(a)).toEqual([]);
  });

  test('a row written again during a push stays queued', async () => {
    await write(A, 'memories', memory('m1'), 1);
    server.onPush = async () => {
      server.onPush = null;
      await write(A, 'memories', { id: 'm1', title: 'Changed while sending' }, 2);
    };
    await sync(A);
    expect(await outbox(a)).toEqual([{ tbl: 'memories', id: 'm1' }]);
    await sync(A);
    expect(server.row('memories', 'm1')?.data.title).toBe('Changed while sending');
    expect(await outbox(a)).toEqual([]);
  });

  test('a failed push keeps everything queued', async () => {
    await write(A, 'memories', memory('m1'), 1);
    const offline = { pull: server.as(A).pull, push: () => Promise.reject(new CoupleError('network')) };
    await expect(syncOnce({ db: a, me: A, coupleId: COUPLE, server: offline })).rejects.toMatchObject({ code: 'network' });
    expect(await outbox(a)).toEqual([{ tbl: 'memories', id: 'm1' }]);
  });

  test('pulls in pages from the cursor', async () => {
    for (let index = 0; index < 7; index += 1) await write(A, 'memories', memory(`m${index}`), index);
    await sync(A);
    const result = await sync(B, { pageSize: 3 });
    expect(result.pulled).toBe(7);
    expect(await b.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM memories')).toEqual({ count: 7 });
    // The cursor is past them: nothing comes twice.
    expect((await sync(B, { pageSize: 3, stepBack: false })).pulled).toBe(0);
  });

  test('media uploaded once', async () => {
    const uploads: { uri: string; basePath: string; variant: string }[] = [];
    const media: MediaUploader = {
      upload: async (input) => {
        uploads.push(input);
        return `${input.basePath}.jpg`;
      },
    };
    let clock = 1_000;
    const now = () => new Date(Date.UTC(2026, 10, 22) + (clock += 1));

    await write(A, 'memories', memory('m1'), 1);
    await write(A, 'memory_media', { id: 'p1', memory_id: 'm1', kind: 'photo', uri: 'documents://photos/p1.jpg', position: 0 }, 2);
    await sync(A, { media, now });

    // The photo and a thumbnail made from it; the row carries their refs, never the phone's path.
    expect(uploads.map((upload) => [upload.basePath, upload.variant])).toEqual([
      [`${COUPLE}/memory_media/p1-uri`, 'full'],
      [`${COUPLE}/memory_media/p1-thumb_uri`, 'thumb'],
    ]);
    const sent = server.row('memory_media', 'p1');
    expect(sent?.data.remote_path).toMatch(new RegExp(`^${COUPLE}/memory_media/p1-uri\\.jpg#\\d+$`));
    expect(sent?.data.thumb_remote_path).toMatch(/p1-thumb_uri\.jpg#\d+$/);
    expect(sent?.data).not.toHaveProperty('uri');
    expect(sent?.data).not.toHaveProperty('thumb_uri');
    expect(await row(a, 'memory_media', 'p1')).toMatchObject({ uri: 'documents://photos/p1.jpg', remote_path: sent?.data.remote_path });

    // Edited again (not the photo): no new upload, and the push isn't a change of its own.
    await write(A, 'memory_media', { id: 'p1', position: 1 }, 3);
    await sync(A, { media, now });
    expect(uploads).toHaveLength(2);
    expect(await outbox(a)).toEqual([]);

    // The partner's phone gets the ref, downloads once on demand, and keeps its file across later edits.
    await sync(B, { media, now });
    expect(await row(b, 'memory_media', 'p1')).toMatchObject({ uri: null, remote_path: sent?.data.remote_path });
    const downloads: string[] = [];
    const downloader: MediaDownloader = {
      exists: () => true,
      resolve: (stored) => stored.replace('documents://', 'file:///docs/'),
      download: async (path, name) => {
        downloads.push(path);
        return `documents://couple-media/${name}`;
      },
    };
    const shown = await ensureLocalMedia('memory_media', 'p1', 'uri', { db: b, downloader });
    expect(shown).toMatch(/^file:\/\/\/docs\/couple-media\//);
    expect(await ensureLocalMedia('memory_media', 'p1', 'uri', { db: b, downloader })).toBe(shown);
    expect(downloads).toEqual([`${COUPLE}/memory_media/p1-uri.jpg`]);
    expect(await outbox(b)).toEqual([]);

    await write(A, 'memory_media', { id: 'p1', position: 2 }, 4);
    await sync(A, { media, now });
    await sync(B, { media, now });
    expect((await row<{ uri: string | null; position: number }>(b, 'memory_media', 'p1'))?.position).toBe(2);
    expect((await row<{ uri: string | null }>(b, 'memory_media', 'p1'))?.uri).toMatch(/^documents:\/\/couple-media\//);

    // A new photo on Sam's phone: uploaded again (with its thumbnail), and Alex's copy is replaced on the next look.
    await write(A, 'memory_media', { id: 'p1', uri: 'documents://photos/p1-new.jpg' }, 5);
    await sync(A, { media, now });
    expect(uploads).toHaveLength(4);
    await sync(B, { media, now });
    expect((await row<{ uri: string | null }>(b, 'memory_media', 'p1'))?.uri).toBeNull();
  });

  test('a removed photo clears the couple’s copy', async () => {
    const media: MediaUploader = { upload: async (input) => `${input.basePath}.jpg` };
    await write(A, 'people', { id: A, display_name: 'Sam', photo: 'documents://me.jpg' }, 1);
    await sync(A, { media });
    expect(server.row('people', A)?.data.photo_remote_path).toBeTruthy();
    await write(A, 'people', { id: A, photo: null }, 2);
    await sync(A, { media });
    expect(server.row('people', A)?.data.photo_remote_path).toBeNull();
  });
});

describe('toPushRecord', () => {
  test('carries the sender of a note and the author of a capsule item', () => {
    const base = { created_at: at(1), updated_at: at(1), updated_by: A, deleted_at: null };
    expect(toPushRecord('notes', { id: 'n1', kind: 'note', body: 'Hi', media: 'documents://x.m4a', media_remote_path: null, ...base }, A)).toEqual({
      tbl: 'notes',
      id: 'n1',
      data: { kind: 'note', body: 'Hi', media_remote_path: null, created_at: at(1), from_member: A },
      updated_at: at(1),
      updated_by: A,
      deleted: false,
    });
    expect(toPushRecord('capsule_items', { id: 'i1', capsule_id: 'c1', kind: 'letter', ...base, deleted_at: at(2) }, A)).toMatchObject({ data: { capsule_id: 'c1', created_by: A }, deleted: true });
  });
});

describe('a note\u2019s envelope style (EverUs Pro, migration v11)', () => {
  const STYLED = '{"v":1,"seal":"ruby","mono":"AL","paper":"linen"}';

  test('a styled envelope travels with the note and the partner reads it', async () => {
    await write(A, 'notes', { id: 'n1', kind: 'note', body: 'Hi', to_member: B, envelope: STYLED }, 1);
    await sync(A);
    expect(server.row('notes', 'n1')?.data.envelope).toBe(STYLED);
    await sync(B);
    expect(await row(b, 'notes', 'n1')).toMatchObject({ body: 'Hi', envelope: STYLED });
  });

  test('a note with the default look sends no envelope field at all, and arrives with none', async () => {
    await write(A, 'notes', { id: 'n1', kind: 'note', body: 'Hi', to_member: B }, 1);
    await sync(A);
    expect(server.row('notes', 'n1')?.data).not.toHaveProperty('envelope');
    await sync(B);
    expect(await row(b, 'notes', 'n1')).toMatchObject({ body: 'Hi', envelope: null });
  });

  test('toPushRecord leaves a null envelope out and keeps a real one', () => {
    const base = { created_at: at(1), updated_at: at(1), updated_by: A, deleted_at: null };
    expect(toPushRecord('notes', { id: 'n1', kind: 'note', body: 'Hi', envelope: null, ...base }, A).data).not.toHaveProperty('envelope');
    expect(toPushRecord('notes', { id: 'n1', kind: 'note', body: 'Hi', envelope: STYLED, ...base }, A).data.envelope).toBe(STYLED);
  });
});

describe('Shared / Only me', () => {
  const live = (db: TestDatabase, table: string, id: string) => db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ? AND deleted_at IS NULL`, id);
  const media = (id: string, memoryId: string) => ({ id, memory_id: memoryId, kind: 'photo', position: 0 });

  test('a private memory, its photos and its album link are never sent', async () => {
    await write(A, 'memories', memory('m1', { shared: 0 }), 1);
    await write(A, 'memory_media', media('p1', 'm1'), 2);
    await write(A, 'albums', { id: 'al1', title: 'Summer', position: 0 }, 3);
    await write(A, 'album_memories', { id: 'al1:m1', album_id: 'al1', memory_id: 'm1' }, 4);
    await sync(A);
    await sync(B);
    expect(await row(b, 'memories', 'm1')).toBeNull();
    expect(await row(b, 'memory_media', 'p1')).toBeNull();
    expect(await row(b, 'album_memories', 'al1:m1')).toBeNull();
    expect(await row(b, 'albums', 'al1')).toMatchObject({ title: 'Summer' });
    // Still all there on the owner's phone.
    expect(await live(a, 'memories', 'm1')).toMatchObject({ shared: 0 });
    expect(await live(a, 'memory_media', 'p1')).not.toBeNull();
  });

  test('what the server holds of a private memory is a content-free deletion, and edits after that send nothing', async () => {
    await write(A, 'memories', memory('m1', { shared: 0, caption: 'secret' }), 1);
    await sync(A);
    const stored = JSON.stringify(server.as(A));
    expect(stored).not.toContain('secret');
    await write(A, 'memories', { id: 'm1', caption: 'more secret' }, 2);
    expect(await sync(A)).toMatchObject({ pushed: 0 });
    expect(await outbox(a)).toEqual([]);
  });

  test('switching a shared memory to Only me removes the partner\'s copy, and sharing again brings it back', async () => {
    await write(A, 'memories', memory('m1', { caption: 'Sun' }), 1);
    await write(A, 'memory_media', media('p1', 'm1'), 2);
    await write(A, 'albums', { id: 'al1', title: 'Summer', position: 0 }, 3);
    await write(A, 'album_memories', { id: 'al1:m1', album_id: 'al1', memory_id: 'm1' }, 4);
    await sync(A);
    await sync(B);
    expect(await live(b, 'memories', 'm1')).not.toBeNull();
    expect(await live(b, 'memory_media', 'p1')).not.toBeNull();

    await write(A, 'memories', { id: 'm1', shared: 0 }, 10);
    await sync(A);
    await sync(B);
    expect(await live(b, 'memories', 'm1')).toBeNull();
    expect(await live(b, 'memory_media', 'p1')).toBeNull();
    expect(await live(b, 'album_memories', 'al1:m1')).toBeNull();
    expect(await live(a, 'memories', 'm1')).toMatchObject({ caption: 'Sun', shared: 0 });
    expect(await live(a, 'memory_media', 'p1')).not.toBeNull();

    await write(A, 'memories', { id: 'm1', shared: 1 }, 20);
    await sync(A);
    await sync(B);
    expect(await live(b, 'memories', 'm1')).toMatchObject({ caption: 'Sun' });
    expect(await live(b, 'memory_media', 'p1')).not.toBeNull();
    expect(await live(b, 'album_memories', 'al1:m1')).not.toBeNull();
  });

  test('milestones, plans and albums follow the same rule, and a plan\'s votes go with it', async () => {
    await write(A, 'milestones', { id: 'ms1', title: 'First trip', date: '2024-03-01', kind: 'custom', shared: 0 }, 1);
    await write(A, 'plans', { id: 'pl1', kind: 'idea', title: 'Surprise', status: 'idea', shared: 0 }, 2);
    await write(A, 'albums', { id: 'al2', title: 'Mine', position: 1, shared: 0 }, 3);
    await sync(A);
    await sync(B);
    for (const [table, id] of [['milestones', 'ms1'], ['plans', 'pl1'], ['albums', 'al2']] as const) expect(await row(b, table, id)).toBeNull();
  });

  test('a shared item that points at a private memory is sent without the pointer', async () => {
    await write(A, 'memories', memory('m1', { shared: 0 }), 1);
    await write(A, 'milestones', { id: 'ms1', title: 'First trip', date: '2024-03-01', kind: 'custom', memory_id: 'm1' }, 2);
    await sync(A);
    await sync(B);
    expect(await row(b, 'milestones', 'ms1')).toMatchObject({ title: 'First trip', memory_id: null });
    expect(await row(a, 'milestones', 'ms1')).toMatchObject({ memory_id: 'm1' });
  });

  test('the first link queues only what is shared', async () => {
    await write(A, 'memories', memory('m1', { shared: 0 }), 1);
    await write(A, 'memories', memory('m2'), 2);
    await write(A, 'memory_media', media('p1', 'm1'), 3);
    await a.runAsync('DELETE FROM sync_outbox');
    await enqueueAllShared(a, A, at(5));
    expect((await outbox(a)).map((entry) => `${entry.tbl}:${entry.id}`)).toEqual(['memories:m2']);
  });
});

describe('Money (budgets and savings)', () => {
  const live = (db: TestDatabase, table: string, id: string) => db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ? AND deleted_at IS NULL`, id);
  const budget = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: 'Dates', amount_cents: 10000, currency: 'USD', period: 'monthly', ...extra });
  const expense = (id: string, budgetId: string, extra: Record<string, unknown> = {}) => ({ id, budget_id: budgetId, amount_cents: 1000, spent_on: '2026-11-05', paid_by: A, ...extra });

  test('a shared budget, its expenses and a savings account reach the partner', async () => {
    await write(A, 'budgets', budget('b1'), 1);
    await write(A, 'budget_entries', expense('e1', 'b1'), 2);
    await write(A, 'savings_accounts', { id: 'a1', name: 'Trip fund', currency: 'USD', target_cents: 100000 }, 3);
    await write(A, 'savings_entries', { id: 's1', account_id: 'a1', kind: 'deposit', amount_cents: 5000, made_on: '2026-11-02', made_by: A }, 4);
    await sync(A);
    await sync(B);
    expect(await live(b, 'budgets', 'b1')).toMatchObject({ name: 'Dates', amount_cents: 10000 });
    expect(await live(b, 'budget_entries', 'e1')).toMatchObject({ amount_cents: 1000, paid_by: A });
    expect(await live(b, 'savings_entries', 's1')).toMatchObject({ kind: 'deposit', amount_cents: 5000 });
  });

  test('an Only me budget, its expenses and an Only me savings account never leave the phone', async () => {
    await write(A, 'budgets', budget('b1', { shared: 0 }), 1);
    await write(A, 'budget_entries', expense('e1', 'b1'), 2);
    await write(A, 'savings_accounts', { id: 'a1', name: 'Surprise', currency: 'USD', shared: 0 }, 3);
    await write(A, 'savings_entries', { id: 's1', account_id: 'a1', kind: 'deposit', amount_cents: 5000, made_on: '2026-11-02', made_by: A }, 4);
    await sync(A);
    await sync(B);
    for (const [table, id] of [['budgets', 'b1'], ['budget_entries', 'e1'], ['savings_accounts', 'a1'], ['savings_entries', 's1']] as const) expect(await row(b, table, id)).toBeNull();
    expect(await live(a, 'budget_entries', 'e1')).not.toBeNull();
    expect(JSON.stringify(server.as(A))).not.toContain('Surprise');
  });

  test('switching a shared budget to Only me removes the partner\'s copy with its expenses, and sharing again brings them back', async () => {
    await write(A, 'budgets', budget('b1'), 1);
    await write(A, 'budget_entries', expense('e1', 'b1'), 2);
    await sync(A);
    await sync(B);
    expect(await live(b, 'budget_entries', 'e1')).not.toBeNull();
    await write(A, 'budgets', { id: 'b1', shared: 0 }, 10);
    await sync(A);
    await sync(B);
    expect(await live(b, 'budgets', 'b1')).toBeNull();
    expect(await live(b, 'budget_entries', 'e1')).toBeNull();
    expect(await live(a, 'budget_entries', 'e1')).not.toBeNull();
    await write(A, 'budgets', { id: 'b1', shared: 1 }, 20);
    await sync(A);
    await sync(B);
    expect(await live(b, 'budgets', 'b1')).not.toBeNull();
    expect(await live(b, 'budget_entries', 'e1')).not.toBeNull();
  });

  test('a shared trip budget linked to a private plan is sent without the link', async () => {
    await write(A, 'plans', { id: 'pl1', kind: 'travel', title: 'Surprise trip', status: 'idea', shared: 0 }, 1);
    await write(A, 'budgets', budget('b1', { period: 'trip', start_date: '2026-12-20', end_date: '2026-12-27', plan_id: 'pl1' }), 2);
    await write(A, 'budget_entries', expense('e1', 'b1', { plan_id: 'pl1' }), 3);
    await sync(A);
    await sync(B);
    expect(await row(b, 'budgets', 'b1')).toMatchObject({ plan_id: null });
    expect(await row(b, 'budget_entries', 'e1')).toMatchObject({ plan_id: null });
    expect(await row(a, 'budgets', 'b1')).toMatchObject({ plan_id: 'pl1' });
  });

  test('deleting a budget on one phone deletes it and its expenses on the other', async () => {
    await write(A, 'budgets', budget('b1'), 1);
    await write(A, 'budget_entries', expense('e1', 'b1'), 2);
    await sync(A);
    await sync(B);
    await removeRow('budgets', 'b1', { db: b, memberId: B, now: at(5) });
    await sync(B);
    await sync(A);
    expect(await live(a, 'budgets', 'b1')).toBeNull();
    expect(await live(a, 'budget_entries', 'e1')).toBeNull();
  });
});

describe('Visit planner (visit_plans)', () => {
  const live = (db: TestDatabase, table: string, id: string) => db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ? AND deleted_at IS NULL`, id);
  const visit = (id: string, extra: Record<string, unknown> = {}) => ({ id, starts_on: '2026-12-20', ends_on: '2026-12-27', traveler: 'creator', booked: 1, flight_notes: 'PR 102, 7:40 to 10:15', cost_cents: 45000, currency: 'PHP', cost_label: 'flights', ...extra });

  test('a plan reaches the partner with its dates, flight notes and cost, and edits and deletions follow', async () => {
    await write(A, 'visit_plans', visit('v1'), 1);
    await sync(A);
    await sync(B);
    expect(await live(b, 'visit_plans', 'v1')).toMatchObject({ starts_on: '2026-12-20', ends_on: '2026-12-27', traveler: 'creator', booked: 1, flight_notes: 'PR 102, 7:40 to 10:15', cost_cents: 45000, cost_label: 'flights', created_by: A });
    await write(B, 'visit_plans', { id: 'v1', booked: 0, to_place: 'Naga' }, 5);
    await sync(B);
    await sync(A);
    expect(await live(a, 'visit_plans', 'v1')).toMatchObject({ booked: 0, to_place: 'Naga', created_by: A });
    await removeRow('visit_plans', 'v1', { db: a, memberId: A, now: at(9) });
    await sync(A);
    await sync(B);
    expect(await live(b, 'visit_plans', 'v1')).toBeNull();
  });

  test('the first link queues the existing plans', async () => {
    await write(A, 'visit_plans', visit('v1'), 1);
    await a.runAsync('DELETE FROM sync_outbox');
    await enqueueAllShared(a, A, at(5));
    expect((await outbox(a)).map((entry) => `${entry.tbl}:${entry.id}`)).toEqual(['visit_plans:v1']);
  });

  test('a server that does not know the table yet keeps the plans queued (never dropped) and the rest still syncs', async () => {
    server.unknownTables.add('visit_plans');
    await write(A, 'memories', memory('m1'), 1);
    await write(A, 'visit_plans', visit('v1'), 2);
    const first = await sync(A);
    expect(first.pushed).toBe(1);
    expect(server.row('memories', 'm1')).toBeDefined();
    expect(server.row('visit_plans', 'v1')).toBeUndefined();
    expect(await outbox(a)).toEqual([{ tbl: 'visit_plans', id: 'v1' }]);
    // The owner pastes the SQL: the next run sends it.
    server.unknownTables.clear();
    expect((await sync(A)).pushed).toBe(1);
    expect(await outbox(a)).toEqual([]);
    await sync(B);
    expect(await live(b, 'visit_plans', 'v1')).toMatchObject({ starts_on: '2026-12-20' });
  });

  test('is sent as plain columns, with nothing about the phone', () => {
    const record = toPushRecord('visit_plans', { ...visit('v1'), created_by: A, created_at: at(1), updated_at: at(1), updated_by: A, deleted_at: null }, A);
    expect(record).toMatchObject({ tbl: 'visit_plans', id: 'v1', deleted: false });
    expect(record.data).toMatchObject({ starts_on: '2026-12-20', cost_cents: 45000, created_by: A });
    expect(Object.keys(record.data)).not.toContain('updated_at');
  });
});
