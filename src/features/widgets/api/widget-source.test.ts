import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { myMemberId } from '@/lib/member';

jest.mock('@/features/couple', () => ({
  // The cover is already on this phone: its stored form resolved to a file.
  ensureLocalMedia: async () => 'file:///documents/cover.jpg',
}));
jest.mock('@/features/connect', () => ({
  questionFor: (day: string) => ({ id: `q-${day}`, category: 'deep', text: `Question for ${day}` }),
}));

// eslint-disable-next-line import/first
import { readWidgetSource } from './widget-source';

const NOW = new Date(2026, 10, 22, 9, 0);
const STAMP = '2026-11-01T00:00:00.000Z';

describe('readWidgetSource', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await openTestDatabase();
  });
  afterEach(() => db.close());

  test('reads the profile, both names and a week of questions; photos go through photoFor', async () => {
    await db.runAsync(`INSERT INTO couple_profile (id, start_date, couple_title, cover_photo, created_at, updated_at) VALUES ('profile', '2021-02-14', NULL, 'documents://cover.jpg', ?, ?)`, STAMP, STAMP);
    await db.runAsync(`INSERT INTO people (id, display_name, created_at, updated_at) VALUES (?, 'Sam', ?, ?)`, myMemberId(), STAMP, STAMP);
    await db.runAsync(`INSERT INTO people (id, display_name, created_at, updated_at) VALUES ('partner-1', 'Alex', ?, ?)`, STAMP, STAMP);
    const photoFor = jest.fn(async (uri: string | null) => (uri ? 'file:///widgets/cover-1.jpg' : null));

    const source = await readWidgetSource(db, NOW, photoFor);

    expect(source).toMatchObject({ startDate: '2021-02-14', myName: 'Sam', partnerName: 'Alex', coupleTitle: null, photo: 'file:///widgets/cover-1.jpg' });
    expect(photoFor).toHaveBeenCalledWith('file:///documents/cover.jpg');
    expect(Object.keys(source.questions)).toHaveLength(7);
    expect(source.questions['2026-11-22']).toBe('Question for 2026-11-22');
  });

  test('an empty phone reads as nothing set, and deleted rows are left out', async () => {
    await db.runAsync(`INSERT INTO people (id, display_name, created_at, updated_at, deleted_at) VALUES ('partner-1', 'Alex', ?, ?, ?)`, STAMP, STAMP, STAMP);
    const source = await readWidgetSource(db, NOW, async () => null);
    expect(source).toMatchObject({ startDate: null, myName: null, partnerName: null, photo: null });
  });

  test('reads the next planned dates, the unread love notes and the partner’s latest heart', async () => {
    const me = myMemberId();
    const plan = (id: string, title: string, status: string, plannedFor: string | null, deletedAt: string | null = null) =>
      db.runAsync(`INSERT INTO plans (id, kind, title, status, planned_for, created_at, updated_at, deleted_at) VALUES (?, 'date_idea', ?, ?, ?, ?, ?, ?)`, id, title, status, plannedFor, STAMP, STAMP, deletedAt);
    await plan('p1', 'Old picnic', 'planned', new Date(2026, 10, 10, 18).toISOString());
    await plan('p2', 'Dinner at Lila’s', 'planned', new Date(2026, 10, 26, 19).toISOString());
    await plan('p3', 'Beach weekend', 'planned', new Date(2026, 11, 5, 9).toISOString());
    await plan('p4', 'Just an idea', 'idea', new Date(2026, 10, 23, 9).toISOString());
    await plan('p5', 'Cancelled', 'planned', new Date(2026, 10, 24, 9).toISOString(), STAMP);
    const note = (id: string, kind: string, by: string, at: string, deliverAt: string | null = null) =>
      db.runAsync(`INSERT INTO notes (id, kind, body, to_member, deliver_at, created_at, updated_at, updated_by) VALUES (?, ?, 'hi', ?, ?, ?, ?, ?)`, id, kind, me, deliverAt, at, at, by);
    await note('n1', 'note', 'partner-1', '2026-11-20T10:00:00.000Z');
    await note('n2', 'good_morning', 'partner-1', '2026-11-21T10:00:00.000Z');
    await note('n3', 'note', 'partner-1', '2026-11-19T10:00:00.000Z');
    await note('n4', 'note', me, '2026-11-18T10:00:00.000Z');
    await note('n5', 'note', 'partner-1', '2026-11-01T10:00:00.000Z', new Date(2026, 11, 25).toISOString());
    await note('h1', 'pulse', 'partner-1', '2026-11-22T08:30:00.000Z');
    await db.runAsync(`INSERT INTO note_reads (id, note_id, member_id, read_at, created_at, updated_at) VALUES (?, 'n3', ?, ?, ?, ?)`, `n3:${me}`, me, STAMP, STAMP, STAMP);

    const source = await readWidgetSource(db, NOW, async () => null);

    // The planned ones still to come, earliest first; an idea, a deleted one and the past are left out.
    expect(source.plans.map((p) => p.title)).toEqual(['Dinner at Lila’s', 'Beach weekend']);
    expect(source.plans[0].day).toBe('2026-11-26');
    // Unread: n1 and n2 (n3 was read, n4 is mine, n5 isn't delivered yet, the pulse is a heart).
    expect(source.unreadNotes).toBe(2);
    expect(source.heart).toEqual({ id: 'h1', at: Date.parse('2026-11-22T08:30:00.000Z') });
  });

  test('reads the visits behind the Next visit widget only while We\'re apart is on', async () => {
    const visit = (id: string, startsOn: string, endsOn: string | null, from: string | null, to: string | null, deletedAt: string | null = null) =>
      db.runAsync(`INSERT INTO visit_plans (id, starts_on, ends_on, from_place, to_place, booked, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`, id, startsOn, endsOn, from, to, STAMP, STAMP, deletedAt);
    await visit('v1', '2026-12-05', '2026-12-12', 'Manila', 'Naga');
    await visit('v2', '2026-12-01', null, null, null, STAMP);
    await db.runAsync(`INSERT INTO couple_profile (id, apart, next_visit, next_visit_note, created_at, updated_at) VALUES ('profile', 0, '2026-12-20', 'Christmas', ?, ?)`, STAMP, STAMP);
    expect((await readWidgetSource(db, NOW, async () => null)).visits).toEqual({ free: null, freeNote: null, plans: [] });

    await db.runAsync("UPDATE couple_profile SET apart = 1 WHERE id = 'profile'");
    expect((await readWidgetSource(db, NOW, async () => null)).visits).toEqual({
      free: '2026-12-20',
      freeNote: 'Christmas',
      plans: [{ id: 'v1', starts_on: '2026-12-05', ends_on: '2026-12-12', booked: 1, route: 'Manila to Naga' }],
    });
  });
});
