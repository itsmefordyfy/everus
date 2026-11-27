import { describe, expect, test } from '@jest/globals';

import { MIGRATIONS, migrateDatabase } from './migrations';
import { LOCAL_TABLES } from './schema';
import { isSynced, SYNCED_TABLES, MEDIA_REMOTE_COLUMN } from './sync-tables';
import { createTestDatabase } from './testing/node-database';

const columnsOf = async (db: Awaited<ReturnType<typeof createTestDatabase>>, table: string) =>
  (await db.getAllAsync<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`)).map((column) => column.name);

describe('migrations', () => {
  test('apply on a fresh database and set user_version', async () => {
    const db = await createTestDatabase({ migrate: false });
    await migrateDatabase(db);
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: MIGRATIONS.length });
    db.close();
  });

  test('running again changes nothing', async () => {
    const db = await createTestDatabase();
    await migrateDatabase(db);
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: MIGRATIONS.length });
    db.close();
  });

  test('every synced table has the shared columns and its media columns', async () => {
    const db = await createTestDatabase();
    for (const { name, media } of SYNCED_TABLES) {
      const columns = await columnsOf(db, name);
      expect(columns).toEqual(expect.arrayContaining(['id', 'created_at', 'updated_at', 'updated_by', 'deleted_at']));
      for (const column of media ?? []) {
        expect(columns).toContain(column);
        expect(columns).toContain(MEDIA_REMOTE_COLUMN[name][column]);
      }
    }
    db.close();
  });

  test('long distance adds the apart settings to the couple row and a city and time zone to each person (v8)', async () => {
    const db = await createTestDatabase();
    expect(await columnsOf(db, 'couple_profile')).toEqual(expect.arrayContaining(['apart', 'apart_since', 'next_visit', 'next_visit_note']));
    expect(await columnsOf(db, 'people')).toEqual(expect.arrayContaining(['city', 'time_zone']));
    await db.runAsync("INSERT INTO couple_profile (id, created_at, updated_at) VALUES ('profile', 'now', 'now')");
    expect(await db.getFirstAsync('SELECT apart FROM couple_profile')).toEqual({ apart: 0 });
    db.close();
  });

  test('notes carry an optional letter theme (v6)', async () => {
    const db = await createTestDatabase();
    expect(await columnsOf(db, 'notes')).toContain('theme');
    db.close();
  });

  test('notes carry an optional envelope style, empty on existing notes (v11)', async () => {
    const db = await createTestDatabase({ migrate: false });
    // A phone still on v10 with a note already saved, then the new migration runs over it.
    for (let version = 0; version < 10; version += 1) {
      const migration = MIGRATIONS[version];
      if (typeof migration === 'string') await db.execAsync(migration);
      else await migration(db);
    }
    await db.execAsync('PRAGMA user_version = 10');
    expect(await columnsOf(db, 'notes')).not.toContain('envelope');
    await db.runAsync("INSERT INTO notes (id, kind, created_at, updated_at) VALUES ('n1', 'note', 'now', 'now')");
    await migrateDatabase(db);
    expect(await columnsOf(db, 'notes')).toContain('envelope');
    expect(await db.getFirstAsync("SELECT envelope FROM notes WHERE id = 'n1'")).toEqual({ envelope: null });
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: MIGRATIONS.length });
    db.close();
  });

  test('the visit planner adds its synced table and leaves existing data alone (v12)', async () => {
    const db = await createTestDatabase({ migrate: false });
    // A phone still on v11 with a long-distance date saved, then the new migration runs over it.
    for (let version = 0; version < 11; version += 1) {
      const migration = MIGRATIONS[version];
      if (typeof migration === 'string') await db.execAsync(migration);
      else await migration(db);
    }
    await db.execAsync('PRAGMA user_version = 11');
    await db.runAsync("INSERT INTO couple_profile (id, next_visit, created_at, updated_at) VALUES ('profile', '2026-12-20', 'now', 'now')");
    await migrateDatabase(db);
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: MIGRATIONS.length });
    expect(MIGRATIONS.length).toBeGreaterThanOrEqual(12);
    expect(await columnsOf(db, 'visit_plans')).toEqual(
      expect.arrayContaining(['id', 'starts_on', 'ends_on', 'traveler', 'from_place', 'to_place', 'flight_notes', 'cost_cents', 'currency', 'cost_label', 'note', 'booked', 'created_by', 'created_at', 'updated_at', 'updated_by', 'deleted_at']),
    );
    expect(isSynced('visit_plans')).toBe(true);
    await db.runAsync("INSERT INTO visit_plans (id, starts_on, created_at, updated_at) VALUES ('v1', '2026-12-20', 'now', 'now')");
    expect(await db.getFirstAsync("SELECT traveler, booked, ends_on FROM visit_plans WHERE id = 'v1'")).toEqual({ traveler: 'creator', booked: 0, ends_on: null });
    expect(await db.getFirstAsync('SELECT next_visit FROM couple_profile')).toEqual({ next_visit: '2026-12-20' });
    db.close();
  });

  test('local tables and sync bookkeeping exist', async () => {
    const db = await createTestDatabase();
    for (const table of [...LOCAL_TABLES, 'sync_outbox', 'sync_state', 'sync_conflicts']) {
      expect((await columnsOf(db, table)).length).toBeGreaterThan(0);
    }
    expect(await columnsOf(db, 'sync_outbox')).toEqual(['tbl', 'id', 'queued_at']);
    db.close();
  });
});

describe('SYNCED_TABLES', () => {
  test('never lists the private journal, moods or AI history', () => {
    for (const table of LOCAL_TABLES) expect(isSynced(table)).toBe(false);
    expect(isSynced('sync_outbox')).toBe(false);
    expect(isSynced('memories')).toBe(true);
  });

  test('lists parents before their children', () => {
    const order = SYNCED_TABLES.map((table) => table.name);
    for (const { name, parent } of SYNCED_TABLES) {
      if (parent) expect(order.indexOf(parent)).toBeLessThan(order.indexOf(name));
    }
  });
});

describe('v2: created_by', () => {
  test('adds the column to memories and plans and fills it from the last editor', async () => {
    const db = await createTestDatabase({ migrate: false });
    const first = MIGRATIONS[0];
    if (typeof first !== 'string') throw new Error('v1 is SQL');
    await db.execAsync(first);
    await db.execAsync('PRAGMA user_version = 1');
    const stamps = "'2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'";
    await db.execAsync(`INSERT INTO memories (id, title, happened_on, created_at, updated_at, updated_by) VALUES ('m1', 'Beach', '2026-01-01', ${stamps}, 'leo')`);
    await db.execAsync(`INSERT INTO plans (id, kind, title, created_at, updated_at, updated_by) VALUES ('p1', 'date_idea', 'Picnic', ${stamps}, 'mia')`);
    await migrateDatabase(db);
    expect(await db.getFirstAsync('SELECT created_by FROM memories WHERE id = ?', 'm1')).toEqual({ created_by: 'leo' });
    expect(await db.getFirstAsync('SELECT created_by FROM plans WHERE id = ?', 'p1')).toEqual({ created_by: 'mia' });
    // The backfill is local bookkeeping: nothing is queued to overwrite the partner's copy.
    expect(await db.getAllAsync('SELECT * FROM sync_outbox')).toEqual([]);
    db.close();
  });
});
