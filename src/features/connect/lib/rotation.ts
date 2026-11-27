import { addDays, daysBetween } from '@/lib/dates';

import { DAILY_QUESTIONS_BY_CATEGORY, QUESTION_CATEGORIES, type DailyQuestion } from '../content/daily-questions';

/** Day 0 of the rotation. Fixed forever: moving it would change every day's question on every phone. */
export const ROTATION_EPOCH = '2026-01-01';

/**
 * The bank in rotation order: one question from each category in turn (memories, playful, appreciation, dreams,
 * values, deep), so neighbouring days never share a category while the banks last. A permutation of the bank, so a
 * whole cycle never repeats a question.
 */
export function rotationOrder(byCategory: Record<string, readonly DailyQuestion[]> = DAILY_QUESTIONS_BY_CATEGORY, categories: readonly string[] = QUESTION_CATEGORIES): DailyQuestion[] {
  const longest = Math.max(0, ...categories.map((category) => byCategory[category]?.length ?? 0));
  const order: DailyQuestion[] = [];
  for (let index = 0; index < longest; index += 1) {
    for (const category of categories) {
      const question = byCategory[category]?.[index];
      if (question) order.push(question);
    }
  }
  return order;
}

export const ROTATION: readonly DailyQuestion[] = rotationOrder();

/**
 * The question for a calendar day (`YYYY-MM-DD`): the same on every phone, whatever the couple, because it depends on
 * the day and the bank alone. The bank's size is part of it: a version that adds questions shifts the days after it,
 * which is why a gate already answered keeps the `prompt_id` saved with its answer (`promptForGate`).
 */
export function questionFor(day: string, rotation: readonly DailyQuestion[] = ROTATION): DailyQuestion {
  const offset = daysBetween(ROTATION_EPOCH, day);
  const index = ((offset % rotation.length) + rotation.length) % rotation.length;
  return rotation[index];
}

/** The days whose question can still be answered: today and yesterday (a partner a few time zones behind can catch up). */
export function answerableDays(today: string): [string, string] {
  return [today, addDays(today, -1)];
}

export function canAnswerDay(day: string, today: string): boolean {
  return answerableDays(today).includes(day);
}
