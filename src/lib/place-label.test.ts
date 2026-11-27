import { describe, expect, test } from '@jest/globals';

import { placeLabel } from './place-label';

const address = (parts: Partial<Record<'name' | 'street' | 'district' | 'city' | 'subregion' | 'region' | 'country', string | null>>) => ({
  name: null, street: null, district: null, city: null, subregion: null, region: null, country: null, ...parts,
});

describe('placeLabel', () => {
  test('city and region read like a memory\'s place', () => {
    expect(placeLabel(address({ city: 'Naga City', region: 'Camarines Sur', country: 'Philippines' }))).toBe('Naga City, Camarines Sur');
  });

  test('a district makes it more specific', () => {
    expect(placeLabel(address({ district: 'Bicutan', city: 'Taguig', region: 'Metro Manila' }))).toBe('Bicutan, Taguig');
  });

  test('never repeats a name (Singapore, Singapore)', () => {
    expect(placeLabel(address({ city: 'Singapore', region: 'Singapore', country: 'Singapore' }))).toBe('Singapore');
  });

  test('a city with no region ends with the country', () => {
    expect(placeLabel(address({ city: 'Paris', country: 'France' }))).toBe('Paris, France');
  });

  test('falls back to subregion, then region, then country', () => {
    expect(placeLabel(address({ subregion: 'Albay', region: 'Bicol', country: 'Philippines' }))).toBe('Albay, Bicol');
    expect(placeLabel(address({ region: 'Bicol', country: 'Philippines' }))).toBe('Bicol, Philippines');
    expect(placeLabel(address({ country: 'Iceland' }))).toBe('Iceland');
  });

  test('a named landmark leads when it is not just the street', () => {
    expect(placeLabel(address({ name: 'Camaligan Boardwalk', street: 'Riverside Rd', city: 'Camaligan', region: 'Camarines Sur' }))).toBe('Camaligan Boardwalk, Camaligan');
  });

  test('a name that is only the street or a house number is skipped', () => {
    expect(placeLabel(address({ name: '12', street: 'Riverside Rd', city: 'Camaligan', region: 'Camarines Sur' }))).toBe('Camaligan, Camarines Sur');
    expect(placeLabel(address({ name: 'Riverside Rd', street: 'Riverside Rd', city: 'Camaligan', region: 'Camarines Sur' }))).toBe('Camaligan, Camarines Sur');
  });

  test('nothing useful gives an empty label', () => {
    expect(placeLabel(address({}))).toBe('');
    expect(placeLabel(null)).toBe('');
  });

  test('is trimmed and capped', () => {
    expect(placeLabel(address({ city: '  Naga City  ', region: 'Camarines Sur' }))).toBe('Naga City, Camarines Sur');
    expect(placeLabel(address({ city: 'x'.repeat(200) })).length).toBeLessThanOrEqual(120);
  });
});
