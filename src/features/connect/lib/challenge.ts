import { addDays, daysBetween } from '@/lib/dates';

/** The columns progress needs (`ChallengeRunRow` / `ChallengeDayRow` have them). */
export type RunLike = { id: string; challenge_id: string; started_on: string; status: string; created_at: string; deleted_at?: string | null };
export type DayLike = { run_id: string; day: number; member_id: string; done_at: string | null; deleted_at?: string | null };

/** One row per person per day of a run, so marking a day twice (or from two phones) is the same row. */
export const challengeDayId = (runId: string, day: number, memberId: string) => `${runId}:${day}:${memberId}`;

/**
 * The run shown for a challenge: its active one. Two phones that both started one offline end up with two; both see
 * the same one (the earliest start, then the earliest made, then the smaller id), so nobody's days are split.
 */
export function activeRunFor<T extends RunLike>(runs: readonly T[], challengeId: string): T | null {
  const active = runs.filter((run) => run.challenge_id === challengeId && run.status === 'active' && !run.deleted_at);
  active.sort((a, b) => a.started_on.localeCompare(b.started_on) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  return active[0] ?? null;
}

/** The most recent run of a challenge, of any status (a finished one shows its result). */
export function latestRunFor<T extends RunLike>(runs: readonly T[], challengeId: string): T | null {
  const mine = runs.filter((run) => run.challenge_id === challengeId && !run.deleted_at);
  mine.sort((a, b) => b.started_on.localeCompare(a.started_on) || b.created_at.localeCompare(a.created_at));
  return mine[0] ?? null;
}

/** Which day of the run `today` is (1-based), held within 1…length: the last day stays open after the run's length passes. */
export function runDayNumber(startedOn: string, today: string, length: number): number {
  return Math.min(length, Math.max(1, daysBetween(startedOn, today) + 1));
}

/** The calendar day of a run's day `day`. */
export function runDayDate(startedOn: string, day: number): string {
  return addDays(startedOn, day - 1);
}

export type DayMarks = { me: boolean; partner: boolean };

export type ChallengeProgress = {
  length: number;
  /** Today's day number in the run. */
  today: number;
  mine: number;
  partner: number;
  /** Days both of us marked done. */
  together: number;
  /** Per day number (1…length). */
  marks: DayMarks[];
  /** 0–1: with a partner, both people's days over twice the length; alone, mine over the length. */
  fraction: number;
  /** Every day done: by both, or by me alone when there's no partner. */
  complete: boolean;
};

export function challengeProgress(run: RunLike, days: readonly DayLike[], me: string, length: number, today: string, withPartner: boolean): ChallengeProgress {
  const marks: DayMarks[] = Array.from({ length }, () => ({ me: false, partner: false }));
  for (const day of days) {
    if (day.run_id !== run.id || day.deleted_at || !day.done_at || day.day < 1 || day.day > length) continue;
    if (day.member_id === me) marks[day.day - 1].me = true;
    else marks[day.day - 1].partner = true;
  }
  const mine = marks.filter((mark) => mark.me).length;
  const partner = marks.filter((mark) => mark.partner).length;
  const together = marks.filter((mark) => mark.me && mark.partner).length;
  const fraction = length === 0 ? 0 : withPartner ? (mine + partner) / (2 * length) : mine / length;
  return {
    length,
    today: runDayNumber(run.started_on, today, length),
    mine,
    partner,
    together,
    marks,
    fraction,
    complete: withPartner ? together === length : mine === length,
  };
}
