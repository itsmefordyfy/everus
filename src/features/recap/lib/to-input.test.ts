import { describe, expect, it } from '@jest/globals';

import type { RecapSource } from '../api/recap-data';
import { toRecapInput } from './to-input';

const source: RecapSource = {
  startDate: '2024-02-14',
  people: [],
  milestones: [
    { id: 'a', title: 'Kept', date: '2026-01-01', kind: 'custom', repeats_yearly: 1, shared: 1 },
    { id: 'b', title: 'Mine only', date: '2026-01-02', kind: 'custom', repeats_yearly: 0, shared: 0 },
  ],
  notes: [
    { kind: 'note', updated_by: 'me', created_at: '2026-01-01T10:00:00.000Z', deliver_at: null },
    { kind: 'note', updated_by: 'them', created_at: '2026-01-01T10:00:00.000Z', deliver_at: '2026-01-05T10:00:00.000Z' },
    { kind: 'pulse', updated_by: null, created_at: '2026-01-02T10:00:00.000Z', deliver_at: null },
  ],
  answers: [{ gate: 'daily:2026-01-01', member_id: 'me' }],
};

describe('toRecapInput', () => {
  const input = toRecapInput(source, [], 'me');

  it('reads who sent a note the way the letters box does', () => {
    expect(input.notes.map((note) => note.sentByMe)).toEqual([true, false, true]);
    expect(input.notes[1].at).toBe('2026-01-05T10:00:00.000Z');
  });

  it('marks Only me milestones and carries yearly ones', () => {
    expect(input.milestones.map((item) => [item.repeatsYearly, item.isPrivate])).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it('never has a place for a note’s words', () => {
    expect(Object.keys(input.notes[0]).sort()).toEqual(['at', 'kind', 'sentByMe']);
  });
});
