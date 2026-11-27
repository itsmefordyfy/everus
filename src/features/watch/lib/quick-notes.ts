import { NOTE_TEMPLATES } from '@/features/notes/content/templates';

import type { WatchQuickNote } from '../types';

/**
 * The ready-made notes the Watch offers (the owner's call: pick one, nothing is typed on a wrist). The good-morning and
 * good-night lines are the app's own templates, so the words stay one source; the two plain ones are short and warm.
 * The Watch sends only an id; the phone looks the words up here, so a hand-made command can't send anything else.
 */
export const QUICK_NOTES: readonly WatchQuickNote[] = [
  { id: 'morning', kind: 'good_morning', label: 'Good morning', text: NOTE_TEMPLATES.good_morning[0] },
  { id: 'night', kind: 'good_night', label: 'Good night', text: NOTE_TEMPLATES.good_night[0] },
  { id: 'love', kind: 'note', label: 'I love you', text: 'I love you. I just wanted you to read it today.' },
  { id: 'miss', kind: 'note', label: 'I miss you', text: 'I miss you. Can’t wait to see you.' },
  { id: 'proud', kind: 'note', label: 'So proud of you', text: 'I’m so proud of you. Today and every day.' },
];

export const quickNoteById = (id: string): WatchQuickNote | undefined => QUICK_NOTES.find((note) => note.id === id);
