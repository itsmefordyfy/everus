import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';

import { DATE_IDEAS } from '../content/date-ideas';
import { castVote, deletePlan, getPlan, listVotes, readCalendarSources, saveIdea, savePlan, updatePlan } from './plans';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

const idea = DATE_IDEAS[0];

describe('plans data', () => {
  test('voting again changes the one vote; taking it back removes it', async () => {
    await savePlan({ id: 'p1', kind: 'date_idea', title: 'Dinner', status: 'idea' });
    await castVote('p1', 'me', 'maybe');
    await castVote('p1', 'me', 'love');
    await castVote('p1', 'them', 'love');
    expect((await listVotes(db)).map((v) => [v.id, v.vote])).toEqual([
      ['p1:me', 'love'],
      ['p1:them', 'love'],
    ]);
    await castVote('p1', 'me', null);
    expect((await listVotes(db)).map((v) => v.id)).toEqual(['p1:them']);
  });

  test('removing a plan removes its votes', async () => {
    await savePlan({ id: 'p1', kind: 'wishlist', title: 'Record player', status: 'idea' });
    await castVote('p1', 'me', 'love');
    await deletePlan('p1');
    expect(await getPlan(db, 'p1')).toBeNull();
    expect(await listVotes(db)).toEqual([]);
  });

  test('saving an idea twice keeps one plan and never resets one already planned', async () => {
    const id = await saveIdea(idea, db);
    expect(await saveIdea(idea, db)).toBe(id);
    await updatePlan(id, { status: 'planned', planned_for: '2026-12-05T11:00:00.000Z' });
    await saveIdea(idea, db);
    expect(await getPlan(db, id)).toMatchObject({ title: idea.title, notes: idea.description, kind: 'date_idea', status: 'planned' });
    expect((await db.getAllAsync('SELECT id FROM plans')).length).toBe(1);
  });

  test('an idea removed earlier can be saved again', async () => {
    const id = await saveIdea(idea, db);
    await deletePlan(id);
    await saveIdea(idea, db);
    expect(await getPlan(db, id)).toMatchObject({ status: 'idea' });
  });

  test('the calendar reads dated plans, milestones, the start date and people', async () => {
    await savePlan({ id: 'dated', kind: 'date_idea', title: 'A', status: 'planned', planned_for: '2026-12-05T11:00:00.000Z' });
    await savePlan({ id: 'undated', kind: 'date_idea', title: 'B', status: 'idea' });
    await db.runAsync("INSERT INTO milestones (id, title, date, kind, repeats_yearly, created_at, updated_at) VALUES ('m', 'First kiss', '2021-02-14', 'custom', 1, 'x', 'x')");
    await db.runAsync("INSERT INTO couple_profile (id, start_date, created_at, updated_at) VALUES ('profile', '2021-01-01', 'x', 'x')");
    await db.runAsync("INSERT INTO people (id, display_name, birthday, created_at, updated_at) VALUES ('me', 'Sam', '1994-02-03', 'x', 'x')");
    const sources = await readCalendarSources(db);
    expect(sources.plans.map((p) => p.id)).toEqual(['dated']);
    expect(sources.milestones.map((m) => m.id)).toEqual(['m']);
    expect(sources.startDate).toBe('2021-01-01');
    expect(sources.people.map((p) => p.display_name)).toEqual(['Sam']);
  });
});
