import type { SQLiteDatabase } from 'expo-sqlite';

import { liveRow, liveRows } from '@/db/read';
import { COUPLE_PROFILE_ID } from '@/db/schema';
import { dailyGate } from '@/features/home/lib/summary';
import { addDays, localDay } from '@/lib/dates';

import { toWatchSnapshot } from './lib/snapshot';
import type { WatchSnapshot } from './types';

export type SnapshotOptions = {
  now: Date;
  linked: boolean;
  me: string;
  partnerId: string | null;
  partnerAnsweredToday: boolean;
  lastPulseAt: string | null;
  /** Whether the couple has EverUs Plus (the next visit is sent only then). */
  plus: boolean;
  /** Whether sending from the Watch is open (Plus, or the plan not yet known). Defaults to `plus`. */
  canSend?: boolean;
};

/** What the Watch shows right now, read from this phone's own database with the same queries Home uses. */
export async function buildWatchSnapshot(db: SQLiteDatabase, options: SnapshotOptions): Promise<WatchSnapshot> {
  const today = localDay(options.now);
  const [profile, people, milestones, plans, answers, visitPlans] = await Promise.all([
    liveRow('couple_profile', COUPLE_PROFILE_ID, db),
    liveRows('people', { orderBy: 'created_at' }, db),
    liveRows('milestones', { orderBy: 'date' }, db),
    // Times are UTC: east of UTC a local morning is still the previous UTC day, so read from a day back; the summary decides by the local day.
    liveRows('plans', { where: "status = 'planned' AND planned_for IS NOT NULL AND substr(planned_for, 1, 10) >= ?", params: [addDays(today, -1)], orderBy: 'planned_for', limit: 20 }, db),
    liveRows('answers', { where: 'gate = ?', params: [dailyGate(options.now)] }, db),
    // Read only for Plus: a Free phone's snapshot is built without the planner's rows.
    options.plus ? liveRows('visit_plans', { orderBy: 'starts_on', limit: 50 }, db) : Promise.resolve([]),
  ]);
  return toWatchSnapshot({
    now: options.now,
    linked: options.linked,
    me: options.me,
    partnerId: options.partnerId,
    people,
    startDate: profile?.start_date ?? null,
    milestones,
    plans,
    answers,
    partnerAnsweredToday: options.partnerAnsweredToday,
    lastPulseAt: options.lastPulseAt,
    plus: options.plus,
    canSend: options.canSend,
    visits: { apart: profile?.apart === 1, free: profile?.next_visit ?? null, freeNote: profile?.next_visit_note ?? null, plans: visitPlans },
  });
}
