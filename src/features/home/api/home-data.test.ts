import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { removeRow, writeRow } from '@/db/write';

import { loadHomeData } from './home-data';

let db: TestDatabase;

beforeEach(async () => {
  (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
  db = await openTestDatabase();
});

afterEach(() => db.close());

const photo = (id: string, memoryId: string, position: number) => ({ id, memory_id: memoryId, kind: 'photo', uri: `documents://memories/${id}.jpg`, position });

describe('loadHomeData', () => {
  test('an empty phone: nothing, and counts of zero', async () => {
    const data = await loadHomeData(db, '2026-11-22', 'daily:2026-11-22');
    expect(data).toMatchObject({ profile: null, people: [], featuredCandidates: [], recentMemories: [], plannedPlans: [], answers: [], memoryCount: 0, planCount: 0 });
  });

  test('memories come with their first photo, deleted ones and deleted photos left out', async () => {
    await writeRow('memories', { id: 'beach', title: 'Beach', happened_on: '2026-10-01' });
    await writeRow('memory_media', photo('p2', 'beach', 2));
    await writeRow('memory_media', photo('p1', 'beach', 1));
    await writeRow('memories', { id: 'fav', title: 'Fav', happened_on: '2025-01-01', is_favorite: 1 });
    await writeRow('memories', { id: 'gone', title: 'Gone', happened_on: '2026-11-01', is_favorite: 1 });
    await removeRow('memories', 'gone');
    await writeRow('memories', { id: 'text', title: 'Text', happened_on: '2026-11-10' });
    await writeRow('memory_media', photo('px', 'text', 0));
    await removeRow('memory_media', 'px');

    const data = await loadHomeData(db, '2026-11-22', 'daily:2026-11-22');
    expect(data.memoryCount).toBe(3);
    expect(data.featuredCandidates.map((memory) => [memory.id, memory.cover?.mediaId ?? null])).toEqual([
      ['fav', null],
      ['beach', 'p1'],
    ]);
    expect(data.recentMemories.map((memory) => memory.id)).toEqual(['text', 'beach', 'fav']);
    expect(data.recentMemories[0].cover).toBeNull();
  });

  test('today’s answers and planned dates', async () => {
    await writeRow('answers', { id: 'daily:2026-11-22:me', gate: 'daily:2026-11-22', kind: 'daily', prompt_id: 'q', member_id: 'me', value: 'Yes' });
    await writeRow('answers', { id: 'daily:2026-11-21:me', gate: 'daily:2026-11-21', kind: 'daily', prompt_id: 'q', member_id: 'me', value: 'No' });
    await writeRow('plans', { id: 'soon', kind: 'date_idea', title: 'Dinner', status: 'planned', planned_for: '2026-11-25T11:00:00.000Z' });
    await writeRow('plans', { id: 'past', kind: 'date_idea', title: 'Old', status: 'planned', planned_for: '2026-10-01T11:00:00.000Z' });
    await writeRow('plans', { id: 'idea', kind: 'date_idea', title: 'Someday', status: 'idea' });

    const data = await loadHomeData(db, '2026-11-22', 'daily:2026-11-22');
    expect(data.answers.map((answer) => answer.id)).toEqual(['daily:2026-11-22:me']);
    expect(data.plannedPlans.map((plan) => plan.id)).toEqual(['soon']);
    expect(data.planCount).toBe(3);
    expect(data.justAddedPlans).toHaveLength(3);
  });
});
