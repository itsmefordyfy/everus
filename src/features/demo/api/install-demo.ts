import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { runInTransaction } from '@/db/transaction';
import { applyRemoteRowInTransaction, writeRowInTransaction, writeStamp } from '@/db/write';
import { questionFor } from '@/features/connect';
import { addDays, localDay } from '@/lib/dates';
import { myMemberId } from '@/lib/member';

import { buildDemoRows } from '../lib/seed-rows';
import { DEMO_PHOTOS, type DemoPhoto } from '../photos';

/** Bumped when the sample story changes, so an existing demo database is filled again. */
const SEEDED_KEY = 'demo:seeded:v3'; // v3 (2026-11-25): profile pictures for Mia and Leo

/** Copies the bundled photos into Documents/demo/ (once; a file already there is kept). */
async function copyPhotos(): Promise<void> {
  const folder = new Directory(Paths.document, 'demo');
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  for (const name of Object.keys(DEMO_PHOTOS) as DemoPhoto[]) {
    const target = new File(folder, `${name}.jpg`);
    if (target.exists) continue;
    const asset = Asset.fromModule(DEMO_PHOTOS[name].source);
    await asset.downloadAsync();
    if (asset.localUri) new File(asset.localUri).copy(target);
  }
}

/**
 * Fills the demo database (opened by DataProviders when demo is on) with the sample couple, once. Shared rows go in as
 * pulled rows (they keep who wrote them and never queue anything for sync); the private journal and moods as local
 * rows. Runs inside the database's open step, so no screen reads it half filled.
 */
export async function installDemo(db: SQLiteDatabase): Promise<void> {
  const seeded = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', SEEDED_KEY);
  if (seeded) return;
  await copyPhotos();
  const today = new Date();
  const day = localDay(today);
  const { shared, local } = buildDemoRows(myMemberId(), today, { today: questionFor(day).id, yesterday: questionFor(addDays(day, -1)).id });
  const stamp = writeStamp({ db });
  await runInTransaction(db, async () => {
    for (const { table, row } of shared) await applyRemoteRowInTransaction(db, table, row);
    for (const { table, row } of local) await writeRowInTransaction(db, table, row, stamp);
    await db.runAsync('INSERT OR REPLACE INTO sync_state (key, value) VALUES (?, ?)', SEEDED_KEY, new Date().toISOString());
  });
}
