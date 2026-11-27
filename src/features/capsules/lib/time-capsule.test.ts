import { describe, expect, test } from '@jest/globals';

import { customCondition, validateOpenWhen } from './open-when';
import { unlockAtOf, unlockSuggestions, validateCapsule } from './time-capsule';

const NOW = new Date(2026, 10, 22, 12, 0);
const TODAY = '2026-11-22';

describe('unlockSuggestions', () => {
  test('the next anniversary, the next round one, upcoming milestones and a year or five from now, in order', () => {
    const suggestions = unlockSuggestions(
      '2023-02-14',
      [
        { title: 'Wedding', date: '2027-06-12', repeats_yearly: 0, kind: 'wedding' },
        { title: 'Old trip', date: '2025-01-01', repeats_yearly: 0, kind: 'custom' },
        { title: 'Anniversary', date: '2023-02-14', repeats_yearly: 1, kind: 'anniversary' },
      ],
      TODAY,
      NOW,
    );
    expect(suggestions).toEqual([
      { kind: 'anniversary', years: 4, day: '2027-02-14' },
      { kind: 'milestone', title: 'Wedding', day: '2027-06-12' },
      { kind: 'years', years: 1, day: '2027-11-22' },
      { kind: 'anniversary', years: 5, day: '2028-02-14' },
      { kind: 'years', years: 5, day: '2031-11-22' },
    ]);
  });

  test('without a start date only milestones and the year picks remain; a repeated day shows once', () => {
    const suggestions = unlockSuggestions(null, [{ title: 'Birthday', date: '1995-11-22', repeats_yearly: 1, kind: 'birthday' }], TODAY, NOW);
    // Today's birthday isn't in the future; the next is a year from now, the same day as "in a year".
    expect(suggestions.map((s) => s.day)).toEqual(['2027-11-22', '2031-11-22']);
  });
});

describe('validateCapsule', () => {
  test('needs a title, a future day and something inside', () => {
    expect(validateCapsule({ title: ' ', unlockDay: null, itemCount: 0 }, TODAY)).toEqual({ title: 'empty', unlockDay: 'missing', items: 'empty' });
    expect(validateCapsule({ title: 'Our 5th', unlockDay: TODAY, itemCount: 1 }, TODAY)).toEqual({ unlockDay: 'not_future' });
    expect(validateCapsule({ title: 'Our 5th', unlockDay: '2028-02-14', itemCount: 1 }, TODAY)).toEqual({});
  });
});

test('unlockAtOf is the start of that local day', () => {
  expect(new Date(unlockAtOf('2027-02-14'))).toEqual(new Date(2027, 1, 14));
});

describe('Open-When letters', () => {
  const draft = { condition: 'miss_me' as const, custom: '', body: 'I’m right here.', photo: null, voice: null };

  test('need a condition and a letter', () => {
    expect(validateOpenWhen(draft)).toEqual({});
    expect(validateOpenWhen({ ...draft, condition: null, body: '' })).toEqual({ condition: 'missing', body: 'empty' });
    expect(validateOpenWhen({ ...draft, condition: 'custom', custom: '  ' })).toEqual({ condition: 'missing' });
    expect(validateOpenWhen({ ...draft, body: '', photo: 'p.jpg' })).toEqual({ body: 'empty' });
  });

  test('a custom condition drops a typed "Open when" and trailing dots', () => {
    expect(customCondition('Open when you start your new job...')).toBe('you start your new job');
    expect(customCondition('it rains')).toBe('it rains');
  });
});
