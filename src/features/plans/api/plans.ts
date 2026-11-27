import type { SQLiteDatabase } from 'expo-sqlite';

import { liveRow, liveRows } from '@/db/read';
import { COUPLE_PROFILE_ID, type PersonRow, type PlanRow, type PlanStatus, type PlanVote, type PlanVoteRow } from '@/db/schema';
import { removeRow, writeRow, type WriteContext } from '@/db/write';

import type { DateIdea } from '../content/date-ideas';
import type { CalendarSources } from '../lib/calendar-days';
import { ideaPlanId } from '../lib/ideas';
import { voteId } from '../lib/votes';

/** Plans' reads and writes. Reads take the database (React Query hands it in); writes go through `writeRow` / `removeRow`. */

export function listPlans(db: SQLiteDatabase): Promise<PlanRow[]> {
  return liveRows('plans', { orderBy: 'created_at DESC' }, db);
}

export function getPlan(db: SQLiteDatabase, id: string): Promise<PlanRow | null> {
  return liveRow('plans', id, db);
}

export function listVotes(db: SQLiteDatabase): Promise<PlanVoteRow[]> {
  return liveRows('plan_votes', { orderBy: 'updated_at ASC' }, db);
}

export function listPeople(db: SQLiteDatabase): Promise<PersonRow[]> {
  return liveRows('people', { orderBy: 'created_at ASC' }, db);
}

/** Everything the calendar shows: plans, milestones (read straight from their table), the start date and birthdays. */
export async function readCalendarSources(db: SQLiteDatabase): Promise<CalendarSources> {
  const [plans, milestones, profile, people] = await Promise.all([
    liveRows('plans', { where: 'planned_for IS NOT NULL' }, db),
    liveRows('milestones', {}, db),
    liveRow('couple_profile', COUPLE_PROFILE_ID, db),
    listPeople(db),
  ]);
  return { plans, milestones, startDate: profile?.start_date ?? null, people };
}

/** Inserts or updates a plan (the form's row, with its id made when the form opened). */
export function savePlan(row: Record<string, unknown>, context?: WriteContext): Promise<void> {
  return writeRow('plans', row, context);
}

/** Changes a plan's status (and its date, when given: Plan it). */
export function updatePlan(id: string, changes: { status?: PlanStatus; planned_for?: string | null }, context?: WriteContext): Promise<void> {
  return writeRow('plans', { id, ...changes }, context);
}

/** My vote on a plan (one row per plan and person); null takes it back. */
export async function castVote(planId: string, memberId: string, vote: PlanVote | null, context?: WriteContext): Promise<void> {
  const id = voteId(planId, memberId);
  if (vote === null) await removeRow('plan_votes', id, context);
  else await writeRow('plan_votes', { id, plan_id: planId, member_id: memberId, vote }, context);
}

/** Removes a plan with its votes, for both phones. */
export function deletePlan(id: string, context?: WriteContext): Promise<void> {
  return removeRow('plans', id, context);
}

/**
 * Saves an idea from the deck as a date idea. Its id comes from the idea, so saving it twice, or by both of you,
 * keeps one plan; one already saved is left exactly as it is (it may be planned by now).
 */
export async function saveIdea(idea: DateIdea, db: SQLiteDatabase, context?: WriteContext): Promise<string> {
  const id = ideaPlanId(idea.id);
  const existing = await liveRow('plans', id, db);
  if (!existing) await writeRow('plans', { id, kind: 'date_idea', title: idea.title, notes: idea.description, status: 'idea', planned_for: null, memory_id: null }, { ...context, db: context?.db ?? db });
  return id;
}
