import { describe, expect, test } from '@jest/globals';

import { isSynced } from '@/db/sync-tables';
import { createTestDatabase } from '@/db/testing/node-database';
import { DEMO_PARTNER_ID } from '@/lib/demo';

import { buildDemoRows } from './seed-rows';

const ME = 'me-1';
const TODAY = new Date('2026-11-22T10:00:00');
const rows = buildDemoRows(ME, TODAY, { today: 'q-today', yesterday: 'q-yesterday' });

describe('demo seed', () => {
  test('every column it writes exists (a typo would be skipped silently by pulled-row writes)', async () => {
    const db = await createTestDatabase();
    for (const { table, row } of [...rows.shared, ...rows.local]) {
      const columns = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name);
      for (const key of Object.keys(row)) expect(`${table}.${key}:${columns.includes(key)}`).toBe(`${table}.${key}:true`);
    }
  });

  test('shared rows are synced tables and private rows are not', () => {
    for (const { table } of rows.shared) expect(isSynced(table)).toBe(true);
    for (const { table } of rows.local) expect(isSynced(table)).toBe(false);
  });

  test('ids are unique per table', () => {
    const seen = new Set<string>();
    for (const { table, row } of rows.shared) {
      const key = `${table}/${String(row.id)}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  test('both people write, and today the partner has answered but I have not', () => {
    const authors = new Set(rows.shared.map((r) => r.row.updated_by));
    expect(authors).toEqual(new Set([ME, DEMO_PARTNER_ID]));
    const today = rows.shared.filter((r) => r.table === 'answers' && r.row.gate === 'daily:2026-11-22');
    expect(today.map((r) => r.row.member_id)).toEqual([DEMO_PARTNER_ID]);
  });

  test('every memory has at least one photo kept under documents://demo/', () => {
    const memories = rows.shared.filter((r) => r.table === 'memories').map((r) => r.row.id);
    const media = rows.shared.filter((r) => r.table === 'memory_media');
    for (const id of memories) expect(media.some((m) => m.row.memory_id === id)).toBe(true);
    for (const m of media) expect(String(m.row.uri)).toMatch(/^documents:\/\/demo\/[a-z-]+\.jpg$/);
  });

  test('the story is current: the first date is in the past and a date is planned ahead', () => {
    const profile = rows.shared.find((r) => r.table === 'couple_profile');
    expect(String(profile?.row.start_date) < '2026-11-22').toBe(true);
    const planned = rows.shared.filter((r) => r.table === 'plans' && r.row.status === 'planned');
    expect(planned.some((p) => new Date(String(p.row.planned_for)) > TODAY)).toBe(true);
  });

  test('Long distance is on, with plans ahead, and some memories are pinned on the map', () => {
    const profile = rows.shared.find((r) => r.table === 'couple_profile');
    expect(profile?.row.apart).toBe(1);
    expect(String(profile?.row.apart_since) < '2026-11-22').toBe(true);
    const plans = rows.shared.filter((r) => r.table === 'visit_plans');
    expect(plans.some((p) => String(p.row.starts_on) > '2026-11-22')).toBe(true);
    expect(plans.some((p) => String(p.row.starts_on) < '2026-11-22')).toBe(true);
    const memories = rows.shared.filter((r) => r.table === 'memories');
    const pinned = memories.filter((m) => typeof m.row.lat === 'number' && typeof m.row.lng === 'number');
    expect(pinned.length).toBeGreaterThanOrEqual(3);
    expect(pinned.length).toBeLessThan(memories.length);
  });

  test('hearts exist in both this month and last, sent and received', () => {
    const hearts = rows.shared.filter((r) => r.table === 'notes' && r.row.kind === 'pulse');
    const month = (r: (typeof hearts)[number]) => String(r.row.created_at).slice(0, 7);
    for (const m of ['2026-11', '2026-10']) {
      const inMonth = hearts.filter((h) => month(h) === m);
      expect(inMonth.some((h) => h.row.updated_by === ME)).toBe(true);
      expect(inMonth.some((h) => h.row.updated_by === DEMO_PARTNER_ID)).toBe(true);
    }
  });
});
