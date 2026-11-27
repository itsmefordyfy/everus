import type { NoteRow } from '@/db/schema';

/**
 * How the letters box sorts notes, from the rows on this phone. Pure.
 *
 * Who sent a note: the local `notes` table has no sender column. Only the sender ever writes a note row (the server
 * refuses anyone else's edit, `everus_push`), so its `updated_by` is the sender, and the couple engine sends it as
 * `from_member` (`toPushRecord`). A row with no `updated_by` was written here before stamping existed: it is mine.
 */

export type NoteBox = 'received' | 'sent' | 'scheduled';

export type InboxNote = NoteRow & {
  box: NoteBox;
  /** A received note this phone hasn't marked read (no `note_reads` row `<noteId>:<me>`). */
  unread: boolean;
  /** When it reaches (or reached) the recipient: `deliver_at`, else when it was written. */
  deliveredAt: string;
};

export type Inbox = {
  received: InboxNote[];
  sent: InboxNote[];
  scheduled: InboxNote[];
  unreadCount: number;
  /** The partner's latest "thinking of you"; pulses aren't letters, so they're kept out of the boxes. */
  latestPulse: InboxNote | null;
};

export function senderOf(note: Pick<NoteRow, 'updated_by'>, me: string): string {
  return note.updated_by ?? me;
}

export function isMine(note: Pick<NoteRow, 'updated_by'>, me: string): boolean {
  return senderOf(note, me) === me;
}

function time(value: string | null): number {
  const ms = value ? Date.parse(value) : NaN;
  return Number.isFinite(ms) ? ms : 0;
}

/** Still on its way: a `deliver_at` after `now`. */
export function isPending(note: Pick<NoteRow, 'deliver_at'>, now: Date): boolean {
  return note.deliver_at !== null && time(note.deliver_at) > now.getTime();
}

export function boxOf(note: NoteRow, me: string, now: Date): NoteBox | null {
  const mine = isMine(note, me);
  const pending = isPending(note, now);
  if (mine) return pending ? 'scheduled' : 'sent';
  // The server never sends a partner's note before it's due; a phone clock running behind could still show one early.
  return pending ? null : 'received';
}

/**
 * Sorts live notes into received, sent and scheduled (newest first; scheduled soonest first), marks the unread ones
 * and picks the partner's latest pulse. `readIds` are the note ids this phone has read.
 */
export function partitionNotes(notes: readonly NoteRow[], readIds: ReadonlySet<string>, me: string, now: Date): Inbox {
  const inbox: Inbox = { received: [], sent: [], scheduled: [], unreadCount: 0, latestPulse: null };
  for (const note of notes) {
    if (note.deleted_at !== null) continue;
    const box = boxOf(note, me, now);
    if (!box) continue;
    const entry: InboxNote = { ...note, box, unread: box === 'received' && !readIds.has(note.id), deliveredAt: note.deliver_at ?? note.created_at };
    if (note.kind === 'pulse') {
      if (box === 'received' && (!inbox.latestPulse || time(entry.deliveredAt) > time(inbox.latestPulse.deliveredAt))) inbox.latestPulse = entry;
      continue;
    }
    inbox[box].push(entry);
    if (entry.unread) inbox.unreadCount += 1;
  }
  const newest = (a: InboxNote, b: InboxNote) => time(b.deliveredAt) - time(a.deliveredAt);
  inbox.received.sort(newest);
  inbox.sent.sort(newest);
  inbox.scheduled.sort((a, b) => time(a.deliveredAt) - time(b.deliveredAt));
  return inbox;
}

/** The composite id of this member's read mark (or reaction) on a note. */
export function perMemberId(noteId: string, member: string): string {
  return `${noteId}:${member}`;
}
