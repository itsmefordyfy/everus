import { describe, expect, test } from '@jest/globals';

import { CURRENCY_CODES, currencySymbolOf, orderedCurrencies, searchCurrencies } from './currencies';

describe('currencySymbolOf', () => {
  test('a bare "$" for US dollars only; the rest keep their own symbol or code', () => {
    expect(currencySymbolOf('USD')).toBe('$');
    expect(currencySymbolOf('AUD')).toBe('A$');
    expect(currencySymbolOf('CAD')).toBe('CA$');
    expect(currencySymbolOf('PHP')).toBe('₱');
    expect(currencySymbolOf('EUR')).toBe('€');
    expect(currencySymbolOf('CHF')).toBe('CHF');
    expect(currencySymbolOf('nope')).toBe('nope');
  });
});

const names: Record<string, string> = { PHP: 'Philippine peso', MXN: 'Mexican peso', EUR: 'Euro', USD: 'US dollar', CHF: 'Swiss franc' };
const nameOf = (code: string) => names[code] ?? code;

describe('currencies', () => {
  test('the bundled list is valid, unique and includes the common ones', () => {
    expect(new Set(CURRENCY_CODES).size).toBe(CURRENCY_CODES.length);
    expect(CURRENCY_CODES.every((code) => /^[A-Z]{3}$/.test(code))).toBe(true);
    for (const code of ['USD', 'EUR', 'PHP', 'JPY', 'GBP', 'INR', 'AUD', 'CAD', 'SGD']) expect(CURRENCY_CODES).toContain(code);
    expect(CURRENCY_CODES.length).toBeGreaterThan(150);
  });

  test('the phone currency first, then recent ones, then the rest by code, no duplicates', () => {
    const list = orderedCurrencies(['PHP', 'usd', 'PHP', null, 'xx'], ['EUR', 'USD', 'PHP', 'AUD']);
    expect(list).toEqual(['PHP', 'USD', 'AUD', 'EUR']);
    expect(orderedCurrencies(['XYZ'], ['USD'])).toEqual(['XYZ', 'USD']);
  });

  test('search by code or by name, exact code first', () => {
    const list = ['PHP', 'MXN', 'EUR', 'USD', 'CHF'];
    expect(searchCurrencies('php', list, nameOf)).toEqual(['PHP']);
    expect(searchCurrencies('peso', list, nameOf)).toEqual(['PHP', 'MXN']);
    expect(searchCurrencies('US', list, nameOf)).toEqual(['USD']);
    expect(searchCurrencies('swiss franc', list, nameOf)).toEqual(['CHF']);
    expect(searchCurrencies('', list, nameOf)).toEqual(list);
    expect(searchCurrencies('zzz', list, nameOf)).toEqual([]);
  });
});
