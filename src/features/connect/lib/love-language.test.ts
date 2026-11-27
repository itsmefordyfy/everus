import { describe, expect, test } from '@jest/globals';

import { isLoveLanguage, LOVE_LANGUAGE_KEYS, LOVE_LANGUAGE_QUIZ, loveLanguageLabel } from '../content/love-languages';
import { scoreLoveLanguages } from './love-language';

describe('the quiz', () => {
  test('15 questions, every language offered six times, never against itself', () => {
    expect(LOVE_LANGUAGE_QUIZ).toHaveLength(15);
    const counts = Object.fromEntries(LOVE_LANGUAGE_KEYS.map((key) => [key, 0]));
    for (const question of LOVE_LANGUAGE_QUIZ) {
      expect(question.a.language).not.toBe(question.b.language);
      counts[question.a.language] += 1;
      counts[question.b.language] += 1;
    }
    for (const key of LOVE_LANGUAGE_KEYS) expect(counts[key]).toBe(6);
  });
});

describe('scoreLoveLanguages', () => {
  test('the language picked most wins', () => {
    // Pick whichever option is "time" when offered, else "a".
    const picks = LOVE_LANGUAGE_QUIZ.map((question): 'a' | 'b' => (question.b.language === 'time' ? 'b' : 'a'));
    const result = scoreLoveLanguages(picks);
    expect(result.top).toBe('time');
    expect(result.scores.time).toBe(6);
    expect(Object.values(result.scores).reduce((sum, value) => sum + value, 0)).toBe(15);
  });

  test('ties keep the usual order; no picks means no result', () => {
    const one = scoreLoveLanguages([]);
    expect(one.top).toBeNull();
    expect(one.ranked).toEqual([...LOVE_LANGUAGE_KEYS]);
    // Question 1 is words vs time, question 3 touch vs words: one point each for time and touch.
    const tie = scoreLoveLanguages(['b', null, 'a']);
    expect(tie.top).toBe('time');
    expect(tie.ranked.slice(0, 2)).toEqual(['time', 'touch']);
  });

  test('labels a saved key and refuses anything else', () => {
    expect(loveLanguageLabel('service')).toBe('Acts of service');
    expect(loveLanguageLabel('dance')).toBeNull();
    expect(isLoveLanguage(null)).toBe(false);
  });
});
