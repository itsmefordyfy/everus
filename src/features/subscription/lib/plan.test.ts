import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { liveCount, liveRows } from '@/db/read';
import { openTestDatabase, type TestDatabase } from '@/db/testing/node-database';
import { removeRow, writeRow, writeRows } from '@/db/write';

import { canAddMore, FREE_LIMITS, isAllowed, remainingFree, resolvePlan, savedRowAccess, visibleRows } from './plan';

const FREE = { plus: false, ai: false };
const PLUS = { plus: true, ai: false };
const AI = { plus: false, ai: true };

describe('resolvePlan', () => {
  test('my own Plus is mine', () => {
    expect(resolvePlan({ own: PLUS, couple: FREE })).toEqual({ plus: true, ai: false, loading: false, source: 'mine' });
  });

  test("the partner's plan through the couple covers this phone", () => {
    expect(resolvePlan({ own: FREE, couple: PLUS })).toEqual({ plus: true, ai: false, loading: false, source: 'partner' });
  });

  test('AI includes Plus, mine or the couple’s', () => {
    expect(resolvePlan({ own: AI, couple: FREE })).toMatchObject({ plus: true, ai: true, source: 'mine' });
    expect(resolvePlan({ own: FREE, couple: AI })).toMatchObject({ plus: true, ai: true, source: 'partner' });
  });

  test('either one is enough, and the richer wins', () => {
    expect(resolvePlan({ own: PLUS, couple: AI })).toMatchObject({ plus: true, ai: true, source: 'mine' });
  });

  test('loading until the store answered, unless the couple already has a plan', () => {
    expect(resolvePlan({ own: null, couple: FREE })).toEqual({ plus: false, ai: false, loading: true, source: 'none' });
    expect(resolvePlan({ own: null, couple: PLUS })).toMatchObject({ plus: true, loading: false, source: 'partner' });
  });

  test('free is free', () => {
    expect(resolvePlan({ own: FREE, couple: FREE })).toEqual({ plus: false, ai: false, loading: false, source: 'none' });
  });
});

describe('isAllowed', () => {
  const free = resolvePlan({ own: FREE, couple: FREE });
  const plus = resolvePlan({ own: PLUS, couple: FREE });
  const ai = resolvePlan({ own: AI, couple: FREE });
  const loading = resolvePlan({ own: null, couple: FREE });

  test('Plus features need Plus; Ask Evy needs AI', () => {
    expect(isAllowed('albums', free)).toBe(false);
    expect(isAllowed('albums', plus)).toBe(true);
    expect(isAllowed('ai', plus)).toBe(false);
    expect(isAllowed('ai', ai)).toBe(true);
    expect(isAllowed('albums', ai)).toBe(true);
  });

  test('nothing is locked while the plan is loading', () => {
    expect(isAllowed('albums', loading)).toBe(true);
    expect(isAllowed('ai', loading)).toBe(true);
    expect(canAddMore('memories', 500, loading)).toBe(true);
  });
});

describe('Free limits', () => {
  const free = resolvePlan({ own: FREE, couple: FREE });
  const plus = resolvePlan({ own: PLUS, couple: FREE });

  test('the spec’s numbers', () => {
    expect(FREE_LIMITS).toEqual({ memories: 50, milestones: 10, photosPerMemory: 4, activeChallenges: 1, budgets: 1, savingsAccounts: 1 });
  });

  test('room until the limit, none at it', () => {
    expect(canAddMore('memories', 49, free)).toBe(true);
    expect(canAddMore('memories', 50, free)).toBe(false);
    expect(canAddMore('milestones', 10, free)).toBe(false);
    expect(canAddMore('photosPerMemory', 3, free)).toBe(true);
    expect(canAddMore('photosPerMemory', 4, free)).toBe(false);
    expect(canAddMore('activeChallenges', 1, free)).toBe(false);
    // One budget and one savings account are free; the second of either needs Pro.
    expect(canAddMore('budgets', 0, free)).toBe(true);
    expect(canAddMore('budgets', 1, free)).toBe(false);
    expect(canAddMore('savingsAccounts', 0, free)).toBe(true);
    expect(canAddMore('savingsAccounts', 1, free)).toBe(false);
    expect(remainingFree('memories', 47, free)).toBe(3);
  });

  test('Plus has no limit', () => {
    expect(canAddMore('memories', 5000, plus)).toBe(true);
    expect(remainingFree('memories', 5000, plus)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('a couple whose payer lapses', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    (globalThis as { __kv?: Map<string, string> }).__kv?.clear();
    db = await openTestDatabase();
  });

  afterEach(() => db.close());

  test('over-limit rows stay readable', async () => {
    // Sixty memories saved on Plus.
    await writeRows(
      Array.from({ length: 60 }, (_, index) => ({ table: 'memories' as const, row: { id: `m${index}`, title: `Memory ${index}`, happened_on: '2026-06-01' } })),
      { db },
    );
    // The plan ends.
    const lapsed = resolvePlan({ own: FREE, couple: FREE });
    const count = await liveCount('memories', {}, db);

    // A 61st can't be added…
    expect(count).toBe(60);
    expect(canAddMore('memories', count, lapsed)).toBe(false);
    expect(remainingFree('memories', count, lapsed)).toBe(0);

    // …but nothing is hidden or deleted: every row reads, edits and removes as before.
    const rows = await liveRows('memories', { orderBy: 'id' }, db);
    expect(visibleRows(rows)).toHaveLength(60);
    expect(savedRowAccess()).toEqual({ read: true, edit: true, remove: true });
    await writeRow('memories', { id: 'm55', title: 'Still mine' }, { db });
    expect(await db.getFirstAsync('SELECT title FROM memories WHERE id = ?', 'm55')).toEqual({ title: 'Still mine' });
    await removeRow('memories', 'm59', { db });
    expect(await liveCount('memories', {}, db)).toBe(59);

    // Still above the limit after one removal: still no room, still all readable.
    expect(canAddMore('memories', 59, lapsed)).toBe(false);

    // The plan returns: room again, and every row was there all along.
    const back = resolvePlan({ own: PLUS, couple: FREE });
    expect(canAddMore('memories', 59, back)).toBe(true);
  });
});
