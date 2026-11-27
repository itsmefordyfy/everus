import type { MilestoneKind, MilestoneRow } from '@/db/schema';

import { flagOf, isShared } from '@/lib/sharing';

import { MILESTONE_STRINGS } from '../strings';
import { kindOf, repeatsByDefault } from './kinds';

export const TITLE_MAX = 80;

/** What the add/edit form holds while the owner types. */
export type MilestoneDraft = {
  title: string;
  date: string | null;
  kind: MilestoneKind;
  repeatsYearly: boolean;
  /** Days before to remind (0 on the day); null for no reminder. */
  remindDays: number | null;
  note: string;
  memoryId: string | null;
  /** Shared with the partner (true) or only on this phone (false). */
  shared: boolean;
  /** The milestone's one photo: its kept file (`documents://…`), or a freshly picked temporary URI until the form saves. */
  photo: string | null;
  /** A saved photo this phone hasn't downloaded yet (the partner's); shown, never written back. */
  photoRemote: boolean;
  /** Where the photo was taken (its EXIF GPS), kept with the milestone; null when it carried none. */
  lat: number | null;
  lng: number | null;
};

export type MilestoneErrors = Partial<Record<'title' | 'date', string>>;

export function emptyDraft(kind: MilestoneKind = 'custom'): MilestoneDraft {
  return { title: MILESTONE_STRINGS.suggestedTitles[kind], date: null, kind, repeatsYearly: repeatsByDefault(kind), remindDays: null, note: '', memoryId: null, shared: true, photo: null, photoRemote: false, lat: null, lng: null };
}

export function draftFromRow(row: MilestoneRow): MilestoneDraft {
  return {
    title: row.title,
    date: row.date,
    kind: kindOf(row.kind),
    repeatsYearly: row.repeats_yearly === 1,
    remindDays: row.remind_days_before,
    note: row.note ?? '',
    memoryId: row.memory_id,
    shared: isShared(row),
    photo: row.photo,
    photoRemote: !!row.photo_remote_path,
    lat: row.lat ?? null,
    lng: row.lng ?? null,
  };
}

/** Errors to show under the fields after a Save; empty when it can be saved. */
export function validateMilestone(draft: MilestoneDraft): MilestoneErrors {
  const errors: MilestoneErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = MILESTONE_STRINGS.form.errors.title;
  else if (title.length > TITLE_MAX) errors.title = MILESTONE_STRINGS.form.errors.titleLong;
  if (!draft.date) errors.date = MILESTONE_STRINGS.form.errors.date;
  return errors;
}

/** The columns `writeRow` gets for a valid draft (`id` made when the form opened). */
export function rowFromDraft(draft: MilestoneDraft, id: string) {
  const note = draft.note.trim();
  return {
    id,
    title: draft.title.trim(),
    date: draft.date,
    kind: draft.kind,
    repeats_yearly: draft.repeatsYearly ? 1 : 0,
    remind_days_before: draft.remindDays,
    note: note || null,
    memory_id: draft.memoryId,
    shared: flagOf(draft.shared),
    photo: draft.photo,
    // The photo's place goes with the photo: no photo, no coordinates.
    lat: draft.photo ? draft.lat : null,
    lng: draft.photo ? draft.lng : null,
    // Taking the photo off clears the partner's copy's path too (a photo that is kept leaves it as it is).
    ...(draft.photoRemote ? {} : { photo_remote_path: null }),
  };
}

export function isDirty(initial: MilestoneDraft, current: MilestoneDraft): boolean {
  return (Object.keys(initial) as (keyof MilestoneDraft)[]).some((key) => initial[key] !== current[key]);
}
