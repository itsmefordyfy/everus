import { describe, expect, test } from '@jest/globals';

import { capsuleLock, contributions, countdown, msUntilUnlock, openId, openWhenState, openWhenWriter, parseTally, withCount } from './capsule-state';

const ME = 'me';
const YOU = 'you';
const NOW = new Date('2026-11-22T12:00:00.000Z');
const open = (capsuleId: string, member: string, extra: { deleted_at?: string | null; opened_at?: string } = {}) => ({
  id: openId(capsuleId, member),
  opened_at: extra.opened_at ?? '2026-11-22T10:00:00.000Z',
  deleted_at: extra.deleted_at ?? null,
});

describe('capsuleLock', () => {
  test('locked before unlock_at, ready after, opened once I have an open row', () => {
    const capsule = { id: 'c1', unlock_at: '2026-12-25T00:00:00.000Z' };
    expect(capsuleLock(capsule, [], ME, NOW)).toBe('locked');
    const later = new Date('2026-12-25T00:00:01.000Z');
    expect(capsuleLock(capsule, [], ME, later)).toBe('ready');
    expect(capsuleLock(capsule, [open('c1', YOU)], ME, later)).toBe('ready');
    expect(capsuleLock(capsule, [open('c1', ME)], ME, later)).toBe('opened');
  });

  test('the exact unlock moment is open; a deleted open row doesn’t count', () => {
    const capsule = { id: 'c1', unlock_at: NOW.toISOString() };
    expect(capsuleLock(capsule, [open('c1', ME, { deleted_at: NOW.toISOString() })], ME, NOW)).toBe('ready');
  });

  test('no unlock time means open now', () => {
    expect(capsuleLock({ id: 'c1', unlock_at: null }, [], ME, NOW)).toBe('ready');
  });
});

describe('countdown', () => {
  test('days, hours and minutes, minutes rounded up', () => {
    const ms = msUntilUnlock({ unlock_at: '2026-11-25T15:30:30.000Z' }, NOW);
    expect(countdown(ms)).toEqual({ days: 3, hours: 3, minutes: 31 });
  });

  test('zero once unlocked, and a last few seconds still read 1 minute', () => {
    expect(countdown(msUntilUnlock({ unlock_at: '2026-01-01T00:00:00.000Z' }, NOW))).toEqual({ days: 0, hours: 0, minutes: 0 });
    expect(countdown(5_000)).toEqual({ days: 0, hours: 0, minutes: 1 });
  });
});

describe('Open-When letters', () => {
  const letter = { id: 'w1', for_member: YOU, updated_by: ME };

  test('sealed until its reader opens it; the opened time is theirs', () => {
    expect(openWhenState(letter, [open('w1', ME)])).toEqual({ opened: false, openedAt: null });
    expect(openWhenState(letter, [open('w1', YOU, { opened_at: '2026-11-21T22:00:00.000Z' })])).toEqual({ opened: true, openedAt: '2026-11-21T22:00:00.000Z' });
  });

  test('the writer is the items’ author, else whoever isn’t the reader', () => {
    expect(openWhenWriter({ for_member: ME, updated_by: ME }, [{ updated_by: YOU }], ME)).toBe(YOU);
    expect(openWhenWriter(letter, [], ME)).toBe(ME);
  });
});

describe('tally', () => {
  test('reads and writes one member’s count without touching the other’s', () => {
    const one = withCount(null, ME, 2);
    const two = withCount(one, YOU, 3);
    expect(parseTally(two)).toEqual({ me: 2, you: 3 });
    expect(parseTally(withCount(two, ME, 0))).toEqual({ me: 0, you: 3 });
  });

  test('unreadable or odd values are ignored', () => {
    expect(parseTally('miss_me')).toEqual({});
    expect(parseTally('{"items":{"a":-1,"b":1.5,"c":"2","d":4}}')).toEqual({ d: 4 });
  });

  test('contributions: mine from rows, the partner’s hidden ones from the tally, pending once open', () => {
    const capsule = { condition: withCount(withCount(null, ME, 1), YOU, 3) };
    const locked = contributions(capsule, [{ updated_by: ME, deleted_at: null }], ME);
    expect(locked).toEqual({ mine: 1, partner: 3, partnerPending: 3 });
    const opened = contributions(capsule, [{ updated_by: ME, deleted_at: null }, { updated_by: YOU, deleted_at: null }, { updated_by: YOU, deleted_at: null }], ME);
    expect(opened).toEqual({ mine: 1, partner: 3, partnerPending: 1 });
  });
});
