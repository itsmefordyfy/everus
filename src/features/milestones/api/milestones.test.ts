import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRow } from '@/db/write';

import { emptyDraft } from '../lib/form';
import { readMemoryChoices, readMilestone, readMilestones, readReminderSource, removeMilestone, saveMilestone } from './milestones';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

describe('milestones api', () => {
  test('a linked memory points back at the milestone, and stops when it is taken off', async () => {
    await writeRow('memories', { id: 'mem1', title: 'First date', happened_on: '2019-03-14' });
    await writeRow('memories', { id: 'mem2', title: 'Another', happened_on: '2019-03-15', milestone_id: 'other' });
    const draft = { ...emptyDraft('first_date'), date: '2019-03-14', memoryId: 'mem1' };
    await saveMilestone(draft, 'm1');
    expect(await db.getFirstAsync('SELECT milestone_id FROM memories WHERE id = ?', 'mem1')).toEqual({ milestone_id: 'm1' });

    await saveMilestone({ ...draft, memoryId: 'mem2' }, 'm1');
    expect(await db.getFirstAsync('SELECT milestone_id FROM memories WHERE id = ?', 'mem1')).toEqual({ milestone_id: null });
    // mem2 already belongs to another milestone: left alone.
    expect(await db.getFirstAsync('SELECT milestone_id FROM memories WHERE id = ?', 'mem2')).toEqual({ milestone_id: 'other' });
  });

  test('saving twice under the form’s id keeps one row', async () => {
    const draft = { ...emptyDraft('first_date'), date: '2019-03-14' };
    await saveMilestone(draft, 'm1');
    await saveMilestone({ ...draft, note: 'Coffee' }, 'm1');
    const rows = await readMilestones(db);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'm1', title: 'Our first date', kind: 'first_date', repeats_yearly: 1, note: 'Coffee' });
  });

  test('removing a milestone hides it and leaves its linked memory, unlinked', async () => {
    await writeRow('memories', { id: 'mem1', title: 'Our first date', happened_on: '2019-03-14', milestone_id: 'm1' });
    await saveMilestone({ ...emptyDraft('first_date'), date: '2019-03-14', memoryId: 'mem1' }, 'm1');
    await removeMilestone('m1');
    expect(await readMilestone(db, 'm1')).toBeNull();
    expect(await readMilestones(db)).toEqual([]);
    expect(await db.getFirstAsync('SELECT milestone_id, deleted_at FROM memories WHERE id = ?', 'mem1')).toEqual({ milestone_id: null, deleted_at: null });
  });

  test('memory choices are the newest live memories', async () => {
    await writeRow('memories', { id: 'a', title: 'Old', happened_on: '2020-01-01' });
    await writeRow('memories', { id: 'b', title: 'New', happened_on: '2026-01-01' });
    await writeRow('memories', { id: 'c', title: 'Gone', happened_on: '2026-02-01', deleted_at: null });
    await db.runAsync('UPDATE memories SET deleted_at = ? WHERE id = ?', '2026-03-01T00:00:00.000Z', 'c');
    expect((await readMemoryChoices(db)).map((memory) => memory.id)).toEqual(['b', 'a']);
  });

  test('the reminder source reads the profile, milestones and people', async () => {
    await writeRow('couple_profile', { id: 'profile', start_date: '2023-12-14' });
    await writeRow('people', { id: 'leo', display_name: 'Leo', birthday: '1994-12-20' });
    const source = await readReminderSource(db);
    expect(source.profile?.start_date).toBe('2023-12-14');
    expect(source.people.map((person) => person.id)).toEqual(['leo']);
    expect(source.milestones).toEqual([]);
  });
});
