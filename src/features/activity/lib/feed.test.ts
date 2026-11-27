import { describe, expect, test } from '@jest/globals';

import { buildFeed, FEED_MAX, timeAgo, unreadCount, type FeedSource } from './feed';

const NOW = new Date('2026-11-23T12:00:00');
const iso = (hoursAgo: number) => new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString();

const empty: FeedSource = {
  me: 'me',
  partnerName: 'Leo',
  now: NOW,
  today: '2026-11-23',
  received: [],
  reactions: [],
  memories: [],
  plans: [],
  capsules: [],
  openedCapsuleIds: new Set(),
  partnerAnsweredToday: false,
};

describe('the notifications feed', () => {
  test('nothing in, nothing out', () => {
    expect(buildFeed(empty)).toEqual([]);
  });

  test('notes, good morning and good night, and pulses, newest first', () => {
    const items = buildFeed({
      ...empty,
      received: [
        { id: 'n1', kind: 'note', deliver_at: null, created_at: iso(5) },
        { id: 'n2', kind: 'good_night', deliver_at: null, created_at: iso(3) },
        { id: 'n3', kind: 'good_morning', deliver_at: null, created_at: iso(30) },
        { id: 'p1', kind: 'pulse', deliver_at: null, created_at: iso(1) },
      ],
    });
    expect(items.map((item) => item.text)).toEqual(['Leo is thinking of you', 'Leo sent you a good-night note', 'Leo sent you a love note', 'Leo sent you a good-morning note']);
    expect(items[1].id).toBe('n2');
    expect(items[0].id).toBeNull();
  });

  test('a note scheduled for later is not news yet; when its time has come it is, dated then', () => {
    const later = { id: 'n1', kind: 'note', deliver_at: new Date(NOW.getTime() + 3_600_000).toISOString(), created_at: iso(48) };
    expect(buildFeed({ ...empty, received: [later] })).toEqual([]);
    const arrived = { id: 'n2', kind: 'note', deliver_at: iso(2), created_at: iso(48) };
    expect(buildFeed({ ...empty, received: [arrived] })[0].at).toBe(Date.parse(iso(2)));
  });

  test('the partner’s reactions to my notes, never my own', () => {
    const items = buildFeed({
      ...empty,
      reactions: [
        { id: 'r1', note_id: 'n1', member_id: 'leo', emoji: '❤️', updated_at: iso(2) },
        { id: 'r2', note_id: 'n1', member_id: 'me', emoji: '🥹', updated_at: iso(1) },
      ],
    });
    expect(items.map((item) => item.text)).toEqual(['Leo reacted ❤️ to your note']);
    expect(items[0].id).toBe('n1');
  });

  test('new memories and plans from the partner open their rows', () => {
    const items = buildFeed({ ...empty, memories: [{ id: 'm1', title: 'Boracay', created_at: iso(4) }], plans: [{ id: 'p1', title: 'Picnic', created_at: iso(6) }] });
    expect(items.map((item) => [item.kind, item.id, item.text])).toEqual([
      ['memory', 'm1', 'Leo added a memory: Boracay'],
      ['plan', 'p1', 'Leo added a plan: Picnic'],
    ]);
  });

  test('a capsule that is ready and not yet opened by me; not one that is sealed, opened or has no day', () => {
    const items = buildFeed({
      ...empty,
      capsules: [
        { id: 'c1', title: 'Year one', unlock_at: iso(10) },
        { id: 'c2', title: 'Still sealed', unlock_at: new Date(NOW.getTime() + 86_400_000).toISOString() },
        { id: 'c3', title: 'Opened', unlock_at: iso(20) },
        { id: 'c4', title: 'No day', unlock_at: null },
      ],
      openedCapsuleIds: new Set(['c3']),
    });
    expect(items.map((item) => item.text)).toEqual(['A time capsule is ready to open: Year one']);
  });

  test('the partner answering today’s question', () => {
    const items = buildFeed({ ...empty, partnerAnsweredToday: true });
    expect(items).toHaveLength(1);
    expect(items[0].text).toBe('Leo answered today’s question');
    expect(items[0].at).toBeLessThanOrEqual(NOW.getTime());
  });

  test('only the last 30 days, and at most 40 items', () => {
    expect(buildFeed({ ...empty, memories: [{ id: 'old', title: 'Old', created_at: iso(24 * 31) }] })).toEqual([]);
    const many = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, title: `M${i}`, created_at: iso(i + 1) }));
    const items = buildFeed({ ...empty, memories: many });
    expect(items).toHaveLength(FEED_MAX);
    expect(items[0].id).toBe('m0');
  });

  test('unread is what is newer than the last look', () => {
    const items = buildFeed({ ...empty, memories: [{ id: 'm1', title: 'A', created_at: iso(1) }, { id: 'm2', title: 'B', created_at: iso(5) }] });
    expect(unreadCount(items, 0)).toBe(2);
    expect(unreadCount(items, Date.parse(iso(3)))).toBe(1);
    expect(unreadCount(items, NOW.getTime())).toBe(0);
  });
});

describe('time ago', () => {
  const day = (date: Date) => `day:${date.getDate()}`;
  const ago = (ms: number) => timeAgo(NOW.getTime() - ms, NOW, day);
  test('words for each distance', () => {
    expect(ago(20_000)).toBe('Just now');
    expect(ago(5 * 60_000)).toBe('5 min ago');
    expect(ago(3 * 3_600_000)).toBe('3 h ago');
    expect(timeAgo(new Date('2026-11-22T20:00:00').getTime(), NOW, day)).toBe('16 h ago');
    expect(timeAgo(new Date('2026-11-22T09:00:00').getTime(), NOW, day)).toBe('Yesterday');
    expect(timeAgo(new Date('2026-11-18T09:00:00').getTime(), NOW, day)).toBe('day:18');
  });
});
