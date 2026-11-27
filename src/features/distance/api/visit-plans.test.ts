import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { createTestDatabase, type TestDatabase } from '@/db/testing/node-database';

import { deleteVisitPlan, getVisitPlan, listVisitPlans, saveVisitPlan } from './visit-plans';

let db: TestDatabase;
const context = (minute: number, memberId = 'me') => ({ db, memberId, now: new Date(Date.UTC(2026, 10, 25, 10, minute)).toISOString() });
const outbox = () => db.getAllAsync<{ tbl: string; id: string }>('SELECT tbl, id FROM sync_outbox');

beforeEach(async () => {
  db = await createTestDatabase();
});
afterEach(() => db.close());

describe('visit plans', () => {
  test('a saved plan is stamped with its maker, queued for the partner and listed soonest first', async () => {
    await saveVisitPlan({ id: 'b', starts_on: '2026-12-20', traveler: 'creator', booked: 1 }, context(1));
    await saveVisitPlan({ id: 'a', starts_on: '2026-12-01', traveler: 'other' }, context(2));
    expect((await listVisitPlans(db)).map((plan) => plan.id)).toEqual(['a', 'b']);
    expect(await getVisitPlan(db, 'b')).toMatchObject({ created_by: 'me', updated_by: 'me', booked: 1 });
    expect(await outbox()).toEqual(expect.arrayContaining([{ tbl: 'visit_plans', id: 'a' }, { tbl: 'visit_plans', id: 'b' }]));
  });

  test('saving the same id again edits it and keeps who made it', async () => {
    await saveVisitPlan({ id: 'a', starts_on: '2026-12-01' }, context(1, 'me'));
    await saveVisitPlan({ id: 'a', starts_on: '2026-12-03', booked: 1 }, context(2, 'partner'));
    expect(await listVisitPlans(db)).toHaveLength(1);
    expect(await getVisitPlan(db, 'a')).toMatchObject({ starts_on: '2026-12-03', booked: 1, created_by: 'me', updated_by: 'partner' });
  });

  test('deleting hides the plan, keeps the row for sync and queues the deletion', async () => {
    await saveVisitPlan({ id: 'a', starts_on: '2026-12-01' }, context(1));
    await db.runAsync('DELETE FROM sync_outbox');
    await deleteVisitPlan('a', context(3));
    expect(await listVisitPlans(db)).toEqual([]);
    expect(await getVisitPlan(db, 'a')).toBeNull();
    expect(await db.getFirstAsync('SELECT deleted_at FROM visit_plans WHERE id = ?', 'a')).toMatchObject({ deleted_at: expect.any(String) });
    expect(await outbox()).toEqual([{ tbl: 'visit_plans', id: 'a' }]);
  });
});
