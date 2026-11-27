import { beforeEach, describe, expect, test } from '@jest/globals';

import { kvGet, kvSetJson } from '@/lib/kv';

import { ANSWERED_GATES_KEY, answeredGatesSnapshot, refreshAnsweredGates, resetAnsweredGatesForTests } from '../api/answered-gates';
import { CoupleError } from '../api/protocol';
import { answeredSince, parseAnsweredGates } from './answered-gates';

declare const globalThis: { __kv?: Map<string, string> };

describe('parseAnsweredGates', () => {
  test('reads rows and strings as unique daily gates, newest first', () => {
    expect(parseAnsweredGates([{ gate: 'daily:2026-11-20' }, 'daily:2026-11-22', { gate: 'daily:2026-11-20' }])).toEqual(['daily:2026-11-22', 'daily:2026-11-20']);
  });

  test('drops anything that is not a daily gate (untrusted answer)', () => {
    expect(parseAnsweredGates([{ gate: 'tot:2026-11-22' }, { gate: 'daily:yesterday' }, { value: 'secret' }, null, 7])).toEqual([]);
    expect(parseAnsweredGates('daily:2026-11-22')).toEqual([]);
    expect(parseAnsweredGates(null)).toEqual([]);
  });

  test('asks for the last 14 local days', () => {
    expect(answeredSince(new Date(2026, 10, 22, 23, 30))).toBe('2026-11-08');
  });
});

describe('refreshAnsweredGates', () => {
  const now = () => new Date(2026, 10, 22, 9);
  const linked = { linked: () => true, userId: async () => 'user-1', now };

  beforeEach(() => {
    globalThis.__kv?.clear();
    resetAnsweredGatesForTests();
  });

  test('asks with p_since and keeps the answer in the key-value store for the next launch', async () => {
    const asked: string[] = [];
    const gates = await refreshAnsweredGates({ ...linked, ask: async (since) => (asked.push(since), [{ gate: 'daily:2026-11-22' }]) });
    expect(asked).toEqual(['2026-11-08']);
    expect(gates).toEqual(['daily:2026-11-22']);
    resetAnsweredGatesForTests();
    expect(answeredGatesSnapshot()).toEqual(['daily:2026-11-22']);
  });

  test('a failed ask keeps what was known', async () => {
    kvSetJson(ANSWERED_GATES_KEY, ['daily:2026-11-21']);
    const gates = await refreshAnsweredGates({ ...linked, ask: async () => Promise.reject(new CoupleError('network')) });
    expect(gates).toEqual(['daily:2026-11-21']);
  });

  test('never makes an identity: with none, nothing is asked', async () => {
    let asked = false;
    await refreshAnsweredGates({ ...linked, userId: async () => null, ask: async () => ((asked = true), []) });
    expect(asked).toBe(false);
  });

  test('solo, or refused as a non-member, clears the cache', async () => {
    kvSetJson(ANSWERED_GATES_KEY, ['daily:2026-11-21']);
    expect(await refreshAnsweredGates({ linked: () => false, ask: async () => ['daily:2026-11-22'] })).toEqual([]);
    expect(kvGet(ANSWERED_GATES_KEY)).toBeNull();

    kvSetJson(ANSWERED_GATES_KEY, ['daily:2026-11-21']);
    resetAnsweredGatesForTests();
    expect(await refreshAnsweredGates({ ...linked, ask: async () => Promise.reject(new CoupleError('not_member')) })).toEqual([]);
  });

  test('an empty answer once I answered clears the gate', async () => {
    await refreshAnsweredGates({ ...linked, ask: async () => ['daily:2026-11-22'] });
    expect(await refreshAnsweredGates({ ...linked, ask: async () => [] })).toEqual([]);
  });
});
