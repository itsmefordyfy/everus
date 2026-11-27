import { describe, expect, test } from '@jest/globals';

import { promptForGate, revealView, revealViews, type GateAnswer } from './reveal';

const ME = 'me-id';
const LEO = 'leo-id';

const answer = (gate: string, member: string, extra: Partial<GateAnswer> = {}): GateAnswer => ({
  gate,
  member_id: member,
  prompt_id: 'mem-01',
  value: `${member} says hi`,
  updated_at: '2026-11-22T10:00:00.000Z',
  deleted_at: null,
  ...extra,
});

describe('revealView', () => {
  test('unanswered: nothing of mine, and nothing of the partner even when their row is on the phone', () => {
    const view = revealView([answer('daily:2026-11-22', LEO)], ME, 'daily:2026-11-22');
    expect(view).toEqual({ state: 'unanswered', mine: null, partner: null });
  });

  test('waiting: my answer, no partner row yet', () => {
    const view = revealView([answer('daily:2026-11-22', ME)], ME, 'daily:2026-11-22');
    expect(view.state).toBe('waiting');
    expect(view.mine?.member_id).toBe(ME);
    expect(view.partner).toBeNull();
  });

  test('revealed: both rows of the same gate', () => {
    const view = revealView([answer('daily:2026-11-22', ME), answer('daily:2026-11-22', LEO)], ME, 'daily:2026-11-22');
    expect(view.state).toBe('revealed');
    expect(view.partner?.member_id).toBe(LEO);
  });

  test('pairs answers only within one gate (a partner a day ahead in another time zone)', () => {
    const rows = [answer('daily:2026-11-22', ME), answer('daily:2026-11-23', LEO)];
    expect(revealView(rows, ME, 'daily:2026-11-22').state).toBe('waiting');
    expect(revealView(rows, ME, 'daily:2026-11-23').state).toBe('unanswered');
  });

  test('deleted rows do not count', () => {
    const rows = [answer('daily:2026-11-22', ME), answer('daily:2026-11-22', LEO, { deleted_at: '2026-11-22T11:00:00.000Z' })];
    expect(revealView(rows, ME, 'daily:2026-11-22').state).toBe('waiting');
    expect(revealView([answer('daily:2026-11-22', ME, { deleted_at: '2026-11-22T11:00:00.000Z' })], ME, 'daily:2026-11-22').state).toBe('unanswered');
  });

  test('the newest other answer is the partner’s', () => {
    const rows = [answer('g', ME), answer('g', 'old-phone', { updated_at: '2026-01-01T00:00:00.000Z' }), answer('g', LEO, { updated_at: '2026-11-22T09:00:00.000Z' })];
    expect(revealView(rows, ME, 'g').partner?.member_id).toBe(LEO);
  });
});

describe('promptForGate', () => {
  test('keeps the prompt saved with an answer over the rotation’s', () => {
    expect(promptForGate(revealView([answer('g', ME, { prompt_id: 'old' })], ME, 'g'), 'new')).toBe('old');
    expect(promptForGate(revealView([], ME, 'g'), 'new')).toBe('new');
  });
});

describe('revealViews', () => {
  test('one view per gate', () => {
    const views = revealViews([answer('a', ME), answer('a', LEO), answer('b', ME)], ME);
    expect(views.get('a')?.state).toBe('revealed');
    expect(views.get('b')?.state).toBe('waiting');
  });
});
