import { describe, expect, test } from '@jest/globals';

import type { NoteReactionRow } from '@/db/schema';

import { ARRIVAL_WINDOW_MS, nextArrival, pendingArrivals, reactionKey, rememberAnnounced } from './arrivals';
import type { Inbox, InboxNote } from './inbox';

const note = (id: string, deliveredAt: string, extra: Partial<InboxNote> = {}) => ({ id, deliveredAt, unread: true, box: 'received', kind: 'note', ...extra }) as InboxNote;
const inbox = (received: InboxNote[], latestPulse: InboxNote | null = null): Inbox => ({ received, sent: [], scheduled: [], unreadCount: received.length, latestPulse });
const NOW = Date.parse('2026-11-24T12:00:00.000Z');

describe('pending arrivals', () => {
  test('several unread letters are queued oldest first, so they are read in the order they were sent', () => {
    const box = inbox([note('b', '2026-11-24T11:00:00.000Z'), note('a', '2026-11-24T09:00:00.000Z'), note('c', '2026-11-24T11:30:00.000Z')]);
    expect(pendingArrivals(box, [], new Set(), NOW).map((arrival) => arrival.noteId)).toEqual(['a', 'b', 'c']);
    expect(nextArrival(box, [], new Set(), NOW)?.noteId).toBe('a');
  });

  test('an unopened envelope always shows: announced before or not, and however old', () => {
    const old = new Date(NOW - ARRIVAL_WINDOW_MS - 3 * 86_400_000).toISOString();
    const box = inbox([note('a', '2026-11-24T09:00:00.000Z'), note('b', '2026-11-24T10:00:00.000Z'), note('old', old)]);
    // "Announced" no longer hides a letter that is still unopened; the oldest comes first.
    expect(pendingArrivals(box, [], new Set(['a', 'b', 'old']), NOW).map((arrival) => arrival.noteId)).toEqual(['old', 'a', 'b']);
  });

  test('a letter leaves the queue when it is opened (read), or when it was closed during this session', () => {
    const box = inbox([note('a', '2026-11-24T09:00:00.000Z'), note('b', '2026-11-24T10:00:00.000Z', { unread: false }), note('c', '2026-11-24T11:00:00.000Z')]);
    expect(pendingArrivals(box, [], new Set(), NOW).map((arrival) => arrival.noteId)).toEqual(['a', 'c']);
    // Handled this session (its "read" mark may have failed to save): it does not loop on screen.
    expect(nextArrival(box, [], new Set(), NOW, new Set(['a']))?.noteId).toBe('c');
    expect(nextArrival(box, [], new Set(), NOW, new Set(['a', 'c']))).toBeNull();
  });

  test('read notes are never shown; a letter sent before this phone first looked still is', () => {
    const box = inbox([note('read', '2026-11-24T11:00:00.000Z', { unread: false }), note('before', '2026-11-22T08:00:00.000Z')]);
    expect(pendingArrivals(box, [], new Set(), NOW).map((arrival) => arrival.noteId)).toEqual(['before']);
  });

  test('every unopened letter is queued, none dropped for being too many', () => {
    const many = Array.from({ length: 8 }, (_, i) => note(`n${i}`, new Date(NOW - (8 - i) * 3_600_000).toISOString()));
    const queued = pendingArrivals(inbox(many), [], new Set(), NOW);
    expect(queued.map((arrival) => arrival.noteId)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7']);
  });

  test('a pulse is still announced once, and anything of its older than a week is left alone', () => {
    const old = new Date(NOW - ARRIVAL_WINDOW_MS - 60_000).toISOString();
    expect(nextArrival(inbox([], note('p', old, { kind: 'pulse' })), [], new Set(), NOW)).toBeNull();
    const fresh = note('p2', '2026-11-24T10:00:00.000Z', { kind: 'pulse' });
    expect(nextArrival(inbox([], fresh), [], new Set(), NOW)?.noteId).toBe('p2');
    expect(nextArrival(inbox([], fresh), [], new Set(['p2']), NOW)).toBeNull();
  });

  test('a pulse counts too, in time order with the letters', () => {
    const pulse = note('p', '2026-11-24T10:00:00.000Z', { kind: 'pulse' });
    const queue = pendingArrivals(inbox([note('a', '2026-11-24T09:00:00.000Z'), note('b', '2026-11-24T11:00:00.000Z')], pulse), [], new Set(), NOW);
    expect(queue.map((arrival) => [arrival.kind, arrival.noteId])).toEqual([['note', 'a'], ['pulse', 'p'], ['note', 'b']]);
  });
});

describe('reactions', () => {
  const reaction = (emoji: string, updatedAt: string) => ({ id: 'n1:leo', note_id: 'n1', member_id: 'leo', emoji, created_at: updatedAt, updated_at: updatedAt, updated_by: 'leo', deleted_at: null }) as NoteReactionRow;
  test('a partner reaction to my note is announced, and a changed one again', () => {
    const heart = reaction('❤️', '2026-11-24T10:00:00.000Z');
    expect(nextArrival(inbox([]), [heart], new Set(), NOW)).toMatchObject({ kind: 'reaction', noteId: 'n1', emoji: '❤️' });
    expect(nextArrival(inbox([]), [heart], new Set([reactionKey(heart)]), NOW)).toBeNull();
    const laugh = reaction('😂', '2026-11-24T11:00:00.000Z');
    expect(nextArrival(inbox([]), [laugh], new Set([reactionKey(heart)]), NOW)).toMatchObject({ emoji: '😂' });
  });
});

describe('rememberAnnounced', () => {
  test('keeps the newest, no duplicates, bounded', () => {
    expect(rememberAnnounced(['a', 'b'], 'a')).toEqual(['b', 'a']);
    expect(rememberAnnounced(['a', 'b', 'c'], 'd', 3)).toEqual(['b', 'c', 'd']);
  });
});
