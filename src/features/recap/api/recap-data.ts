import type { SQLiteDatabase } from 'expo-sqlite';

import { LIVE, liveRow, liveRows } from '@/db/read';
import { COUPLE_PROFILE_ID, type MilestoneKind, type PersonRow } from '@/db/schema';

/**
 * What the recap reads besides the memories (the story feature gives those). Only the columns it counts: a note's
 * `body`, its media and its theme are never selected, so no word of a note can reach the recap, and nothing is read from
 * the journal or mood tables (private to one phone).
 */

export type RecapSource = {
  startDate: string | null;
  people: Pick<PersonRow, 'id' | 'display_name' | 'nickname' | 'updated_at'>[];
  milestones: { id: string; title: string; date: string; kind: MilestoneKind; repeats_yearly: number; shared: number }[];
  /** Notes and hearts: who wrote it (`updated_by`, the sender) and when it was written or is due. */
  notes: { kind: string; updated_by: string | null; created_at: string; deliver_at: string | null }[];
  /** The daily question's answers, both people's. */
  answers: { gate: string; member_id: string }[];
};

export async function readRecapSource(db: SQLiteDatabase): Promise<RecapSource> {
  const [profile, people, milestones, notes, answers] = await Promise.all([
    liveRow('couple_profile', COUPLE_PROFILE_ID, db),
    liveRows('people', { orderBy: 'created_at' }, db),
    db.getAllAsync<RecapSource['milestones'][number]>(`SELECT id, title, date, kind, repeats_yearly, shared FROM milestones WHERE ${LIVE}`),
    db.getAllAsync<RecapSource['notes'][number]>(`SELECT kind, updated_by, created_at, deliver_at FROM notes WHERE ${LIVE}`),
    db.getAllAsync<RecapSource['answers'][number]>(`SELECT gate, member_id FROM answers WHERE kind = 'daily' AND ${LIVE}`),
  ]);
  return { startDate: profile?.start_date ?? null, people, milestones, notes, answers };
}
