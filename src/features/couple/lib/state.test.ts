import { describe, expect, test } from '@jest/globals';

import { coupleStateFrom, NO_COUPLE, parseServerState, parseStoredState, planOf, SOLO } from './state';

const LINKED = {
  couple_id: '7c1a1a50-0000-4000-8000-000000000001',
  member_id: 'me-1',
  members: [
    { member_id: 'me-1', display_name: 'Sam', is_me: true },
    { member_id: 'you-2', display_name: 'Alex', is_me: false },
  ],
  plus_until: '2026-12-31T00:00:00+00:00',
  ai_until: null,
};

describe('everus_state', () => {
  test('reads a linked couple', () => {
    const state = parseServerState(LINKED);
    expect(state).toEqual({ coupleId: LINKED.couple_id, memberId: 'me-1', myName: 'Sam', partner: { memberId: 'you-2', name: 'Alex' }, plusUntil: LINKED.plus_until, aiUntil: null });
    expect(coupleStateFrom(state)).toEqual({ status: 'linked', coupleId: LINKED.couple_id, partner: { memberId: 'you-2', name: 'Alex' }, plusUntil: LINKED.plus_until, aiUntil: null });
  });

  test('no couple, or a malformed answer, is solo', () => {
    expect(parseServerState({ couple_id: null })).toEqual(NO_COUPLE);
    expect(parseServerState('nope')).toEqual(NO_COUPLE);
    expect(coupleStateFrom(NO_COUPLE)).toEqual(SOLO);
  });

  test('a couple without a partner yet is still solo', () => {
    expect(coupleStateFrom(parseServerState({ ...LINKED, members: [LINKED.members[0]] }))).toEqual(SOLO);
  });
});

describe('saved state', () => {
  test('round trips', () => {
    const linked = coupleStateFrom(parseServerState(LINKED));
    expect(parseStoredState(JSON.parse(JSON.stringify(linked)))).toEqual(linked);
    expect(parseStoredState({ status: 'solo' })).toEqual(SOLO);
  });

  test('unreadable is unknown', () => {
    expect(parseStoredState(null)).toBeNull();
    expect(parseStoredState({ status: 'linked' })).toBeNull();
  });
});

describe('planOf', () => {
  test('a plan counts until its end', () => {
    const now = new Date('2026-12-01T00:00:00.000Z');
    expect(planOf({ plusUntil: '2026-12-31T00:00:00Z', aiUntil: '2026-11-30T00:00:00Z' }, now)).toEqual({ plus: true, ai: false });
    expect(planOf({ plusUntil: null, aiUntil: null }, now)).toEqual({ plus: false, ai: false });
  });
});
