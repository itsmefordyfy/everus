import { describe, expect, test } from '@jest/globals';

import type { PlanVoteRow } from '@/db/schema';

import { summarizeVotes, voteId, votesByPlan, voteWarmth } from './votes';
import { PLANS_STRINGS } from '../strings';

const row = (plan_id: string, member_id: string, vote: PlanVoteRow['vote']): PlanVoteRow => ({
  id: voteId(plan_id, member_id),
  plan_id,
  member_id,
  vote,
  created_at: '2026-11-22T00:00:00.000Z',
  updated_at: '2026-11-22T00:00:00.000Z',
  updated_by: member_id,
  deleted_at: null,
});

describe('votes', () => {
  test('one vote per plan and person', () => {
    expect(voteId('plan-1', 'me')).toBe('plan-1:me');
  });

  test('splits my vote from the partner’s', () => {
    const votes = votesByPlan([row('a', 'me', 'love'), row('a', 'them', 'maybe'), row('b', 'them', 'no')], 'me');
    expect(votes.get('a')).toEqual({ mine: 'love', partner: 'maybe' });
    expect(votes.get('b')).toEqual({ mine: null, partner: 'no' });
    expect(votes.get('c')).toBeUndefined();
  });

  test('both love → "You both love this"', () => {
    expect(summarizeVotes({ mine: 'love', partner: 'love' })).toBe('bothLove');
    expect(PLANS_STRINGS.voteSummary('bothLove', 'Alex')).toBe('You both love this');
  });

  test('every pair has its own line, whoever voted what', () => {
    expect(summarizeVotes({ mine: 'maybe', partner: 'love' })).toBe('leaningYes');
    expect(summarizeVotes({ mine: 'love', partner: 'maybe' })).toBe('leaningYes');
    expect(summarizeVotes({ mine: 'maybe', partner: 'maybe' })).toBe('bothMaybe');
    expect(summarizeVotes({ mine: 'no', partner: 'love' })).toBe('split');
    expect(summarizeVotes({ mine: 'maybe', partner: 'no' })).toBe('notYet');
    expect(summarizeVotes({ mine: 'no', partner: 'no' })).toBe('bothNo');
  });

  test('one vote waits for the other', () => {
    expect(summarizeVotes({ mine: 'love', partner: null })).toBe('waitingForPartner');
    expect(PLANS_STRINGS.voteSummary('waitingForPartner', 'Alex')).toBe('Waiting for Alex’s vote');
    expect(summarizeVotes({ mine: null, partner: 'love' })).toBe('yourTurn');
    expect(summarizeVotes({ mine: null, partner: null })).toBe('none');
  });

  test('warmth ranks shared love first', () => {
    expect(voteWarmth({ mine: 'love', partner: 'love' })).toBeGreaterThan(voteWarmth({ mine: 'love', partner: 'maybe' }));
    expect(voteWarmth({ mine: 'no', partner: null })).toBeLessThan(0);
  });
});
