import type { IconName } from '@/components/ui/icon';

import { WHATS_NEW_STRINGS } from '../strings';

/** The words of one note, in `WHATS_NEW_STRINGS.items`. */
export type ReleaseNoteId = keyof typeof WHATS_NEW_STRINGS.items;

export type ReleaseNote = { id: ReleaseNoteId; icon: IconName };

/**
 * What each version added, for the sheet shown once after an update (and from Settings → About). A new version adds its
 * entry here and its words under `WHATS_NEW_STRINGS.items`; a version with no entry shows nothing. Keyed by the app's
 * version ("1.3"), not its build, so a later build of the same version shows the same notes.
 */
export const RELEASE_NOTES: Readonly<Record<string, readonly ReleaseNote[]>> = {
  // 1.3 also carries what 1.2 (19) changed in the lamp, since 1.2 was only ever a TestFlight build.
  '1.3': [
    { id: 'torchNoCamera', icon: 'smartphone' },
    { id: 'lampLetsGo', icon: 'heart' },
    { id: 'tidierSettings', icon: 'sliders-horizontal' },
    { id: 'feedbackAndRating', icon: 'mail' },
  ],
};

export function notesFor(version: string): readonly ReleaseNote[] {
  return RELEASE_NOTES[version] ?? [];
}

/** Numeric order of "1.10" vs "1.9": compared part by part, not as text. */
function compareVersions(a: string, b: string): number {
  const left = a.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const right = b.split('.').map((part) => Number.parseInt(part, 10) || 0);
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * The notes Settings shows: this version's own, or, for a version with none (a development build), the newest version's,
 * so the row is never an empty sheet.
 */
export function notesToShow(version: string): { version: string; notes: readonly ReleaseNote[] } {
  const own = notesFor(version);
  if (own.length > 0) return { version, notes: own };
  const newest = Object.keys(RELEASE_NOTES).sort(compareVersions).pop();
  return newest ? { version: newest, notes: RELEASE_NOTES[newest] } : { version, notes: [] };
}
