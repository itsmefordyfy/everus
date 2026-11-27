import type { SQLiteDatabase } from 'expo-sqlite';

import { liveCount, liveRow, liveRows } from '@/db/read';
import { COUPLE_PROFILE_ID, type AnswerRow, type CoupleProfileRow, type MemoryRow, type MilestoneRow, type PersonRow, type PlanRow } from '@/db/schema';
import { addDays } from '@/lib/dates';

import type { HomeMemory, MemoryCover } from '../lib/summary';

/** How many memories the recent strip shows. */
export const RECENT_MEMORY_COUNT = 10;

export type HomeData = {
  profile: CoupleProfileRow | null;
  people: PersonRow[];
  milestones: MilestoneRow[];
  /** The latest favorite and the latest memory with a photo: what the featured card chooses from. */
  featuredCandidates: HomeMemory[];
  /** Newest by the day they happened, for the strip. */
  recentMemories: HomeMemory[];
  /** Newest by when they were added, for the partner's nudge. */
  justAdded: HomeMemory[];
  /** Planned dates from today on (the summary picks the next three). */
  plannedPlans: PlanRow[];
  /** Newest by when they were added, for the partner's nudge. */
  justAddedPlans: PlanRow[];
  /** Today's daily-question answers on this phone. */
  answers: AnswerRow[];
  memoryCount: number;
  planCount: number;
};

type MemoryColumns = Pick<MemoryRow, 'id' | 'title' | 'caption' | 'happened_on' | 'place_name' | 'is_favorite' | 'created_at' | 'updated_by' | 'created_by'>;

const MEMORY_COLUMNS = 'id, title, caption, happened_on, place_name, is_favorite, created_at, updated_by, created_by';

function memories(db: SQLiteDatabase, where: string, orderBy: string, limit: number, params: (string | number)[] = []): Promise<MemoryColumns[]> {
  return db.getAllAsync<MemoryColumns>(`SELECT ${MEMORY_COLUMNS} FROM memories m WHERE m.deleted_at IS NULL${where ? ` AND ${where}` : ''} ORDER BY ${orderBy} LIMIT ${limit}`, params);
}

/** The first photo of each memory (lowest position), for the ids given. */
async function coversOf(db: SQLiteDatabase, ids: readonly string[]): Promise<Map<string, MemoryCover>> {
  const covers = new Map<string, MemoryCover>();
  if (ids.length === 0) return covers;
  const rows = await db.getAllAsync<{ id: string; memory_id: string; uri: string | null; thumb_uri: string | null }>(
    `SELECT id, memory_id, uri, thumb_uri FROM memory_media WHERE deleted_at IS NULL AND kind = 'photo' AND memory_id IN (${ids.map(() => '?').join(', ')}) ORDER BY position, created_at`,
    [...ids],
  );
  for (const row of rows) {
    if (!covers.has(row.memory_id)) covers.set(row.memory_id, { memoryId: row.memory_id, mediaId: row.id, uri: row.uri, thumbUri: row.thumb_uri });
  }
  return covers;
}

const HAS_PHOTO = `EXISTS (SELECT 1 FROM memory_media mm WHERE mm.memory_id = m.id AND mm.deleted_at IS NULL AND mm.kind = 'photo')`;
const BY_DAY = 'happened_on DESC, created_at DESC';

/** Everything Home shows, read in one go from the local database (`today` is the phone's local `YYYY-MM-DD`). */
export async function loadHomeData(db: SQLiteDatabase, today: string, gate: string): Promise<HomeData> {
  const [profile, people, milestones, favorite, withPhoto, recent, justAdded, plannedPlans, justAddedPlans, answers, memoryCount, planCount] = await Promise.all([
    liveRow('couple_profile', COUPLE_PROFILE_ID, db),
    liveRows('people', { orderBy: 'created_at' }, db),
    liveRows('milestones', { orderBy: 'date' }, db),
    memories(db, 'is_favorite = 1', BY_DAY, 1),
    memories(db, HAS_PHOTO, BY_DAY, 1),
    memories(db, '', BY_DAY, RECENT_MEMORY_COUNT),
    memories(db, '', 'created_at DESC', 5),
    // Times are UTC: east of UTC a local morning is still the previous UTC day, so read from a day back; the summary
    // decides by the local day.
    liveRows('plans', { where: "status = 'planned' AND planned_for IS NOT NULL AND substr(planned_for, 1, 10) >= ?", params: [addDays(today, -1)], orderBy: 'planned_for', limit: 20 }, db),
    liveRows('plans', { orderBy: 'created_at DESC', limit: 5 }, db),
    liveRows('answers', { where: 'gate = ?', params: [gate] }, db),
    liveCount('memories', {}, db),
    liveCount('plans', {}, db),
  ]);
  const all = [...favorite, ...withPhoto, ...recent, ...justAdded];
  const covers = await coversOf(db, [...new Set(all.map((memory) => memory.id))]);
  const withCover = (list: MemoryColumns[]): HomeMemory[] => list.map((memory) => ({ ...memory, cover: covers.get(memory.id) ?? null }));
  return {
    profile,
    people,
    milestones,
    featuredCandidates: withCover([...favorite, ...withPhoto]),
    recentMemories: withCover(recent),
    justAdded: withCover(justAdded),
    plannedPlans,
    justAddedPlans,
    answers,
    memoryCount,
    planCount,
  };
}

