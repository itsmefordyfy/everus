import { describe, expect, jest, test } from '@jest/globals';

import { PULSE_COOLDOWN_MS } from '../lib/pulse';
import { sendHeart, type HeartDeps } from './heart';

// The real notify feature pulls in the notifications native module; only a send is used here.
jest.mock('@/features/notify', () => ({ notifyPartner: jest.fn() }));
jest.mock('./notes', () => ({ sendPulse: jest.fn() }));

const NOW = new Date('2026-11-24T10:00:00.000Z');

function deps(over: Partial<HeartDeps> = {}) {
  const store = new Map<string, string>();
  const calls: string[] = [];
  const value: HeartDeps = {
    readLast: () => store.get('last') ?? null,
    writeLast: (at) => void store.set('last', at),
    sendPulse: jest.fn(async () => void calls.push('row')),
    notify: jest.fn(async () => (calls.push('push'), 'sent' as const)),
    now: () => NOW,
    ...over,
  };
  return { value, calls, store };
}

describe('sendHeart', () => {
  test('leaves the heart as a note and pushes the partner once, with the link', async () => {
    const { value, calls, store } = deps();
    const result = await sendHeart('partner', '/lamp', value);
    expect(result).toEqual({ status: 'sent', waitMs: 0 });
    expect(calls).toEqual(['row', 'push']);
    expect(value.sendPulse).toHaveBeenCalledWith('partner');
    expect(value.notify).toHaveBeenCalledWith({ url: '/lamp' });
    expect(store.get('last')).toBe(NOW.toISOString());
  });

  test('a second heart inside the cooldown sends nothing and says how long to wait', async () => {
    const { value, calls } = deps();
    await sendHeart('partner', '/lamp', value);
    calls.length = 0;
    const later = { ...value, now: () => new Date(NOW.getTime() + 4 * 60_000) };
    const result = await sendHeart('partner', '/notes', later);
    expect(result).toEqual({ status: 'waiting', waitMs: PULSE_COOLDOWN_MS - 4 * 60_000 });
    expect(calls).toEqual([]);
  });

  test('allowed again once the cooldown is over', async () => {
    const { value } = deps();
    await sendHeart('partner', '/lamp', value);
    const result = await sendHeart('partner', '/lamp', { ...value, now: () => new Date(NOW.getTime() + PULSE_COOLDOWN_MS) });
    expect(result.status).toBe('sent');
  });

  test('when the note could not be saved nothing is pushed and the cooldown is untouched', async () => {
    const { value, calls, store } = deps({ sendPulse: jest.fn(async () => { throw new Error('db'); }) });
    expect(await sendHeart('partner', '/lamp', value)).toEqual({ status: 'failed', waitMs: 0 });
    expect(calls).toEqual([]);
    expect(store.has('last')).toBe(false);
  });

  test('a push that could not leave the phone still counts: the note syncs to the partner later, and a retry would only be a second heart', async () => {
    const { value, store } = deps({ notify: jest.fn(async () => 'failed' as const) });
    expect(await sendHeart('partner', '/lamp', value)).toEqual({ status: 'sent', waitMs: 0 });
    expect(store.get('last')).toBe(NOW.toISOString());
  });

});
