/**
 * Ask Evy's reads and writes on this phone: the local history (`ai_chats` / `ai_messages`, never synced), the rows a
 * request is built from (memories, milestones, this week's check-ins, a journal entry the person picks) and the two
 * things Evy can save (a consent choice, a date idea). Every write goes through `writeRow` / `removeRow`.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { getDb } from '@/db/init';
import { liveRow, liveRows } from '@/db/read';
import type { AiChatRow, AiMessageRow, AnswerRow, JournalEntryRow, MemoryRow, MilestoneRow } from '@/db/schema';
import { runInTransaction } from '@/db/transaction';
import { removeRow, removeRowInTransaction, writeRow, writeRows, writeStamp, type WriteContext } from '@/db/write';
import { notifyDataChanged } from '@/lib/data-changed';
import { newId } from '@/lib/id';
import { myMemberId } from '@/lib/member';

import type { ChatMessage } from '../lib/history';
import { CAPS, clip, CONSENT_GATE, CONSENT_PROMPT_ID, consentRowId, type CompanionMode, type DateIdea } from '../lib/protocol';

// ——— History ———

/** The latest conversations, newest first. */
export function listChats(db: SQLiteDatabase = getDb(), limit = 30): Promise<AiChatRow[]> {
  return liveRows('ai_chats', { orderBy: 'updated_at DESC', limit }, db);
}

export function getChat(id: string, db: SQLiteDatabase = getDb()): Promise<AiChatRow | null> {
  return liveRow('ai_chats', id, db);
}

export async function listMessages(chatId: string, db: SQLiteDatabase = getDb()): Promise<ChatMessage[]> {
  const rows = await db.getAllAsync<AiMessageRow>('SELECT * FROM ai_messages WHERE chat_id = ? ORDER BY created_at, rowid', chatId);
  return rows.map((row) => ({ id: row.id, role: row.role === 'assistant' ? 'assistant' : 'user', body: row.body, createdAt: row.created_at }));
}

/** Starts a conversation (its id made by the caller when the screen opened, so a double tap can't make two). */
export async function startChat(id: string, mode: CompanionMode, title: string, context?: WriteContext): Promise<void> {
  await writeRow('ai_chats', { id, mode, title }, context);
}

/** Adds a message and moves its conversation to the top of the recent list. */
export async function addMessage(chatId: string, role: 'user' | 'assistant', body: string, context?: WriteContext): Promise<string> {
  const id = newId();
  await writeRows(
    [
      { table: 'ai_messages', row: { id, chat_id: chatId, role, body } },
      { table: 'ai_chats', row: { id: chatId } },
    ],
    context,
  );
  return id;
}

/** Removes one message of a conversation (Evy's reply, when it is asked for again). Local only, like all of this history. */
export async function removeMessage(id: string, db: SQLiteDatabase = getDb()): Promise<void> {
  await db.runAsync('DELETE FROM ai_messages WHERE id = ?', id);
  notifyDataChanged();
}

export function removeChat(id: string, context?: WriteContext): Promise<void> {
  return removeRow('ai_chats', id, context);
}

/** Removes every conversation and message on this phone (Clear history). The partner's phone is not affected. */
export async function clearHistory(db: SQLiteDatabase = getDb()): Promise<void> {
  const stamp = writeStamp();
  await runInTransaction(db, async () => {
    const chats = await db.getAllAsync<{ id: string }>('SELECT id FROM ai_chats');
    for (const chat of chats) await removeRowInTransaction(db, 'ai_chats', chat.id, stamp);
    // Messages whose conversation is already gone (nothing should be left, but nothing private may linger).
    await db.runAsync('DELETE FROM ai_messages');
  });
  notifyDataChanged();
}

// ——— What requests are built from ———

export type MemoryFields = Pick<MemoryRow, 'id' | 'title' | 'caption' | 'happened_on' | 'place_name' | 'is_favorite'>;

/** The memories on this phone (what the asker can see), newest first, as many as a search may send. */
export function memoriesForSearch(db: SQLiteDatabase = getDb()): Promise<MemoryFields[]> {
  return db.getAllAsync<MemoryFields>(
    `SELECT id, title, caption, happened_on, place_name, is_favorite FROM memories WHERE deleted_at IS NULL ORDER BY happened_on DESC, created_at DESC LIMIT ${CAPS.memories}`,
  );
}

