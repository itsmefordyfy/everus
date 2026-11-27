import { describe, expect, test } from '@jest/globals';

import type { NoteRow } from '@/db/schema';

import { partitionNotes, perMemberId } from './inbox';

const ME = 'me';
const YOU = 'you';
const NOW = new Date('2026-11-22T12:00:00.000Z');

function note(id: string, extra: Partial<NoteRow> = {}): NoteRow {
  return {
    id,
    kind: 'note',
    body: 'Hi',
    media: null,
    media_remote_path: null,
    deliver_at: null,
    to_member: YOU,
    theme: null,
    bg_media: null,
    bg_media_remote_path: null,
    envelope: null,
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-20T10:00:00.000Z',
    updated_by: ME,
    deleted_at: null,
    ...extra,
  };
}

describe('partitionNotes', () => {
  test('sorts into received, sent and scheduled by sender and delivery time', () => {
    const inbox = partitionNotes(
      [
        note('sent'),
        note('scheduled', { deliver_at: '2026-11-23T08:00:00.000Z' }),
        note('delivered-schedule', { deliver_at: '2026-11-21T08:00:00.000Z' }),
        note('received', { updated_by: YOU, to_member: ME }),
      ],
      new Set(),
      ME,
      NOW,
    );
    expect(inbox.sent.map((n) => n.id)).toEqual(['delivered-schedule', 'sent']);
    expect(inbox.scheduled.map((n) => n.id)).toEqual(['scheduled']);
    expect(inbox.received.map((n) => n.id)).toEqual(['received']);
  });

  test('counts received notes without a read mark as unread; my own never are', () => {
    const inbox = partitionNotes(
      [note('a', { updated_by: YOU }), note('b', { updated_by: YOU }), note('mine')],
      new Set(['a']),
      ME,
      NOW,
    );
    expect(inbox.received.find((n) => n.id === 'a')?.unread).toBe(false);
    expect(inbox.received.find((n) => n.id === 'b')?.unread).toBe(true);
    expect(inbox.sent[0].unread).toBe(false);
    expect(inbox.unreadCount).toBe(1);
  });

  test('keeps pulses out of the boxes and picks the partner’s latest one', () => {
    const inbox = partitionNotes(
      [
        note('p1', { kind: 'pulse', body: null, updated_by: YOU, created_at: '2026-11-22T09:00:00.000Z' }),
        note('p2', { kind: 'pulse', body: null, updated_by: YOU, created_at: '2026-11-22T11:00:00.000Z' }),
        note('mine', { kind: 'pulse', body: null }),
      ],
      new Set(),
      ME,
      NOW,
    );
    expect(inbox.received).toEqual([]);
    expect(inbox.sent).toEqual([]);
    expect(inbox.unreadCount).toBe(0);
    expect(inbox.latestPulse?.id).toBe('p2');
  });

  test('a partner note still ahead (a clock behind the server) is hidden, and deleted rows are skipped', () => {
    const inbox = partitionNotes(
      [note('early', { updated_by: YOU, deliver_at: '2026-11-22T13:00:00.000Z' }), note('gone', { deleted_at: NOW.toISOString() })],
      new Set(),
      ME,
      NOW,
    );
    expect(inbox.received).toEqual([]);
    expect(inbox.sent).toEqual([]);
  });

  test('a row without a writer is mine', () => {
    expect(partitionNotes([note('old', { updated_by: null })], new Set(), ME, NOW).sent).toHaveLength(1);
  });

  test('received notes are newest first by delivery time', () => {
    const inbox = partitionNotes(
      [
        note('older', { updated_by: YOU, created_at: '2026-11-01T00:00:00.000Z' }),
        note('late-delivery', { updated_by: YOU, created_at: '2026-10-01T00:00:00.000Z', deliver_at: '2026-11-22T11:00:00.000Z' }),
      ],
      new Set(),
      ME,
      NOW,
    );
    expect(inbox.received.map((n) => n.id)).toEqual(['late-delivery', 'older']);
  });
});

test('perMemberId is <noteId>:<member>', () => {
  expect(perMemberId('n1', 'me')).toBe('n1:me');
});
