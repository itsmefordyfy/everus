import type { RecordedVoice } from '@/features/notes';
import { keepFile, keepPhoto } from '@/lib/media';

import type { NewItem } from './capsules';

/** What someone is about to seal in, before it's saved: a letter, photos (temporary URIs) and a voice note. */
export type ItemsDraft = { letter: string; photos: string[]; voice: RecordedVoice | null };

export const EMPTY_ITEMS: ItemsDraft = { letter: '', photos: [], voice: null };

export function itemCount(draft: ItemsDraft): number {
  return (draft.letter.trim() ? 1 : 0) + draft.photos.length + (draft.voice ? 1 : 0);
}

/** Keeps the files under Documents/capsules and returns the items to write (letter first, then photos, then the voice note). */
export async function keepItems(draft: ItemsDraft): Promise<NewItem[]> {
  const items: NewItem[] = [];
  if (draft.letter.trim()) items.push({ kind: 'letter', body: draft.letter.trim() });
  for (const photo of draft.photos) items.push({ kind: 'photo', media: (await keepPhoto(photo, 'capsules')).stored });
  if (draft.voice) items.push({ kind: 'voice', media: keepFile(draft.voice.uri, 'capsules', 'm4a') });
  return items;
}
