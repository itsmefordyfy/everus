import { describe, expect, test } from '@jest/globals';

import { THIS_OR_THAT } from '../content/this-or-that';
import { matchSummary, parseChoice, roundPairs } from './this-or-that';

const ME = 'me';
const LEO = 'leo';
const row = (pairId: string, member: string, value: string) => ({ gate: `tot:${pairId}`, member_id: member, prompt_id: pairId, value, updated_at: '2026-11-22T10:00:00Z', deleted_at: null });

describe('content', () => {
  test('60 pairs with unique ids', () => {
    expect(THIS_OR_THAT).toHaveLength(60);
    expect(new Set(THIS_OR_THAT.map((pair) => pair.id)).size).toBe(60);
  });
});

describe('roundPairs', () => {
  test('ten pairs I have not answered, the same for the same seed', () => {
    const answered = new Set(['tot-01', 'tot-02']);
    const round = roundPairs(THIS_OR_THAT, answered, 42);
    expect(round).toHaveLength(10);
    expect(round.some((pair) => answered.has(pair.id))).toBe(false);
    expect(roundPairs(THIS_OR_THAT, answered, 42)).toEqual(round);
    expect(new Set(round.map((pair) => pair.id)).size).toBe(10);
  });

  test('fewer when few are left, none when all are answered', () => {
    const answered = new Set(THIS_OR_THAT.slice(3).map((pair) => pair.id));
    expect(roundPairs(THIS_OR_THAT, answered, 1)).toHaveLength(3);
    expect(roundPairs(THIS_OR_THAT, new Set(THIS_OR_THAT.map((pair) => pair.id)), 1)).toEqual([]);
  });
});

describe('matchSummary', () => {
  test('counts matches among pairs both answered; waiting pairs have no match yet', () => {
    const rows = [row('tot-01', ME, 'a'), row('tot-01', LEO, 'a'), row('tot-02', ME, 'b'), row('tot-02', LEO, 'a'), row('tot-03', ME, 'a')];
    const summary = matchSummary(THIS_OR_THAT, rows, ME);
    expect(summary.both).toBe(2);
    expect(summary.matches).toBe(1);
    expect(summary.items.map((item) => [item.pair.id, item.mine, item.partner, item.match])).toEqual([
      ['tot-01', 'a', 'a', true],
      ['tot-02', 'b', 'a', false],
      ['tot-03', 'a', null, null],
    ]);
  });

  test('never shows a partner choice for a pair I have not answered', () => {
    const summary = matchSummary(THIS_OR_THAT, [row('tot-04', LEO, 'a')], ME);
    expect(summary.items).toEqual([]);
  });

  test('limits to one round, in the round’s order', () => {
    const rows = [row('tot-05', ME, 'a'), row('tot-06', ME, 'b'), row('tot-07', ME, 'a')];
    expect(matchSummary(THIS_OR_THAT, rows, ME, ['tot-07', 'tot-05']).items.map((item) => item.pair.id)).toEqual(['tot-07', 'tot-05']);
  });

  test('ignores values that are not a choice', () => {
    expect(parseChoice('c')).toBeNull();
    expect(matchSummary(THIS_OR_THAT, [row('tot-01', ME, 'x')], ME).items).toEqual([]);
  });
});
