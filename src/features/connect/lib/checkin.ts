import { addDays } from '@/lib/dates';

import type { CheckinField } from '../content/checkin';

/** A weekly check-in answer (the JSON in `answers.value`). */
export type CheckinValue = { mood: 1 | 2 | 3 | 4 | 5 } & Record<CheckinField, string>;

export type CheckinDraft = { mood: number | null } & Record<CheckinField, string>;

export const EMPTY_CHECKIN: CheckinDraft = { mood: null, appreciated: '', need: '', hope: '' };

const MAX_LENGTH = 500;

export type CheckinErrors = Partial<Record<'mood' | CheckinField, 'required' | 'tooLong'>>;

/** A mood is required, and at least one of the three lines; each line stays under 500 characters. */
export function validateCheckin(draft: CheckinDraft): CheckinErrors {
  const errors: CheckinErrors = {};
  if (!draft.mood || draft.mood < 1 || draft.mood > 5) errors.mood = 'required';
  const fields: CheckinField[] = ['appreciated', 'need', 'hope'];
  for (const field of fields) if (draft[field].trim().length > MAX_LENGTH) errors[field] = 'tooLong';
  if (fields.every((field) => draft[field].trim() === '')) errors.appreciated = 'required';
  return errors;
}

export function encodeCheckin(draft: CheckinDraft): string {
  return JSON.stringify({ mood: draft.mood, appreciated: draft.appreciated.trim(), need: draft.need.trim(), hope: draft.hope.trim() });
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export function parseCheckin(raw: string | null | undefined): CheckinValue | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const data = value as Record<string, unknown>;
    const mood = data.mood;
    if (mood !== 1 && mood !== 2 && mood !== 3 && mood !== 4 && mood !== 5) return null;
    return { mood, appreciated: text(data.appreciated), need: text(data.need), hope: text(data.hope) };
  } catch {
    return null;
  }
}

export function draftFromCheckin(value: CheckinValue | null): CheckinDraft {
  return value ? { ...value } : { ...EMPTY_CHECKIN };
}

/** The Monday (`YYYY-MM-DD`) an ISO week (`YYYY-Www`) starts on, or null when it isn't one. Week 1 holds January 4. */
export function mondayOfIsoWeek(week: string): string | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!match) return null;
  const year = Number(match[1]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const weekOne = addDays(`${match[1]}-01-04`, -((jan4.getUTCDay() + 6) % 7));
  return addDays(weekOne, (Number(match[2]) - 1) * 7);
}
