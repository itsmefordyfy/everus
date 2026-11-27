import type { CapsuleRow } from '@/db/schema';

import { CAPSULE_STRINGS } from '../strings';
import { isPreset } from './open-when';

/** The words after "Open when" for a letter: the preset's own words, else its stored title without the opening. */
export function conditionText(letter: Pick<CapsuleRow, 'condition' | 'title'>): string {
  if (isPreset(letter.condition)) return CAPSULE_STRINGS.openWhen.presets[letter.condition];
  return letter.title.replace(/^open when\s+/i, '');
}
