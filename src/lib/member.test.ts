import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRows } from '@/db/write';

import { kvGet } from './kv';
import { MEMBER_ID_KEY, myMemberId, rekeyMember, setMemberId } from './member';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

describe('myMemberId', () => {
  test('is a UUID made once and kept', () => {
    const id = myMemberId();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(myMemberId()).toBe(id);
    expect(kvGet(MEMBER_ID_KEY)).toBe(id);
  });
});

describe('setMemberId', () => {
  test('re-keys my person, my composite ids and every member column, and queues the moved rows', async () => {
    const old = myMemberId();
    const partner = 'partner-0000';
    await writeRows([
      { table: 'people', row: { id: old, display_name: 'Sam' } },
      { table: 'people', row: { id: partner, display_name: 'Alex' } },
      { table: 'answers', row: { id: `daily:2026-11-22:${old}`, gate: 'daily:2026-11-22', kind: 'daily', prompt_id: 'q1', member_id: old, value: 'Tea' } },
      { table: 'answer_reactions', row: { id: `daily:2026-11-22:${old}`, gate: 'daily:2026-11-22', member_id: old, emoji: '❤️' } },
      { table: 'challenge_days', row: { id: `r1:3:${old}`, run_id: 'r1', day: 3, member_id: old } },
      { table: 'plan_votes', row: { id: `p1:${old}`, plan_id: 'p1', member_id: old, vote: 'love' } },
      { table: 'note_reads', row: { id: `n1:${old}`, note_id: 'n1', member_id: old, read_at: '2026-11-22T00:00:00Z' } },
      { table: 'note_reactions', row: { id: `n1:${old}`, note_id: 'n1', member_id: old, emoji: '🥰' } },
      { table: 'capsule_opens', row: { id: `c1:${old}`, capsule_id: 'c1', member_id: old, opened_at: '2026-11-22T00:00:00Z' } },
      { table: 'notes', row: { id: 'n2', kind: 'note', to_member: old } },
      { table: 'capsules', row: { id: 'c2', kind: 'capsule', title: 'For me', for_member: old } },
      { table: 'memories', row: { id: 'm1', title: 'Beach', happened_on: '2026-06-01' } },
    ]);
    // Alex's own rows keep Alex's ids.
    await db.runAsync('UPDATE people SET updated_by = ? WHERE id = ?', partner, partner);

    await setMemberId('new-member');

    expect(myMemberId()).toBe('new-member');
    expect(await db.getAllAsync('SELECT id, updated_by FROM people ORDER BY display_name')).toEqual([
      { id: partner, updated_by: partner },
      { id: 'new-member', updated_by: 'new-member' },
    ]);
    expect(await db.getFirstAsync('SELECT id, member_id FROM answers')).toEqual({ id: 'daily:2026-11-22:new-member', member_id: 'new-member' });
    for (const [table, id] of [
      ['answer_reactions', 'daily:2026-11-22:new-member'],
      ['challenge_days', 'r1:3:new-member'],
      ['plan_votes', 'p1:new-member'],
      ['note_reads', 'n1:new-member'],
      ['note_reactions', 'n1:new-member'],
      ['capsule_opens', 'c1:new-member'],
    ] as const) {
      expect(await db.getFirstAsync(`SELECT id, member_id FROM ${table}`)).toEqual({ id, member_id: 'new-member' });
    }
    expect(await db.getFirstAsync('SELECT to_member FROM notes')).toEqual({ to_member: 'new-member' });
    expect(await db.getFirstAsync('SELECT for_member FROM capsules')).toEqual({ for_member: 'new-member' });
    expect(await db.getFirstAsync('SELECT updated_by FROM memories')).toEqual({ updated_by: 'new-member' });

    const queued = await db.getAllAsync<{ id: string }>('SELECT id FROM sync_outbox');
    expect(queued.some((entry) => entry.id.includes(old))).toBe(false);
    expect(queued.map((entry) => entry.id)).toEqual(expect.arrayContaining(['new-member', 'p1:new-member', 'm1', 'n2']));
  });

  test('setting the same id changes nothing', async () => {
    const id = myMemberId();
    await writeRows([{ table: 'people', row: { id, display_name: 'Sam' } }]);
    await setMemberId(id);
    expect(await db.getFirstAsync('SELECT id FROM people')).toEqual({ id });
  });

  test('rekeyMember only rewrites whole id parts, never a substring of another id', async () => {
    await writeRows([
      { table: 'plan_votes', row: { id: 'p1:ab', plan_id: 'p1', member_id: 'ab', vote: 'love' } },
      { table: 'plan_votes', row: { id: 'p1:abc', plan_id: 'p1', member_id: 'abc', vote: 'no' } },
    ]);
    await rekeyMember('ab', 'zz');
    expect(await db.getAllAsync('SELECT id, member_id FROM plan_votes ORDER BY id')).toEqual([
      { id: 'p1:abc', member_id: 'abc' },
      { id: 'p1:zz', member_id: 'zz' },
    ]);
  });
});
