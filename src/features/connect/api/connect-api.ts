import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { liveRow, liveRows } from '@/db/read';
import type { AnswerKind, AnswerReactionRow, AnswerRow, ChallengeDayRow, ChallengeRunRow, PersonRow } from '@/db/schema';
import { removeRow, writeRow, writeRows, type WriteContext } from '@/db/write';
import { newId, nowTimestamp } from '@/lib/id';
import { myMemberId } from '@/lib/member';

import { challengeById } from '../content/challenges';
import type { LoveLanguage } from '../content/love-languages';
import { activeRunFor, challengeDayId, challengeProgress } from '../lib/challenge';
import { answerId, KIND_GATE_PREFIX, reactionId } from '../lib/gates';

/**
 * Reads and writes for the Connect activities. Every write goes through `writeRow` (stamped, synced, screens refresh).
 * `context` is for tests; screens never pass it.
 */

const me = (context?: WriteContext) => context?.memberId ?? myMemberId();
const dbOf = (context?: WriteContext) => context?.db ?? getDb();

// ——— Answers ———

export function gateAnswers(gate: string, db: SQLiteDatabase = getDb()): Promise<AnswerRow[]> {
  return liveRows('answers', { where: 'gate = ?', params: [gate] }, db);
}

/**
 * Every answer of a kind, newest gate first (history lists, streaks, this-or-that results). Only that activity's own
 * gates: Ask Evy's consent rows are stored as `checkin` answers (gate `ai-consent`) and never show in the check-in history.
 */
export function answersOfKind(kind: AnswerKind, db: SQLiteDatabase = getDb()): Promise<AnswerRow[]> {
  // The prefixes hold no LIKE wildcards (`daily:`, `tot:`, `quiz:`, `checkin:`).
  return liveRows('answers', { where: 'kind = ? AND gate LIKE ?', params: [kind, `${KIND_GATE_PREFIX[kind]}%`], orderBy: 'gate DESC, created_at' }, db);
}

export function gatesAnswers(gates: readonly string[], db: SQLiteDatabase = getDb()): Promise<AnswerRow[]> {
  if (gates.length === 0) return Promise.resolve([]);
  return liveRows('answers', { where: `gate IN (${gates.map(() => '?').join(', ')})`, params: [...gates] }, db);
}

export type AnswerInput = { gate: string; kind: AnswerKind; promptId: string; value: string };

/** My answer to a gate, saved under `<gate>:<me>`: saving again (a retry, an edit) updates the same row. */
export async function saveAnswer(input: AnswerInput, context?: WriteContext): Promise<void> {
  const member = me(context);
  await writeRow('answers', { id: answerId(input.gate, member), gate: input.gate, kind: input.kind, prompt_id: input.promptId, member_id: member, value: input.value }, context);
}

// ——— Reactions ———

export function gateReactions(gate: string, db: SQLiteDatabase = getDb()): Promise<AnswerReactionRow[]> {
  return liveRows('answer_reactions', { where: 'gate = ?', params: [gate] }, db);
}

/** Sets my reaction to a revealed gate; the same emoji again takes it away. */
export async function toggleReaction(gate: string, emoji: string, context?: WriteContext): Promise<void> {
  const member = me(context);
  const id = reactionId(gate, member);
  const current = await liveRow('answer_reactions', id, dbOf(context));
  if (current?.emoji === emoji) await removeRow('answer_reactions', id, context);
  else await writeRow('answer_reactions', { id, gate, member_id: member, emoji }, context);
}

// ——— Challenges ———

export function challengeRuns(db: SQLiteDatabase = getDb()): Promise<ChallengeRunRow[]> {
  return liveRows('challenge_runs', { orderBy: 'started_on DESC, created_at DESC' }, db);
}

export function challengeDays(runIds: readonly string[], db: SQLiteDatabase = getDb()): Promise<ChallengeDayRow[]> {
  if (runIds.length === 0) return Promise.resolve([]);
  return liveRows('challenge_days', { where: `run_id IN (${runIds.map(() => '?').join(', ')})`, params: [...runIds], orderBy: 'day' }, db);
}

/** Starts a run of a challenge, or returns the one already running (one active run per challenge). */
export async function startChallenge(challengeId: string, today: string, context?: WriteContext): Promise<string> {
  if (!challengeById(challengeId)) throw new Error(`Unknown challenge: ${challengeId}`);
  const existing = activeRunFor(await challengeRuns(dbOf(context)), challengeId);
  if (existing) return existing.id;
  const id = newId();
  await writeRow('challenge_runs', { id, challenge_id: challengeId, started_on: today, status: 'active' }, context);
  return id;
}

export async function stopChallenge(runId: string, context?: WriteContext): Promise<void> {
  await writeRow('challenge_runs', { id: runId, status: 'stopped' }, context);
}

export type MarkDayInput = { runId: string; day: number; done: boolean; note?: string | null; today: string; withPartner: boolean };

/**
 * Marks my day of a run done (with an optional note) or not done. When that completes the run (every day by both of
 * us, or by me alone without a partner), the run is closed as `done` in the same write.
 */
export async function markChallengeDay(input: MarkDayInput, context?: WriteContext): Promise<{ completed: boolean }> {
  const db = dbOf(context);
  const member = me(context);
  const run = await liveRow('challenge_runs', input.runId, db);
  const challenge = run ? challengeById(run.challenge_id) : null;
  if (!run || !challenge) throw new Error('This challenge run no longer exists.');
  const day = { id: challengeDayId(run.id, input.day, member), run_id: run.id, day: input.day, member_id: member, done_at: input.done ? nowTimestamp() : null, note: input.note?.trim() ? input.note.trim() : null };
  const others = (await challengeDays([run.id], db)).filter((row) => row.id !== day.id);
  const progress = challengeProgress(run, [...others, day], member, challenge.days.length, input.today, input.withPartner);
  const completed = run.status === 'active' && progress.complete;
  await writeRows([{ table: 'challenge_days', row: day }, ...(completed ? [{ table: 'challenge_runs' as const, row: { id: run.id, status: 'done' } }] : [])], context);
  return { completed };
}

// ——— People ———

export function people(db: SQLiteDatabase = getDb()): Promise<PersonRow[]> {
  return liveRows('people', {}, db);
}

/** Saves my love-language result to my own profile row (creating a bare one if onboarding hasn't yet). */
export async function saveLoveLanguage(language: LoveLanguage, context?: WriteContext): Promise<void> {
  const member = me(context);
  const existing = await liveRow('people', member, dbOf(context));
  await writeRow('people', existing ? { id: member, love_language: language } : { id: member, display_name: '', love_language: language }, context);
}
