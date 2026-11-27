import { describe, expect, test } from '@jest/globals';

import { choiceFromTraveler, costText, costTotals, routeText, travelerFromChoice, visitLength } from './visit-plans';

describe('visitLength', () => {
  test('counts both ends of the visit', () => {
    expect(visitLength({ starts_on: '2026-12-20', ends_on: '2026-12-27' })).toBe(8);
    expect(visitLength({ starts_on: '2026-12-20', ends_on: null })).toBe(1);
    expect(visitLength({ starts_on: '2026-12-10', ends_on: '2026-12-01' })).toBe(1);
  });
});

describe('who travels', () => {
  test('is stored relative to the maker and read back relative to whoever holds the phone', () => {
    expect(travelerFromChoice('me', true)).toBe('creator');
    expect(travelerFromChoice('partner', true)).toBe('other');
    // The partner's phone made no plan of its own here: "Me" there is the other one.
    expect(travelerFromChoice('me', false)).toBe('other');
    expect(travelerFromChoice('both', false)).toBe('both');
    expect(choiceFromTraveler('creator', true)).toBe('me');
    expect(choiceFromTraveler('creator', false)).toBe('partner');
    expect(choiceFromTraveler('both', false)).toBe('both');
  });
});

describe('text', () => {
  test('cost shows in its currency, or not at all', () => {
    expect(costText({ cost_cents: 45000, currency: 'PHP' })).toBe('₱450');
    expect(costText({ cost_cents: 1999, currency: 'USD' })).toBe('$19.99');
    expect(costText({ cost_cents: null, currency: 'PHP' })).toBeNull();
    expect(costText({ cost_cents: 100, currency: null })).toBeNull();
  });

  test('route names the places that are set', () => {
    expect(routeText({ from_place: 'Manila', to_place: 'Naga' })).toBe('Manila to Naga');
    expect(routeText({ from_place: null, to_place: ' Naga ' })).toBe('Naga');
    expect(routeText({ from_place: null, to_place: null })).toBeNull();
  });

  test('totals are kept per currency', () => {
    expect(
      costTotals([
        { cost_cents: 1000, currency: 'USD' },
        { cost_cents: 500, currency: 'USD' },
        { cost_cents: 20000, currency: 'PHP' },
        { cost_cents: null, currency: null },
      ]),
    ).toEqual([
      { currency: 'PHP', cents: 20000 },
      { currency: 'USD', cents: 1500 },
    ]);
  });
});
