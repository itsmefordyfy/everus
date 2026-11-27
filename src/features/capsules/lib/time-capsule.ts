import type { MilestoneRow } from '@/db/schema';
import { addMonths, daysBetween, nextAnniversary, nextYearly } from '@/lib/dates';

/**
 * Creating a time capsule: the unlock-day quick picks and the draft's checks. Pure; days are local `YYYY-MM-DD`.
 */

export type UnlockSuggestion =
  | { kind: 'anniversary'; years: number; day: string }
  | { kind: 'milestone'; title: string; day: string }
  | { kind: 'years'; years: number; day: string };

/** Round anniversaries worth a capsule. */
const ROUND = [5, 10, 15, 20, 25, 30, 40, 50];
const MAX_MILESTONES = 2;

/**
 * Days a capsule could open: the next anniversary and the next round one (5th, 10th…) from the couple's start, the next
 * couple of upcoming milestones, and "in a year" / "in five years". Only days after `today`, each day once, in order.
 */
export function unlockSuggestions(startDate: string | null, milestones: readonly Pick<MilestoneRow, 'title' | 'date' | 'repeats_yearly' | 'kind'>[], today: string, now: Date): UnlockSuggestion[] {
  const found: UnlockSuggestion[] = [];
  if (startDate) {
    const next = nextAnniversary(startDate, now);
    if (next.years > 0) found.push({ kind: 'anniversary', years: next.years, day: next.date });
    const round = ROUND.find((years) => years > next.years);
    if (round) found.push({ kind: 'anniversary', years: round, day: addMonths(startDate, round * 12) });
  }
  const upcoming = milestones
    .filter((milestone) => milestone.kind !== 'anniversary')
    .map((milestone) => ({ title: milestone.title, day: milestone.repeats_yearly ? nextYearly(milestone.date, now).date : milestone.date }))
    .filter((milestone) => daysBetween(today, milestone.day) > 0)
    .sort((a, b) => daysBetween(b.day, a.day))
    .slice(0, MAX_MILESTONES);
  for (const milestone of upcoming) found.push({ kind: 'milestone', title: milestone.title, day: milestone.day });
  found.push({ kind: 'years', years: 1, day: addMonths(today, 12) });
  found.push({ kind: 'years', years: 5, day: addMonths(today, 60) });

  const seen = new Set<string>();
  return found
    .filter((suggestion) => daysBetween(today, suggestion.day) > 0)
    .filter((suggestion) => (seen.has(suggestion.day) ? false : (seen.add(suggestion.day), true)))
    .sort((a, b) => daysBetween(b.day, a.day));
}

export const CAPSULE_TITLE_MAX = 80;

export type CapsuleDraftErrors = { title?: 'empty' | 'too_long'; unlockDay?: 'missing' | 'not_future'; items?: 'empty' };

export function validateCapsule(draft: { title: string; unlockDay: string | null; itemCount: number }, today: string): CapsuleDraftErrors {
  const errors: CapsuleDraftErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'empty';
  else if (title.length > CAPSULE_TITLE_MAX) errors.title = 'too_long';
  if (!draft.unlockDay) errors.unlockDay = 'missing';
  else if (daysBetween(today, draft.unlockDay) <= 0) errors.unlockDay = 'not_future';
  if (draft.itemCount === 0) errors.items = 'empty';
  return errors;
}

/** The unlock moment stored for a day: the start of that day on this phone, as an ISO timestamp. */
export function unlockAtOf(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toISOString();
}
