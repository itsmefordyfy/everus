import { describe, expect, test } from '@jest/globals';

import { daySeed, evySays, type EvySaysInput } from './evy-says';

const NOW = new Date(2026, 10, 23, 9, 30); // a Monday morning

const quiet: EvySaysInput = {
  now: NOW,
  name: 'Mia',
  partnerName: 'Leo',
  anniversary: { inDays: 120, years: 9 },
  soonEvent: null,
  visitInDays: null,
  questionAnswered: true,
  hasPlannedDate: true,
  daysSinceMemory: 3,
  seed: 0,
};

describe('Evy on Home', () => {
  test('celebrates the anniversary itself, with the years, before anything else', () => {
    const says = evySays({ ...quiet, anniversary: { inDays: 0, years: 9 }, questionAnswered: false });
    expect(says.kind).toBe('anniversary-today');
    expect(says.feeling).toBe('excited');
    expect(says.text).toContain('9 years');
    expect(says.text).not.toMatch(/[{}]/);
    expect(says.action?.kind).toBe('anniversary-note');
  });

  test('says how many days are left when the anniversary is close, and only then', () => {
    const says = evySays({ ...quiet, anniversary: { inDays: 5, years: 9 } });
    expect(says.kind).toBe('anniversary-soon');
    expect(says.text).toContain('5 days');
    expect(evySays({ ...quiet, anniversary: { inDays: 14, years: 9 } }).kind).toBe('anniversary-soon');
    expect(evySays({ ...quiet, anniversary: { inDays: 15, years: 9 } }).kind).not.toBe('anniversary-soon');
  });

  test('a visit this week comes next, then a coming milestone', () => {
    expect(evySays({ ...quiet, visitInDays: 3 }).kind).toBe('visit-soon');
    expect(evySays({ ...quiet, visitInDays: 9 }).kind).not.toBe('visit-soon');
    const event = evySays({ ...quiet, soonEvent: { title: 'Leo’s birthday', inDays: 2 } });
    expect(event.kind).toBe('event-soon');
    expect(event.text).toContain('Leo’s birthday');
    expect(event.text).toContain('2 days');
    expect(evySays({ ...quiet, soonEvent: { title: 'Our trip', inDays: 0 } }).text).toContain('today');
  });

  test('then the unanswered question, the missing date and the quiet memory shelf, in that order', () => {
    expect(evySays({ ...quiet, questionAnswered: false, hasPlannedDate: false, daysSinceMemory: null }).kind).toBe('question');
    expect(evySays({ ...quiet, hasPlannedDate: false, daysSinceMemory: null }).kind).toBe('plan');
    expect(evySays({ ...quiet, daysSinceMemory: null }).kind).toBe('memory');
    expect(evySays({ ...quiet, daysSinceMemory: 14 }).kind).toBe('memory');
    expect(evySays({ ...quiet, daysSinceMemory: 13 }).kind).not.toBe('memory');
  });

  test('with nothing to say it greets by the time of day, using the name', () => {
    const morning = evySays(quiet);
    expect(morning.kind).toBe('hello-morning');
    expect(morning.text).toContain('Mia');
    expect(evySays({ ...quiet, now: new Date(2026, 10, 23, 14) }).kind).toBe('hello-afternoon');
    expect(evySays({ ...quiet, now: new Date(2026, 10, 23, 21) }).kind).toBe('hello-evening');
    expect(evySays({ ...quiet, now: new Date(2026, 10, 23, 3) }).kind).toBe('hello-evening');
  });

  test('a new day gives another variant of the same line, the same day the same one', () => {
    const lines = new Set([0, 1, 2, 3, 4, 5].map((seed) => evySays({ ...quiet, questionAnswered: false, seed }).text));
    expect(lines.size).toBeGreaterThan(1);
    expect(evySays({ ...quiet, questionAnswered: false, seed: 4 }).text).toBe(evySays({ ...quiet, questionAnswered: false, seed: 4 }).text);
  });

  test('never leaves a placeholder in the text, with or without a partner’s name', () => {
    for (const partnerName of ['Leo', null, '  ']) {
      for (const seed of [0, 1, 2, 3]) {
        for (const input of [quiet, { ...quiet, questionAnswered: false }, { ...quiet, hasPlannedDate: false }, { ...quiet, daysSinceMemory: null }, { ...quiet, visitInDays: 2 }]) {
          expect(evySays({ ...input, partnerName, seed }).text).not.toMatch(/[{}]/);
        }
      }
    }
    expect(evySays({ ...quiet, partnerName: null, anniversary: { inDays: 0, years: 1 } }).text).toContain('your partner');
  });

  test('the day seed changes at local midnight and not before', () => {
    expect(daySeed(new Date(2026, 10, 23, 0, 1))).toBe(daySeed(new Date(2026, 10, 23, 23, 59)));
    expect(daySeed(new Date(2026, 10, 24, 0, 1))).toBe(daySeed(new Date(2026, 10, 23, 23, 59)) + 1);
  });
});
