import { describe, expect, test } from '@jest/globals';

import type { VisitPlanRow } from '@/db/schema';

import { draftFromVisit, FLIGHT_NOTES_MAX, hasVisitErrors, validateVisit, visitDraftsDiffer, visitRowFromDraft, type VisitPlanDraft } from './visit-plan-form';

const draft = (extra: Partial<VisitPlanDraft> = {}): VisitPlanDraft => ({ ...draftFromVisit(null, 'me', 'PHP'), startsOn: '2026-12-20', ...extra });

describe('validateVisit', () => {
  test('needs a start day and nothing else', () => {
    expect(validateVisit(draft())).toEqual({});
    expect(validateVisit(draft({ startsOn: null }))).toEqual({ startsOn: true });
  });

  test('the end may not be before the start', () => {
    expect(validateVisit(draft({ endsOn: '2026-12-19' }))).toEqual({ endsOn: true });
    expect(validateVisit(draft({ endsOn: '2026-12-20' }))).toEqual({});
    expect(validateVisit(draft({ endsOn: '2026-12-27' }))).toEqual({});
  });

  test('flight notes stop at 200 characters', () => {
    expect(hasVisitErrors(validateVisit(draft({ flightNotes: 'x'.repeat(FLIGHT_NOTES_MAX) })))).toBe(false);
    expect(validateVisit(draft({ flightNotes: 'x'.repeat(FLIGHT_NOTES_MAX + 1) }))).toEqual({ flightNotes: true });
  });

  test('a cost must be a positive amount in a real currency; an empty cost is fine', () => {
    expect(validateVisit(draft({ cost: '' }))).toEqual({});
    expect(validateVisit(draft({ cost: '450.50' }))).toEqual({});
    expect(validateVisit(draft({ cost: '0' }))).toEqual({ cost: true });
    expect(validateVisit(draft({ cost: 'abc' }))).toEqual({ cost: true });
    expect(validateVisit(draft({ cost: '12', currency: 'PH' }))).toEqual({ currency: true });
    expect(validateVisit(draft({ cost: '999999999999' }))).toEqual({ cost: true });
  });
});

describe('visitRowFromDraft', () => {
  test('saves cents, the currency and clean text', () => {
    const row = visitRowFromDraft(draft({ endsOn: '2026-12-27', fromPlace: '  Manila ', toPlace: 'Naga', flightNotes: ' PR 102 ', cost: '45,000', currency: 'php', costLabel: ' flights ', note: ' Pick me up ', booked: true }), 'v1', true);
    expect(row).toEqual({
      id: 'v1',
      starts_on: '2026-12-20',
      ends_on: '2026-12-27',
      traveler: 'creator',
      from_place: 'Manila',
      to_place: 'Naga',
      flight_notes: 'PR 102',
      cost_cents: 4500000,
      currency: 'PHP',
      cost_label: 'flights',
      note: 'Pick me up',
      booked: 1,
    });
  });

  test('empty fields are null, a cost label without a cost is dropped, an end on the start day is no end', () => {
    const row = visitRowFromDraft(draft({ endsOn: '2026-12-20', costLabel: 'hotel' }), 'v1', true);
    expect(row).toMatchObject({ ends_on: null, from_place: null, flight_notes: null, cost_cents: null, currency: null, cost_label: null, note: null, booked: 0 });
  });

  test('"Partner" is stored relative to who made the plan', () => {
    expect(visitRowFromDraft(draft({ traveler: 'partner' }), 'v1', true).traveler).toBe('other');
    expect(visitRowFromDraft(draft({ traveler: 'partner' }), 'v1', false).traveler).toBe('creator');
    expect(visitRowFromDraft(draft({ traveler: 'both' }), 'v1', false).traveler).toBe('both');
  });
});

describe('draftFromVisit', () => {
  const saved: VisitPlanRow = {
    id: 'v1',
    created_at: 'x',
    updated_at: 'x',
    updated_by: null,
    deleted_at: null,
    starts_on: '2026-12-20',
    ends_on: '2026-12-27',
    traveler: 'creator',
    from_place: 'Manila',
    to_place: 'Naga',
    flight_notes: 'PR 102',
    cost_cents: 4500050,
    currency: 'PHP',
    cost_label: 'flights',
    note: null,
    booked: 1,
    created_by: 'leo',
  };

  test('reads a saved plan relative to this phone', () => {
    expect(draftFromVisit(saved, 'leo', 'USD')).toMatchObject({ traveler: 'me', cost: '45000.50', currency: 'PHP', booked: true });
    expect(draftFromVisit(saved, 'mia', 'USD').traveler).toBe('partner');
  });

  test('unchanged is not dirty, an edit is', () => {
    const initial = draftFromVisit(saved, 'leo', 'USD');
    expect(visitDraftsDiffer(initial, draftFromVisit(saved, 'leo', 'USD'))).toBe(false);
    expect(visitDraftsDiffer(initial, { ...initial, note: 'more' })).toBe(true);
  });

  test('a new plan starts on the given day, with me travelling', () => {
    expect(draftFromVisit(null, 'me', 'PHP', { startsOn: '2026-12-20' })).toMatchObject({ startsOn: '2026-12-20', traveler: 'me', booked: false, currency: 'PHP' });
  });
});
