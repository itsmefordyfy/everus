import { describe, expect, test } from '@jest/globals';

import { centsToInput, formatMoney, normalizeCurrency, parseMoney } from './money';

describe('parseMoney', () => {
  test('reads whole and decimal amounts as exact cents', () => {
    expect(parseMoney('1250')).toBe(125000);
    expect(parseMoney('19.99')).toBe(1999);
    expect(parseMoney('0.1')).toBe(10);
    expect(parseMoney('.5')).toBe(50);
    expect(parseMoney('7.')).toBe(700);
  });

  test('ignores thousands separators and reads a decimal comma', () => {
    expect(parseMoney('1,250.50')).toBe(125050);
    expect(parseMoney('4,2')).toBe(420);
    expect(parseMoney(' ₱ 300 ')).toBe(30000);
  });

  test('rounds a third decimal half up', () => {
    expect(parseMoney('1.005')).toBe(101);
    expect(parseMoney('1.004')).toBe(100);
  });

  test('nothing typed is no amount', () => {
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('.')).toBeNull();
  });
});

describe('centsToInput', () => {
  test('round-trips through parseMoney', () => {
    for (const cents of [0, 5, 50, 1999, 125000, 125050]) expect(parseMoney(centsToInput(cents))).toBe(cents);
  });

  test('whole amounts have no decimals; none is empty', () => {
    expect(centsToInput(125000)).toBe('1250');
    expect(centsToInput(1205)).toBe('12.05');
    expect(centsToInput(null)).toBe('');
  });
});

describe('formatMoney', () => {
  test('shows whole amounts without cents and others with two decimals', () => {
    expect(formatMoney(125000, 'USD', 'en-US')).toBe('$1,250');
    expect(formatMoney(1999, 'USD', 'en-US')).toBe('$19.99');
    // Never "US$", whatever the phone's region.
    expect(formatMoney(350000, 'USD', 'en-PH')).toBe('$3,500');
  });

  test('uses the currency given', () => {
    expect(formatMoney(50000, 'PHP', 'en-PH')).toContain('500');
    expect(formatMoney(50000, 'PHP', 'en-PH')).toMatch(/₱|PHP/);
  });

  test('a bare "$" only for US dollars; other dollars keep their mark, on any phone', () => {
    expect(formatMoney(8000, 'AUD', 'en-AU')).toBe('A$80');
    expect(formatMoney(8000, 'AUD', 'en-US')).toBe('A$80');
    expect(formatMoney(8000, 'CAD', 'en-PH')).toBe('CA$80');
    expect(formatMoney(8000, 'USD', 'en-AU')).toBe('$80');
    expect(formatMoney(1250, 'CHF', 'en-US')).toBe('CHF 12.50');
    expect(formatMoney(-1999, 'USD', 'en-US')).toBe('-$19.99');
  });

  test('an unknown currency code still shows the amount', () => {
    expect(formatMoney(1250, 'ZZZ', 'en-US')).toContain('12.50');
  });
});

describe('normalizeCurrency', () => {
  test('accepts three-letter codes only', () => {
    expect(normalizeCurrency('php')).toBe('PHP');
    expect(normalizeCurrency('peso')).toBeNull();
    expect(normalizeCurrency(null)).toBeNull();
  });
});
