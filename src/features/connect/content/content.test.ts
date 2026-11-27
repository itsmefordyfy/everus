import { describe, expect, test } from '@jest/globals';

import { APPRECIATION_PROMPTS } from './appreciation';
import { CHECKIN_FIELDS, CHECKIN_MOODS } from './checkin';
import { LOVE_LANGUAGE_KEYS, LOVE_LANGUAGES } from './love-languages';
import { STARTER_THEMES, STARTERS } from './starters';

describe('content banks', () => {
  test('80 conversation starters across every theme, unique ids', () => {
    expect(STARTERS).toHaveLength(80);
    expect(new Set(STARTERS.map((starter) => starter.id)).size).toBe(80);
    for (const theme of STARTER_THEMES) expect(STARTERS.some((starter) => starter.theme === theme)).toBe(true);
  });

  test('40 distinct appreciation prompts', () => {
    expect(new Set(APPRECIATION_PROMPTS).size).toBe(40);
  });

  test('five love-language lessons with two ideas each', () => {
    for (const key of LOVE_LANGUAGE_KEYS) expect(LOVE_LANGUAGES[key].ideas).toHaveLength(2);
  });

  test('the check-in template: moods 1 to 5 and three lines', () => {
    expect(CHECKIN_MOODS.map((mood) => mood.value)).toEqual([1, 2, 3, 4, 5]);
    expect(CHECKIN_FIELDS.map((field) => field.key)).toEqual(['appreciated', 'need', 'hope']);
  });
});
