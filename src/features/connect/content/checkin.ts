/**
 * The weekly check-in: a mood from 1 to 5 and three short reflections. One answer row per person per ISO week (gate
 * `checkin:<YYYY-Www>`); the value is the JSON of `CheckinValue` (`lib/checkin.ts`).
 */

export type CheckinField = 'appreciated' | 'need' | 'hope';

export const CHECKIN_FIELDS: readonly { key: CheckinField; label: string; placeholder: string }[] = [
  { key: 'appreciated', label: 'Something I appreciated this week', placeholder: 'A moment, a gesture, a word…' },
  { key: 'need', label: 'Something I need', placeholder: 'More time, a hand with something, a quiet evening…' },
  { key: 'hope', label: 'A hope for next week', placeholder: 'Something to look forward to together…' },
];

/** The five moods, 1 (hard) to 5 (wonderful). */
export const CHECKIN_MOODS: readonly { value: 1 | 2 | 3 | 4 | 5; label: string; emoji: string }[] = [
  { value: 1, label: 'Hard', emoji: '😞' },
  { value: 2, label: 'Low', emoji: '😕' },
  { value: 3, label: 'Okay', emoji: '😐' },
  { value: 4, label: 'Good', emoji: '🙂' },
  { value: 5, label: 'Wonderful', emoji: '😊' },
];
