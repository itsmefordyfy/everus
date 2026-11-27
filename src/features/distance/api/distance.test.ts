import { afterEach, beforeEach, expect, test } from '@jest/globals';

import { liveRow } from '@/db/read';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { writeRow } from '@/db/write';
import { myMemberId } from '@/lib/member';

import { finishVisit, saveDistance, syncMyTimeZone } from './distance';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

const settings = { apart: true, apartSince: '2026-02-01', nextVisit: '2026-03-20', nextVisitNote: '  Manila to Naga ' };

test('saves the settings on the couple row and my city and zone on my own row', async () => {
  const me = myMemberId();
  await writeRow('people', { id: me, display_name: 'Mia' });
  const saved = await saveDistance(settings, { city: ' Seattle ', timeZone: 'America/Los_Angeles' });
  expect(saved).toBe(true);
  expect(await liveRow('couple_profile', COUPLE_PROFILE_ID, db)).toMatchObject({ apart: 1, apart_since: '2026-02-01', next_visit: '2026-03-20', next_visit_note: 'Manila to Naga' });
  expect(await liveRow('people', me, db)).toMatchObject({ display_name: 'Mia', city: 'Seattle', time_zone: 'America/Los_Angeles' });
});

test('an invalid or missing zone leaves the saved one alone', async () => {
  const me = myMemberId();
  await writeRow('people', { id: me, display_name: 'Mia', time_zone: 'Asia/Manila' });
  await saveDistance(settings, { city: null, timeZone: 'Mars/Olympus' });
  await saveDistance(settings, { city: null, timeZone: null });
  expect(await liveRow('people', me, db)).toMatchObject({ city: null, time_zone: 'Asia/Manila' });
});

test('without my person row only the couple settings are saved, and it says so', async () => {
  const saved = await saveDistance({ ...settings, apart: false }, { city: 'Seattle', timeZone: 'America/Los_Angeles' });
  expect(saved).toBe(false);
  expect(await liveRow('couple_profile', COUPLE_PROFILE_ID, db)).toMatchObject({ apart: 0 });
  expect(await liveRow('people', myMemberId(), db)).toBeNull();
});

test('switching it off keeps the days so switching it on again picks up where it was', async () => {
  await saveDistance(settings, null);
  await saveDistance({ ...settings, apart: false }, null);
  expect(await liveRow('couple_profile', COUPLE_PROFILE_ID, db)).toMatchObject({ apart: 0, next_visit: '2026-03-20' });
});

test('the zone follows the phone, and is written only when it changed', async () => {
  const me = myMemberId();
  await writeRow('people', { id: me, display_name: 'Mia', time_zone: 'Asia/Manila' });
  const queued = async () => (await db.getAllAsync<{ id: string }>("SELECT id FROM sync_outbox WHERE tbl = 'people'")).length;
  await db.runAsync('DELETE FROM sync_outbox');
  expect(await syncMyTimeZone('Asia/Manila', db)).toBe(false);
  expect(await queued()).toBe(0);
  expect(await syncMyTimeZone('Asia/Tokyo', db)).toBe(true);
  expect(await queued()).toBe(1);
  expect(await liveRow('people', me, db)).toMatchObject({ time_zone: 'Asia/Tokyo' });
  expect(await syncMyTimeZone('Not/AZone', db)).toBe(false);
});

test('no zone is written before my row exists', async () => {
  expect(await syncMyTimeZone('Asia/Manila', db)).toBe(false);
});

test('finishing a visit makes its day the last time together and clears the countdown', async () => {
  await saveDistance(settings, null);
  expect(await finishVisit(db)).toBe(true);
  expect(await liveRow('couple_profile', COUPLE_PROFILE_ID, db)).toMatchObject({ apart: 1, apart_since: '2026-03-20', next_visit: null, next_visit_note: null });
  expect(await finishVisit(db)).toBe(false);
});