export async function momentDays(db: SQLiteDatabase = getDb()): Promise<{ memories: string[]; milestones: string[] }> {
  const memories = await db.getAllAsync<{ day: string }>('SELECT DISTINCT happened_on AS day FROM memories WHERE deleted_at IS NULL');
  const milestones = await db.getAllAsync<{ day: string }>('SELECT DISTINCT date AS day FROM milestones WHERE deleted_at IS NULL');
  return { memories: memories.map((row) => row.day), milestones: milestones.map((row) => row.day) };
}

export async function yearMoments(year: number, db: SQLiteDatabase = getDb()): Promise<{ memories: MemoryFields[]; milestones: Pick<MilestoneRow, 'title' | 'date'>[] }> {
  const prefix = `${year}-%`;
  const memories = await db.getAllAsync<MemoryFields>(
    'SELECT id, title, caption, happened_on, place_name, is_favorite FROM memories WHERE deleted_at IS NULL AND happened_on LIKE ? ORDER BY happened_on',
    prefix,
  );
  const milestones = await db.getAllAsync<Pick<MilestoneRow, 'title' | 'date'>>('SELECT title, date FROM milestones WHERE deleted_at IS NULL AND date LIKE ? ORDER BY date', prefix);
  return { memories, milestones };
}

type GateRow = Pick<AnswerRow, 'gate' | 'member_id' | 'value'>;

/** The rows of one gate on this phone: mine, and the partner's once the server revealed it. */
export function gateRows(gate: string, db: SQLiteDatabase = getDb()): Promise<GateRow[]> {
  return db.getAllAsync<GateRow>('SELECT gate, member_id, value FROM answers WHERE deleted_at IS NULL AND gate = ?', gate);
}

export const consentRows = (db: SQLiteDatabase = getDb()) => gateRows(CONSENT_GATE, db);
export const checkinRows = (week: string, db: SQLiteDatabase = getDb()) => gateRows(`checkin:${week}`, db);

/**
 * My "Let Evy read our check-ins" choice, as a synced answer row (id `ai-consent:<me>`, so it is one row however often
 * it changes). The partner sees it, and I see theirs, once both have chosen (the server's reveal rule for answers).
 */
export async function setCheckinConsent(choice: 'yes' | 'no', context?: WriteContext): Promise<void> {
  const me = context?.memberId ?? myMemberId();
  await writeRow('answers', { id: consentRowId(me), gate: CONSENT_GATE, kind: 'checkin', prompt_id: CONSENT_PROMPT_ID, member_id: me, value: choice }, context);
}

/** The latest private journal entries, to pick one to attach (read on this phone, sent only if picked). */
export function journalEntries(db: SQLiteDatabase = getDb()): Promise<Pick<JournalEntryRow, 'id' | 'title' | 'body' | 'created_at'>[]> {
  return db.getAllAsync('SELECT id, title, body, created_at FROM journal_entries WHERE body IS NOT NULL AND trim(body) <> \'\' ORDER BY created_at DESC LIMIT 20');
}

export function journalEntry(id: string, db: SQLiteDatabase = getDb()): Promise<Pick<JournalEntryRow, 'id' | 'title' | 'body'> | null> {
  return db.getFirstAsync('SELECT id, title, body FROM journal_entries WHERE id = ?', id);
}

// ——— Saving an idea ———

/** A saved idea's id: one per idea in one reply, so a second tap updates the same plan instead of adding another. */
export const dateIdeaPlanId = (messageId: string, index: number) => `evy-${messageId}-${index}`;

export function dateIdeaNotes(idea: DateIdea): string {
  const steps = idea.itinerary.map((step, index) => `${index + 1}. ${step}`);
  return clip([idea.summary, ...steps, idea.cost ? `≈ ${idea.cost}` : null].filter(Boolean).join('\n'), 2000);
}

/** Saves one of Evy's date ideas to Plans (kind `date_idea`, status `idea`). */
export async function saveDateIdea(planId: string, idea: DateIdea, place: string | null, context?: WriteContext): Promise<void> {
  await writeRow('plans', { id: planId, kind: 'date_idea', title: clip(idea.title, 120), notes: dateIdeaNotes(idea), status: 'idea', place_name: place }, context);
}

/** Which of these plan ids exist (a saved idea shows "Saved"). */
export async function existingPlans(ids: readonly string[], db: SQLiteDatabase = getDb()): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db.getAllAsync<{ id: string }>(`SELECT id FROM plans WHERE deleted_at IS NULL AND id IN (${ids.map(() => '?').join(', ')})`, ...ids);
  return new Set(rows.map((row) => row.id));
}
