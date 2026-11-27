import type { NoteReactionRow } from '@/db/schema';

import type { Inbox } from './inbox';

/**
 * Which partner arrivals to announce in the app (owner, 2026-11-23: "the other user cannot see the modal or push
 * notification, but the notes are there"; "when someone reacts, notify the sender"; 2026-11-24: "it should support multiple
 * viewing when they receive multiple love letters, but the modal is not showing"). A note, a pulse or a reaction reaches this
 * phone by sync whether or not a push got through, so the app itself says so. Pure.
 *
 * **An unopened envelope always shows** (owner, 2026-11-25: "this should not be closable and it should show up always if there's
 * an unopen envelope"): every unread received note is queued whatever its age, whether it was announced before or not, and it
 * leaves the queue only once it is opened (which marks it read). The one exception is `handledNow`, the letters closed during
 * this session, so a letter whose "read" mark failed to save can't loop on screen; it comes back at the next launch. They are
 * queued **oldest first** (letters are read in the order they were sent).
 *
 * A pulse or a reaction is different: only those of the last week that haven't been announced are queued, at most `MAX_QUEUED`
 * (the newest ones, so a restored old box never floods the screen). Each is announced once (`announced`, kept on the phone). A
 * reaction's key includes its emoji and time, so changing it from a heart to a laugh is news again.
 */
/** What a developer sample letter says (Settings → Developer): there is no note row behind it. */
export type SampleLetter = { body: string; theme: string | null; noteKind: 'note' | 'good_morning' | 'good_night'; /** A styled envelope (`lib/envelope-style.ts`), so the sample shows the sender's seal and paper. */ envelope?: string };

export type Arrival =
  | { key: string; kind: 'note' | 'pulse'; noteId: string; at: number; sample?: SampleLetter }
  | { key: string; kind: 'reaction'; noteId: string; emoji: string; at: number };

export const reactionKey = (reaction: Pick<NoteReactionRow, 'id' | 'emoji' | 'updated_at'>) => `reaction:${reaction.id}:${reaction.emoji}:${reaction.updated_at}`;

/** How far back an unannounced arrival still counts. */
export const ARRIVAL_WINDOW_MS = 7 * 86_400_000;
/** The most that are queued at once. */
export const MAX_QUEUED = 5;

/** `partnerReactions`: the partner's live reactions to notes I sent. `now` is a millisecond time. */
export function pendingArrivals(
  inbox: Inbox,
  partnerReactions: readonly NoteReactionRow[],
  announced: ReadonlySet<string>,
  now: number,
  handledNow: ReadonlySet<string> = new Set(),
): Arrival[] {
  // Unopened envelopes: always, oldest first (see above).
  const envelopes: Arrival[] = [];
  for (const note of inbox.received) {
    const at = Date.parse(note.deliveredAt);
    if (note.unread && Number.isFinite(at) && !handledNow.has(note.id)) envelopes.push({ key: note.id, kind: 'note', noteId: note.id, at });
  }
  const candidates: Arrival[] = [];
  if (inbox.latestPulse) candidates.push({ key: inbox.latestPulse.id, kind: 'pulse', noteId: inbox.latestPulse.id, at: Date.parse(inbox.latestPulse.deliveredAt) });
  for (const reaction of partnerReactions) {
    candidates.push({ key: reactionKey(reaction), kind: 'reaction', noteId: reaction.note_id, emoji: reaction.emoji, at: Date.parse(reaction.updated_at) });
  }
  const others = candidates
    .filter((candidate) => Number.isFinite(candidate.at) && candidate.at > now - ARRIVAL_WINDOW_MS && !announced.has(candidate.key))
    .sort((a, b) => b.at - a.at)
    .slice(0, MAX_QUEUED);
  return [...envelopes, ...others].sort((a, b) => a.at - b.at);
}

/** The one to announce now (the oldest waiting), or null. */
export function nextArrival(inbox: Inbox, partnerReactions: readonly NoteReactionRow[], announced: ReadonlySet<string>, now: number, handledNow: ReadonlySet<string> = new Set()): Arrival | null {
  return pendingArrivals(inbox, partnerReactions, announced, now, handledNow)[0] ?? null;
}

/** The announced keys kept (newest last), bounded so the list can't grow forever. */
export function rememberAnnounced(previous: readonly string[], key: string, max = 200): string[] {
  const next = previous.filter((existing) => existing !== key);
  next.push(key);
  return next.slice(-max);
}
