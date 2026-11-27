import type { SQLiteDatabase } from 'expo-sqlite';

import { liveRow, liveRows } from '@/db/read';
import type { JournalEntryRow, MoodRow } from '@/db/schema';
import { removeRow, writeRow, writeRows } from '@/db/write';

import { moodRow } from '../lib/moods';
import { noteFromEntry, type SharedNote } from '../lib/share';

/**
 * The private space's reads and writes. `journal_entries` and `moods` are local-only tables (not in SYNCED_TABLES):
 * `writeRow` never queues them for sync and `removeRow` deletes them for real. The one thing that leaves the phone is
 * a love note the owner explicitly shares, written to the synced `notes` table.
 */

export function listEntries(db: SQLiteDatabase): Promise<JournalEntryRow[]> {
  return liveRows('journal_entries', { orderBy: 'created_at DESC, id DESC' }, db);
}

export function getEntry(db: SQLiteDatabase, id: string): Promise<JournalEntryRow | null> {
  return liveRow('journal_entries', id, db);
}

export type EntryWrite = Pick<JournalEntryRow, 'id' | 'kind' | 'title' | 'body' | 'mood' | 'prompt_id'>;

/** Insert or update by the form's id. `now` is for tests. */
export function saveEntry(db: SQLiteDatabase, entry: EntryWrite, now?: string): Promise<void> {
  return writeRow('journal_entries', entry, { db, now });
}

export function removeEntry(db: SQLiteDatabase, id: string): Promise<void> {
  return removeRow('journal_entries', id, { db });
}

export function listMoods(db: SQLiteDatabase, from: string, to: string): Promise<MoodRow[]> {
  return liveRows('moods', { where: 'date >= ? AND date <= ?', params: [from, to], orderBy: 'date' }, db);
}

export function getMood(db: SQLiteDatabase, date: string): Promise<MoodRow | null> {
  return liveRow('moods', date, db);
}

/** Today's (or any day's) check: one row per day, so a second check replaces the first. */
export function setMood(db: SQLiteDatabase, mood: { date: string; mood: number; note?: string | null }): Promise<void> {
  return writeRow('moods', moodRow(mood.date, mood.mood, mood.note), { db });
}

export function clearMood(db: SQLiteDatabase, date: string): Promise<void> {
  return removeRow('moods', date, { db });
}

/** Copies an entry's words into a love note to the partner; the entry stays as it is. */
export async function shareEntryAsNote(db: SQLiteDatabase, entry: Pick<JournalEntryRow, 'kind' | 'title' | 'body' | 'prompt_id'>, options: { noteId: string; partnerId: string | null }): Promise<SharedNote> {
  const note = noteFromEntry(entry, options);
  await writeRows([{ table: 'notes', row: note }], { db });
  return note;
}
