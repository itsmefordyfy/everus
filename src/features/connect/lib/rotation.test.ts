import { describe, expect, test } from '@jest/globals';

import { addDays } from '@/lib/dates';

import { DAILY_QUESTIONS } from '../content/daily-questions';
import { answerableDays, canAnswerDay, questionFor, ROTATION, ROTATION_EPOCH } from './rotation';

describe('the question bank', () => {
  test('has at least 180 questions with unique ids and text', () => {
    expect(DAILY_QUESTIONS.length).toBeGreaterThanOrEqual(180);
    expect(new Set(DAILY_QUESTIONS.map((q) => q.id)).size).toBe(DAILY_QUESTIONS.length);
    expect(new Set(DAILY_QUESTIONS.map((q) => q.text)).size).toBe(DAILY_QUESTIONS.length);
  });

  test('the rotation is a permutation of the bank', () => {
    expect(ROTATION).toHaveLength(DAILY_QUESTIONS.length);
    expect(new Set(ROTATION.map((q) => q.id))).toEqual(new Set(DAILY_QUESTIONS.map((q) => q.id)));
  });
});

describe('questionFor', () => {
  test('gives the same question for the same day, every time', () => {
    expect(questionFor('2026-11-22')).toEqual(questionFor('2026-11-22'));
    expect(questionFor(ROTATION_EPOCH)).toBe(ROTATION[0]);
    expect(questionFor(addDays(ROTATION_EPOCH, 1))).toBe(ROTATION[1]);
  });

  test('never repeats a question within one cycle of the bank, from any start day', () => {
    for (const start of ['2026-01-01', '2026-11-22', '2025-03-07', '2031-02-28']) {
      const ids = Array.from({ length: ROTATION.length }, (_, index) => questionFor(addDays(start, index)).id);
      expect(new Set(ids).size).toBe(ROTATION.length);
    }
  });

  test('comes back to the start after a full cycle, also for days before the epoch', () => {
    expect(questionFor(addDays('2026-11-22', ROTATION.length))).toBe(questionFor('2026-11-22'));
    expect(questionFor(addDays(ROTATION_EPOCH, -1))).toBe(ROTATION[ROTATION.length - 1]);
  });

  test('neighbouring days never share a category', () => {
    for (let index = 0; index < ROTATION.length; index += 1) {
      const day = addDays(ROTATION_EPOCH, index);
      expect(questionFor(day).category).not.toBe(questionFor(addDays(day, 1)).category);
    }
  });
});

describe('answerable days', () => {
  test('today and yesterday only', () => {
    expect(answerableDays('2026-03-01')).toEqual(['2026-03-01', '2026-02-28']);
    expect(canAnswerDay('2026-02-28', '2026-03-01')).toBe(true);
    expect(canAnswerDay('2026-02-27', '2026-03-01')).toBe(false);
    expect(canAnswerDay('2026-03-02', '2026-03-01')).toBe(false);
  });
});
