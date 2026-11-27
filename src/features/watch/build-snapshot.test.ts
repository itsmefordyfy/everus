import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { createTestDatabase, type TestDatabase } from '@/db/testing/node-database';

import { buildWatchSnapshot, type SnapshotOptions } from './build-snapshot';

const NOW = new Date(2026, 10, 23, 12, 0, 0);
let db: TestDatabase;

const options = (plus: boolean): SnapshotOptions => ({ now: NOW, linked: true, me: 'me', partnerId: 'leo', partnerAnsweredToday: false, lastPulseAt: null, plus });

beforeEach(async () => {
  db = await createTestDatabase();
  await db.runAsync("INSERT INTO couple_profile (id, start_date, apart, next_visit, created_at, updated_at) VALUES ('profile', '2023-12-14', 1, NULL, 'x', 'x')");
  await db.runAsync("INSERT INTO people (id, display_name, created_at, updated_at) VALUES ('me', 'Mia', 'x', 'x')");
  await db.runAsync("INSERT INTO visit_plans (id, starts_on, from_place, to_place, booked, created_at, updated_at) VALUES ('v1', '2026-12-05', 'Manila', 'Naga', 1, 'x', 'x')");
});
afterEach(() => db.close());

describe('buildWatchSnapshot and the next visit', () => {
  test('a Free couple’s snapshot has no visit', async () => {
    expect((await buildWatchSnapshot(db, options(false))).visit).toBeNull();
  });

  test('a Plus couple’s snapshot has the next visit from the planner', async () => {
    expect((await buildWatchSnapshot(db, options(true))).visit).toEqual({ date: '2026-12-05', title: 'Manila to Naga' });
  });

  test('a removed visit is gone, and switching We’re apart off hides the rest', async () => {
    await db.runAsync("UPDATE visit_plans SET deleted_at = 'x' WHERE id = 'v1'");
    expect((await buildWatchSnapshot(db, options(true))).visit).toBeNull();
    await db.runAsync("UPDATE visit_plans SET deleted_at = NULL WHERE id = 'v1'");
    await db.runAsync("UPDATE couple_profile SET apart = 0 WHERE id = 'profile'");
    expect((await buildWatchSnapshot(db, options(true))).visit).toBeNull();
  });
});
