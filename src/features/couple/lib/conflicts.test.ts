import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { createTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRow } from '@/db/write';

import { syncOnce } from '../sync/engine';
import { FakeCoupleServer } from '../sync/testing/fake-server';
import { countConflicts, listConflicts, resolveConflict } from './conflicts';

const COUPLE = '7c1a1a50-0000-4000-8000-000000000001';
const at = (minute: number) => new Date(Date.UTC(2026, 10, 22, 10, minute)).toISOString();

let a: TestDatabase;
let b: TestDatabase;
let server: FakeCoupleServer;

const sync = (db: TestDatabase, me: string) => syncOnce({ db, me, coupleId: COUPLE, server: server.as(me) });

/** Sam's edit loses to Alex's, which reached the server first. */
async function conflictOnA(): Promise<void> {
  await writeRow('memories', { id: 'm1', title: 'Beach', happened_on: '2026-06-01' }, { db: a, memberId: 'a', now: at(1) });
  await sync(a, 'a');
  await sync(b, 'b');
  await writeRow('memories', { id: 'm1', title: 'Sam’s title' }, { db: a, memberId: 'a', now: at(3) });
  await writeRow('memories', { id: 'm1', title: 'Alex’s title' }, { db: b, memberId: 'b', now: at(2) });
  await sync(b, 'b');
  await sync(a, 'a');
}

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  a = await createTestDatabase();
  b = await createTestDatabase();
  server = new FakeCoupleServer(['a', 'b']);
});

afterEach(() => {
  a.close();
  b.close();
});

describe('conflicts', () => {
  test('lists the set-aside edit', async () => {
    await conflictOnA();
    expect(await countConflicts(a)).toBe(1);
    const [conflict] = await listConflicts({ table: 'memories', rowId: 'm1' }, a);
    expect(conflict).toMatchObject({ table: 'memories', rowId: 'm1', mine: { title: 'Sam’s title' } });
    expect(await listConflicts({ rowId: 'other' }, a)).toEqual([]);
  });

  test('"Use my version" writes mine again and it reaches the partner', async () => {
    await conflictOnA();
    const [conflict] = await listConflicts({}, a);
    await resolveConflict(conflict.id, 'mine', { db: a, memberId: 'a', now: at(4) });
    expect(await countConflicts(a)).toBe(0);
    expect(await a.getFirstAsync('SELECT title, updated_at FROM memories WHERE id = ?', 'm1')).toEqual({ title: 'Sam’s title', updated_at: at(4) });
    await sync(a, 'a');
    await sync(b, 'b');
    expect(await b.getFirstAsync('SELECT title FROM memories WHERE id = ?', 'm1')).toEqual({ title: 'Sam’s title' });
  });

  test('"Keep theirs" only forgets mine', async () => {
    await conflictOnA();
    const [conflict] = await listConflicts({}, a);
    await resolveConflict(conflict.id, 'theirs', { db: a });
    expect(await countConflicts(a)).toBe(0);
    expect(await a.getFirstAsync('SELECT title FROM memories WHERE id = ?', 'm1')).toEqual({ title: 'Alex’s title' });
    expect(await a.getAllAsync('SELECT * FROM sync_outbox')).toEqual([]);
  });
});
