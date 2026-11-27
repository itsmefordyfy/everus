import type { NoteKind } from '@/db/schema';

import { appliedEnvelope, storedEnvelope, type EnvelopeStyle } from './envelope-style';
import { storedTheme, type LetterThemeId } from './themes';

/**
 * Writing a note: the draft a compose screen holds, its checks and the row it becomes. Pure.
 */

/** The kinds a person chooses when writing (a photo or a voice note is a note with media; a pulse has its own button). */
export type WrittenKind = Extract<NoteKind, 'note' | 'good_morning' | 'good_night'>;

export type NoteDraft = {
  kind: WrittenKind;
  body: string;
  /** A picked photo (temporary URI until saved). */
  photo: string | null;
  /** A recorded voice note (temporary URI until saved). A note carries a photo or a voice note, not both. */
  voice: { uri: string; durationMs: number } | null;
  /** Send later: deliver at `deliverAt` (an ISO timestamp) instead of now. */
  scheduled: boolean;
  deliverAt: string;
  /** The stationery (`lib/themes.ts`); plain paper when left out. */
  theme?: LetterThemeId;
  /** The writer's own photo as the stationery (a temporary URI until saved); it replaces a theme, never sits with one. */
  background?: string | null;
  /** The sealed envelope's look (EverUs Pro; `lib/envelope-style.ts`); the default look when left out. */
  envelope?: EnvelopeStyle;
};

export type NoteDraftErrors = { body?: 'empty' | 'too_long'; deliverAt?: 'past' };

export const NOTE_MAX_LENGTH = 4000;
/** A scheduled time has to be at least this far ahead, or it is simply "now". */
export const MIN_SCHEDULE_AHEAD_MS = 60_000;

export function validateNote(draft: NoteDraft, now: Date): NoteDraftErrors {
  const errors: NoteDraftErrors = {};
  const body = draft.body.trim();
  if (!body && !draft.photo && !draft.voice) errors.body = 'empty';
  else if (body.length > NOTE_MAX_LENGTH) errors.body = 'too_long';
  if (draft.scheduled) {
    const at = Date.parse(draft.deliverAt);
    if (!Number.isFinite(at) || at < now.getTime() + MIN_SCHEDULE_AHEAD_MS) errors.deliverAt = 'past';
  }
  return errors;
}

export const hasErrors = (errors: object) => Object.keys(errors).length > 0;

/** The stored kind: a plain note with a voice note or a photo says so; good morning and good night keep theirs. */
export function storedKind(draft: Pick<NoteDraft, 'kind' | 'photo' | 'voice'>): NoteKind {
  if (draft.kind !== 'note') return draft.kind;
  if (draft.voice) return 'voice';
  if (draft.photo) return 'photo';
  return 'note';
}

/**
 * The row to write, given the kept file (`documents://…`) for its media and who it's for. `envelopeAllowed` is whether Pro's
 * envelope styles may be used now: without it (Free, or a lapsed plan) the letter goes out with the default envelope.
 */
export function noteRowFrom(
  draft: NoteDraft,
  input: { id: string; media: string | null; toMember: string | null; background?: string | null; envelopeAllowed?: boolean },
): Record<string, unknown> {
  // Only a styled envelope carries one, so a default letter's row (and what an older server is sent) is what it always was.
  const envelope = draft.envelope ? storedEnvelope(appliedEnvelope(draft.envelope, input.envelopeAllowed === true)) : null;
  return {
    id: input.id,
    kind: storedKind(draft),
    body: draft.body.trim() || null,
    media: input.media,
    deliver_at: draft.scheduled ? new Date(draft.deliverAt).toISOString() : null,
    to_member: input.toMember,
    // Only a themed letter carries one, so a plain note's row is what it always was.
    ...(draft.theme && draft.theme !== 'plain' && !input.background ? { theme: storedTheme(draft.theme) } : {}),
    ...(input.background ? { bg_media: input.background } : {}),
    ...(envelope ? { envelope } : {}),
  };
}

const AUDIO = /\.(m4a|aac|mp3|wav|caf|3gp|webm)$/i;

/**
 * What a note's or capsule item's file is, from the local file or, on the partner's phone before it's downloaded, the
 * couple's copy (`<path>.<ext>#<version>`).
 */
export function mediaKindOf(media: string | null, remote: string | null): 'photo' | 'voice' | null {
  const source = media ?? remote?.split('#')[0] ?? null;
  if (!source) return null;
  return AUDIO.test(source) ? 'voice' : 'photo';
}

/** A default "send later" time: tomorrow at 8:00 on this phone. */
export function defaultDeliverAt(now: Date): string {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 8, 0, 0, 0);
  return at.toISOString();
}
