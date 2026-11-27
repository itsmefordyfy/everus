import type { PlanVote, PlanVoteRow } from '@/db/schema';

/** The two votes on a plan: this phone's owner's and the partner's (whoever else voted). */
export type PlanVotes = { mine: PlanVote | null; partner: PlanVote | null };

export const NO_VOTES: PlanVotes = { mine: null, partner: null };

export const VOTES: readonly PlanVote[] = ['love', 'maybe', 'no'];

/** A vote's id: one per plan and person, so voting again changes the vote instead of adding one. */
export function voteId(planId: string, memberId: string): string {
  return `${planId}:${memberId}`;
}

/** Every plan's votes from the vote rows: mine by my member id, the partner's from any other member's row. */
export function votesByPlan(rows: readonly PlanVoteRow[], myId: string): Map<string, PlanVotes> {
  const result = new Map<string, PlanVotes>();
  for (const row of rows) {
    const current = result.get(row.plan_id) ?? { ...NO_VOTES };
    if (row.member_id === myId) current.mine = row.vote;
    // Before linking the partner has no member id yet; any other voter is them. The newest row wins if there are two.
    else current.partner = row.vote;
    result.set(row.plan_id, current);
  }
  return result;
}

export type VoteSummary =
  | 'none'
  | 'bothLove'
  | 'leaningYes'
  | 'bothMaybe'
  | 'split'
  | 'notYet'
  | 'bothNo'
  | 'waitingForPartner'
  | 'yourTurn';

/** One line about where the two of you stand on a plan. */
export function summarizeVotes({ mine, partner }: PlanVotes): VoteSummary {
  if (!mine && !partner) return 'none';
  if (mine && !partner) return 'waitingForPartner';
  if (!mine && partner) return 'yourTurn';
  const pair = [mine, partner].sort().join('+');
  switch (pair) {
    case 'love+love':
      return 'bothLove';
    case 'love+maybe':
      return 'leaningYes';
    case 'maybe+maybe':
      return 'bothMaybe';
    case 'love+no':
      return 'split';
    case 'maybe+no':
      return 'notYet';
    default:
      return 'bothNo';
  }
}

/** Ideas you both love first, then by how warm the votes are: love 2, maybe 1, no -1. */
export function voteWarmth({ mine, partner }: PlanVotes): number {
  const score = (vote: PlanVote | null) => (vote === 'love' ? 2 : vote === 'maybe' ? 1 : vote === 'no' ? -1 : 0);
  return score(mine) + score(partner);
}
