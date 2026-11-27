import type { JournalEntryRow, NoteRow } from '@/db/schema';

import { promptById } from '../content/reflection-prompts';
import { PRIVATE_STRINGS } from '../strings';

/**
 * Exactly the words a shared entry sends: a reflection's question (so the answer makes sense), the title (or, for an
 * untitled gratitude entry, its heading), then the body. Never the mood, the date written or anything else.
 */
export function sharedNoteText(entry: Pick<JournalEntryRow, 'kind' | 'title' | 'body' | 'prompt_id'>): string {
  const body = entry.body?.trim() ?? '';
  if (!body && !entry.title?.trim()) return '';
  const lead = entry.kind === 'reflection' ? (promptById(entry.prompt_id)?.text ?? null) : null;
  const title = entry.title?.trim() || (entry.kind === 'gratitude' && body ? PRIVATE_STRINGS.editor.gratitudeHeading : null);
  return [lead, title, body].filter((part): part is string => !!part).join('\n\n');
}

/** The love notes' own limit (`NOTE_MAX_LENGTH` in features/notes): a longer entry can't become one note. */
export const SHARE_MAX_LENGTH = 4000;

/** Why an entry can't be shared as it is, or null when it can. */
export function shareProblem(entry: Pick<JournalEntryRow, 'kind' | 'title' | 'body' | 'prompt_id'>): 'empty' | 'too_long' | null {
  const text = sharedNoteText(entry);
  if (!text) return 'empty';
  return text.length > SHARE_MAX_LENGTH ? 'too_long' : null;
}

export type SharedNote = Pick<NoteRow, 'id' | 'kind' | 'body' | 'media' | 'deliver_at' | 'to_member'>;

/**
 * The love note a shared entry becomes: a plain note from me, delivered now, to the partner (null before linking: the
 * note waits in the couple's notes and reaches them once connected). The entry itself is untouched and stays private.
 * `noteId` is made when the share dialog opens, so a double tap writes the same note.
 */
export function noteFromEntry(entry: Pick<JournalEntryRow, 'kind' | 'title' | 'body' | 'prompt_id'>, options: { noteId: string; partnerId: string | null }): SharedNote {
  const problem = shareProblem(entry);
  if (problem) throw new Error(`This entry can't be shared: ${problem}`);
  const body = sharedNoteText(entry);
  return { id: options.noteId, kind: 'note', body, media: null, deliver_at: null, to_member: options.partnerId };
}
