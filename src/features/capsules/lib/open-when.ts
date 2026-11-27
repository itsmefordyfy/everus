/**
 * The Open-When envelopes people can write. The condition key is stored in `capsules.condition` and the full words in
 * `title`, so a custom condition (or a future preset) reads the same on a phone that doesn't know the key. Pure.
 */
export const OPEN_WHEN_PRESETS = ['miss_me', 'cant_sleep', 'argued', 'need_smile', 'hard_day', 'proud'] as const;
export type OpenWhenPreset = (typeof OPEN_WHEN_PRESETS)[number];
export type OpenWhenCondition = OpenWhenPreset | 'custom';

export function isPreset(value: string | null): value is OpenWhenPreset {
  return (OPEN_WHEN_PRESETS as readonly string[]).includes(value ?? '');
}

export const OPEN_WHEN_MAX = 80;

export type OpenWhenDraft = { condition: OpenWhenCondition | null; custom: string; body: string; photo: string | null; voice: { uri: string; durationMs: number } | null };
export type OpenWhenErrors = { condition?: 'missing' | 'too_long'; body?: 'empty' | 'too_long' };

export const LETTER_MAX_LENGTH = 6000;

export function validateOpenWhen(draft: OpenWhenDraft): OpenWhenErrors {
  const errors: OpenWhenErrors = {};
  if (!draft.condition || (draft.condition === 'custom' && !draft.custom.trim())) errors.condition = 'missing';
  else if (draft.condition === 'custom' && draft.custom.trim().length > OPEN_WHEN_MAX) errors.condition = 'too_long';
  // The letter is the point: a photo or a voice note may go with it, never instead.
  if (!draft.body.trim()) errors.body = 'empty';
  else if (draft.body.trim().length > LETTER_MAX_LENGTH) errors.body = 'too_long';
  return errors;
}

/** A custom condition as the reader sees it: the words after "Open when", without a doubled "open when". */
export function customCondition(text: string): string {
  return text.trim().replace(/^open when\s+/i, '').replace(/[.…]+$/, '');
}
