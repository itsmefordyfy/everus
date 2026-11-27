import type { SQLiteDatabase } from 'expo-sqlite';

import { LIVE, liveRow, liveRows } from '@/db/read';
import type { NoteReactionRow, NoteReadRow, NoteRow, PersonRow } from '@/db/schema';
import { removeRow, writeRow } from '@/db/write';
import { newId, nowTimestamp } from '@/lib/id';
import { discardMedia } from '@/lib/media';

import { perMemberId, senderOf } from '../lib/inbox';

/** Local reads and writes for notes. Writes go through `writeRow` (stamped, queued for the partner, screens refresh). */

/** `reactions`: each note's live reactions as emoji, oldest first (both people's), for the letters box cards. */
export type InboxRows = { notes: NoteRow[]; readIds: Set<string>; reactions: Map<string, string[]> };

export async function readInbox(db: SQLiteDatabase, me: string): Promise<InboxRows> {
  const notes = await liveRows('notes', { orderBy: 'created_at DESC' }, db);
  const reads = await db.getAllAsync<{ note_id: string }>(`SELECT note_id FROM note_reads WHERE member_id = ? AND ${LIVE}`, me);
  const reacted = await db.getAllAsync<{ note_id: string; emoji: string }>(`SELECT note_id, emoji FROM note_reactions WHERE ${LIVE} ORDER BY updated_at`);
  const reactions = new Map<string, string[]>();
  for (const { note_id, emoji } of reacted) {
    const list = reactions.get(note_id) ?? [];
    // Both people choosing the same one shows it once.
    if (!list.includes(emoji)) list.push(emoji);
    reactions.set(note_id, list);
  }
  return { notes, readIds: new Set(reads.map((read) => read.note_id)), reactions };
}

/** The partner's live reactions to notes I sent (for the sender's "they reacted" card). */
export function readPartnerReactions(db: SQLiteDatabase, me: string): Promise<NoteReactionRow[]> {
  return db.getAllAsync<NoteReactionRow>(
    `SELECT r.* FROM note_reactions r JOIN notes n ON n.id = r.note_id
     WHERE r.member_id <> ? AND r.deleted_at IS NULL AND n.deleted_at IS NULL AND COALESCE(n.updated_by, ?) = ?`,
    me,
    me,
    me,
  );
}

export type NoteDetail = { note: NoteRow | null; reads: NoteReadRow[]; reactions: NoteReactionRow[] };

export async function readNote(db: SQLiteDatabase, id: string): Promise<NoteDetail> {
  const note = await liveRow('notes', id, db);
  if (!note) return { note: null, reads: [], reactions: [] };
  const [reads, reactions] = await Promise.all([
    liveRows('note_reads', { where: 'note_id = ?', params: [id] }, db),
    liveRows('note_reactions', { where: 'note_id = ?', params: [id] }, db),
  ]);
  return { note, reads, reactions };
}

export function readPeople(db: SQLiteDatabase): Promise<PersonRow[]> {
  return liveRows('people', { orderBy: 'created_at' }, db);
}

export async function sendNote(row: Record<string, unknown>): Promise<void> {
  await writeRow('notes', row);
}

/** Marks a received note read by me (one row per person, so repeating it changes nothing that matters). */
export async function markRead(noteId: string, me: string): Promise<void> {
  await writeRow('note_reads', { id: perMemberId(noteId, me), note_id: noteId, member_id: me, read_at: nowTimestamp() });
}

/** My reaction to a note; null takes it back. */
/**
 * Reacts to a note, or takes the reaction back (`null`). **Only the receiver can react** (owner, 2026-11-25: "sender cannot put
 * reaction to it, only the receiver"): the reader hides the buttons from the sender, and this refuses too, so nothing else can
 * add one. Taking a reaction back is always allowed.
 */
export class SenderCannotReact extends Error {
  constructor() {
    super('Only the person a note was sent to can react to it.');
    this.name = 'SenderCannotReact';
  }
}

export async function setReaction(noteId: string, me: string, emoji: string | null): Promise<void> {
  const id = perMemberId(noteId, me);
  if (emoji === null) {
    await removeRow('note_reactions', id);
    return;
  }
  const note = await liveRow('notes', noteId);
  if (!note || senderOf(note, me) === me) throw new SenderCannotReact();
  await writeRow('note_reactions', { id, note_id: noteId, member_id: me, emoji });
}

export async function sendPulse(toMember: string | null): Promise<void> {
  await writeRow('notes', { id: newId(), kind: 'pulse', body: null, media: null, deliver_at: null, to_member: toMember });
}

/** Removes a note (its reads and reactions go with it) and, once that worked, its file on this phone. */
export async function removeNote(note: Pick<NoteRow, 'id' | 'media'>): Promise<void> {
  await removeRow('notes', note.id);
  discardMedia(note.media);
}
