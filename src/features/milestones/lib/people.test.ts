import { describe, expect, test } from '@jest/globals';

import { coupleNames, splitPeople } from './people';

const person = (id: string, updated_at = '2026-01-01T00:00:00.000Z') => ({ id, updated_at });

describe('splitPeople', () => {
  test('my row is mine, the other is the partner', () => {
    expect(splitPeople([person('leo'), person('mia')], 'mia')).toEqual({ me: person('mia'), partner: person('leo') });
  });

  test('alone: no partner', () => {
    expect(splitPeople([person('mia')], 'mia')).toEqual({ me: person('mia'), partner: null });
    expect(splitPeople([], 'mia')).toEqual({ me: null, partner: null });
  });

  test('the linked partner wins over an old placeholder, else the newest other row', () => {
    const rows = [person('mia'), person('placeholder', '2026-05-01T00:00:00.000Z'), person('leo', '2026-01-01T00:00:00.000Z')];
    expect(splitPeople(rows, 'mia', 'leo').partner?.id).toBe('leo');
    expect(splitPeople(rows, 'mia').partner?.id).toBe('placeholder');
  });
});

describe('coupleNames', () => {
  test('joins both names, or shows one alone', () => {
    expect(coupleNames('Mia', 'Leo')).toBe('Mia & Leo');
    expect(coupleNames('Mia', null)).toBe('Mia');
    expect(coupleNames(' ', 'Leo')).toBe('Leo');
    expect(coupleNames(null, undefined)).toBe('');
  });
});
