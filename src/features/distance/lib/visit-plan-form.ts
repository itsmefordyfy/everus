import type { VisitPlanRow } from '@/db/schema';
import { centsToInput, normalizeCurrency, parseMoney } from '@/features/plans/lib/money';
import { flagOf } from '@/lib/sharing';

import { choiceFromTraveler, isCreator, travelerFromChoice, type TravelerChoice } from './visit-plans';

/**
 * The visit planner form's state and checks, pure. A draft holds what was typed (the cost as text); `visitRowFromDraft` turns it
 * into the row `writeRow` saves. The form makes the row's id when it opens, so a double tap or a retry saves the same plan.
 */

export const FLIGHT_NOTES_MAX = 200;
export const PLACE_MAX = 60;
export const COST_LABEL_MAX = 40;
export const NOTE_MAX = 280;
/** The largest cost a form accepts (a billion in the currency), so a slip of the finger can't overflow anything. */
export const MAX_COST_CENTS = 100_000_000_000;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const clean = (text: string) => text.trim().replace(/\s+/g, ' ');
const orNull = (text: string) => (clean(text) === '' ? null : clean(text));

export type VisitPlanDraft = {
  startsOn: string | null;
  endsOn: string | null;
  traveler: TravelerChoice;
  fromPlace: string;
  toPlace: string;
  flightNotes: string;
  cost: string;
  currency: string;
  costLabel: string;
  note: string;
  booked: boolean;
};

export type VisitPlanErrors = Partial<Record<'startsOn' | 'endsOn' | 'flightNotes' | 'cost' | 'currency', true>>;

/** A new plan starts empty on the day the couple is counting down to (if any) and with me travelling; an existing one as saved. */
export function draftFromVisit(plan: VisitPlanRow | null, me: string, currency: string, defaults: { startsOn?: string | null } = {}): VisitPlanDraft {
  if (!plan) {
    return { startsOn: defaults.startsOn ?? null, endsOn: null, traveler: 'me', fromPlace: '', toPlace: '', flightNotes: '', cost: '', currency, costLabel: '', note: '', booked: false };
  }
  const mine = isCreator(plan, me);
  return {
    startsOn: plan.starts_on,
    endsOn: plan.ends_on,
    traveler: choiceFromTraveler(plan.traveler, mine),
    fromPlace: plan.from_place ?? '',
    toPlace: plan.to_place ?? '',
    flightNotes: plan.flight_notes ?? '',
    cost: centsToInput(plan.cost_cents),
    currency: plan.currency ?? currency,
    costLabel: plan.cost_label ?? '',
    note: plan.note ?? '',
    booked: plan.booked === 1,
  };
}

export function validateVisit(draft: VisitPlanDraft): VisitPlanErrors {
  const errors: VisitPlanErrors = {};
  if (!draft.startsOn || !DAY.test(draft.startsOn)) errors.startsOn = true;
  if (draft.endsOn) {
    if (!DAY.test(draft.endsOn) || (draft.startsOn && draft.endsOn < draft.startsOn)) errors.endsOn = true;
  }
  if (draft.flightNotes.length > FLIGHT_NOTES_MAX) errors.flightNotes = true;
  if (clean(draft.cost) !== '') {
    const cents = parseMoney(draft.cost);
    if (cents === null || cents <= 0 || cents > MAX_COST_CENTS) errors.cost = true;
    else if (normalizeCurrency(draft.currency) === null) errors.currency = true;
  }
  return errors;
}

export const hasVisitErrors = (errors: VisitPlanErrors): boolean => Object.keys(errors).length > 0;

export const visitDraftsDiffer = (a: VisitPlanDraft, b: VisitPlanDraft): boolean => JSON.stringify(a) !== JSON.stringify(b);

/**
 * The row to save; call only when `validateVisit` found nothing. `iAmCreator` is whether the plan's maker is this phone (true for a
 * new plan), so "Me" and "Partner" are stored relative to the maker. A cost label or currency without an amount is dropped.
 */
export function visitRowFromDraft(draft: VisitPlanDraft, id: string, iAmCreator: boolean): Record<string, unknown> {
  const cents = clean(draft.cost) === '' ? null : parseMoney(draft.cost);
  const hasCost = cents !== null;
  return {
    id,
    starts_on: draft.startsOn,
    // A one-day visit stores no end; so does an end on the start day.
    ends_on: draft.endsOn && draft.endsOn !== draft.startsOn ? draft.endsOn : null,
    traveler: travelerFromChoice(draft.traveler, iAmCreator),
    from_place: orNull(draft.fromPlace)?.slice(0, PLACE_MAX) ?? null,
    to_place: orNull(draft.toPlace)?.slice(0, PLACE_MAX) ?? null,
    flight_notes: draft.flightNotes.trim() === '' ? null : draft.flightNotes.trim().slice(0, FLIGHT_NOTES_MAX),
    cost_cents: hasCost ? cents : null,
    currency: hasCost ? normalizeCurrency(draft.currency) : null,
    cost_label: hasCost ? (orNull(draft.costLabel)?.slice(0, COST_LABEL_MAX) ?? null) : null,
    note: orNull(draft.note)?.slice(0, NOTE_MAX) ?? null,
    booked: flagOf(draft.booked),
  };
}
