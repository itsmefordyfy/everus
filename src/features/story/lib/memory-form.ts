import { roundCoordinate } from '@/lib/photo-metadata';
import { flagOf, isShared } from '@/lib/sharing';
import type { RowWrite } from '@/db/write';
import type { MediaKind, MemoryMediaRow, MemoryRow, MemoryWho } from '@/db/schema';

/** A photo or video in the form, saved or just picked. */
export type DraftMedia = {
  /** The `memory_media` id, made when the item is added to the form (so a retried Save writes the same row). */
  id: string;
  kind: MediaKind;
  /** A saved item's stored URI, or a picked item's temporary one. */
  uri: string;
  thumbUri: string | null;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  /** Already a row of this memory (editing). */
  saved: boolean;
};

export type MemoryDraft = {
  title: string;
  caption: string;
  /** `YYYY-MM-DD`. */
  happenedOn: string;
  placeName: string;
  /** Where the photos were taken, rounded (about 100 m), when a photo said so; cleared when the owner retypes the place. */
  lat: number | null;
  lng: number | null;
  /** Who is in the photos, relative to who added the memory; null when not said. */
  who: MemoryWho | null;
  isFavorite: boolean;
  albumIds: readonly string[];
  milestoneId: string | null;
  media: readonly DraftMedia[];
  /** Shared with the partner (true) or only on this phone (false). */
  shared: boolean;
};

export const TITLE_MAX = 120;
export const CAPTION_MAX = 2000;
export const PLACE_MAX = 120;

export type MemoryFieldError = 'required' | 'tooLong' | 'future' | 'invalid';
export type MemoryErrors = Partial<Record<'title' | 'caption' | 'placeName' | 'happenedOn', MemoryFieldError>>;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function emptyDraft(today: string): MemoryDraft {
  return { title: '', caption: '', happenedOn: today, placeName: '', lat: null, lng: null, who: null, isFavorite: false, albumIds: [], milestoneId: null, media: [], shared: true };
}

/** A saved memory as the form starts from it. */
export function draftFromMemory(memory: MemoryRow, media: readonly MemoryMediaRow[], albumIds: readonly string[]): MemoryDraft {
  return {
    title: memory.title,
    caption: memory.caption ?? '',
    happenedOn: memory.happened_on,
    placeName: memory.place_name ?? '',
    lat: memory.lat,
    lng: memory.lng,
    who: memory.who,
    isFavorite: memory.is_favorite === 1,
    albumIds: [...albumIds],
    milestoneId: memory.milestone_id,
    shared: isShared(memory),
    media: [...media]
      .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
      .map((item) => ({ id: item.id, kind: item.kind, uri: item.uri ?? '', thumbUri: item.thumb_uri, width: item.width, height: item.height, durationMs: item.duration_ms, saved: true })),
  };
}

/** Errors to show on Save (fields in form order); empty when it can be saved. */
export function validateMemoryDraft(draft: MemoryDraft, today: string): MemoryErrors {
  const errors: MemoryErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'required';
  else if (title.length > TITLE_MAX) errors.title = 'tooLong';
  if (!ISO_DAY.test(draft.happenedOn)) errors.happenedOn = 'invalid';
  else if (draft.happenedOn > today) errors.happenedOn = 'future';
  if (draft.placeName.trim().length > PLACE_MAX) errors.placeName = 'tooLong';
  if (draft.caption.trim().length > CAPTION_MAX) errors.caption = 'tooLong';
  return errors;
}

export const hasErrors = (errors: MemoryErrors) => Object.keys(errors).length > 0;

/** Whether the form changed from where it started (the close guard asks before throwing it away). */
export function isDraftDirty(initial: MemoryDraft, draft: MemoryDraft): boolean {
  const comparable = (value: MemoryDraft) =>
    JSON.stringify({ ...value, title: value.title.trim(), caption: value.caption.trim(), placeName: value.placeName.trim(), albumIds: [...value.albumIds].sort(), media: value.media.map((item) => item.id) });
  return comparable(initial) !== comparable(draft);
}

/** `<albumId>:<memoryId>`: adding a memory to an album twice is one row. */
export const albumLinkId = (albumId: string, memoryId: string) => `${albumId}:${memoryId}`;

/** What Save keeps of a picked file: its stored form and size (a video also its poster frame). */
export type KeptMedia = { uri: string; thumbUri: string | null; width: number | null; height: number | null };

/** What the saved memory had before this Save (empty for a new one). */
export type SavedMemoryParts = {
  media: readonly Pick<MemoryMediaRow, 'id' | 'position' | 'uri' | 'thumb_uri'>[];
  albumIds: readonly string[];
};

export type MemorySavePlan = {
  writes: RowWrite[];
  /** `memory_media` rows the owner took out. */
  removedMediaIds: string[];
  /** `album_memories` rows to remove (albums it was taken out of). */
  removedAlbumLinkIds: string[];
  /** Files no row will use once the save is done (removed photos and videos). */
  discardFiles: string[];
};

const textOrNull = (text: string) => text.trim() || null;

/**
 * The rows one Save writes: the memory itself, a row for each new photo or video (and only a position for a kept one
 * that moved, so the partner's own items keep who added them), album links by composite id, and what to remove.
 * `kept` holds the stored files of the picked (not yet saved) items; one missing is an error, never a row without a file.
 */
export function planMemorySave(memoryId: string, draft: MemoryDraft, kept: Readonly<Record<string, KeptMedia>>, saved: SavedMemoryParts): MemorySavePlan {
  const writes: RowWrite[] = [
    {
      table: 'memories',
      row: {
        id: memoryId,
        title: draft.title.trim(),
        caption: textOrNull(draft.caption),
        happened_on: draft.happenedOn,
        place_name: textOrNull(draft.placeName),
        lat: draft.lat,
        lng: draft.lng,
        who: draft.who,
        is_favorite: draft.isFavorite,
        milestone_id: draft.milestoneId,
        shared: flagOf(draft.shared),
      },
    },
  ];

  const savedById = new Map(saved.media.map((item) => [item.id, item]));
  draft.media.forEach((item, position) => {
    const before = savedById.get(item.id);
    if (before) {
      if (before.position !== position) writes.push({ table: 'memory_media', row: { id: item.id, position } });
      return;
    }
    const file = kept[item.id];
    if (!file) throw new Error(`No kept file for ${item.id}`);
    writes.push({
      table: 'memory_media',
      row: { id: item.id, memory_id: memoryId, kind: item.kind, uri: file.uri, thumb_uri: file.thumbUri, width: file.width ?? item.width, height: file.height ?? item.height, duration_ms: item.durationMs, position },
    });
  });

  const keptIds = new Set(draft.media.map((item) => item.id));
  const removed = saved.media.filter((item) => !keptIds.has(item.id));

  const albumsNow = new Set(draft.albumIds);
  const albumsBefore = new Set(saved.albumIds);
  for (const albumId of albumsNow) {
    if (!albumsBefore.has(albumId)) writes.push({ table: 'album_memories', row: { id: albumLinkId(albumId, memoryId), album_id: albumId, memory_id: memoryId } });
  }

  return {
    writes,
    removedMediaIds: removed.map((item) => item.id),
    removedAlbumLinkIds: [...albumsBefore].filter((albumId) => !albumsNow.has(albumId)).map((albumId) => albumLinkId(albumId, memoryId)),
    discardFiles: removed.flatMap((item) => [item.uri, item.thumb_uri].filter((uri): uri is string => !!uri)),
  };
}

/** Moves the item at `from` to `to` (the media list's reorder). */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

/** The media in the order of `keys` (the sortable list's drop); unknown keys are ignored, missing items keep their place at the end. */
export function reorderByKeys(media: readonly DraftMedia[], keys: readonly string[]): DraftMedia[] {
  const byId = new Map(media.map((item) => [item.id, item]));
  const ordered = keys.map((key) => byId.get(key)).filter((item): item is DraftMedia => !!item);
  const rest = media.filter((item) => !keys.includes(item.id));
  return [...ordered, ...rest];
}

/** What picked photos suggest for the form, with the place already named (the geocoder is async, so the caller does it). */
export type PhotoHints = {
  takenOn: string | null;
  lat: number | null;
  lng: number | null;
  placeName: string;
  spansDays: boolean;
  spansPlaces: boolean;
};

export type PhotoHintNote = 'filled' | 'differentDays' | 'differentPlaces';


/**
 * Fills the day and the place from the photos, but only where the owner hasn't spoken: a `locked` field is one the
 * owner edited or an earlier photo already filled, and a place that already has words (a plan's) is never replaced.
 * Coordinates are rounded to about 100 m before they are kept (a memory needs "where", not a doorstep).
 * `filled` says what this call set, so the caller can lock it; `note` says what to tell the owner.
 */
export function applyPhotoHints(
  draft: MemoryDraft,
  hints: PhotoHints,
  locked: { date: boolean; place: boolean },
  today: string,
): { draft: MemoryDraft; filled: { date: boolean; place: boolean }; note: PhotoHintNote | null } {
  const fillDate = !locked.date && !!hints.takenOn && hints.takenOn <= today && ISO_DAY.test(hints.takenOn);
  const located = hints.lat !== null && hints.lng !== null;
  // The photo's own GPS is kept whatever the place text says (owner, 2026-11-25): a typed or planned name is only a label, and the
  // map pins the coordinates. The first photo's place stays once a memory has one.
  const fillCoordinates = located && draft.lat === null;
  const fillPlace = !locked.place && located && draft.placeName.trim() === '';
  if (!fillDate && !fillCoordinates && !fillPlace) return { draft, filled: { date: false, place: false }, note: null };

  const next: MemoryDraft = {
    ...draft,
    ...(fillDate ? { happenedOn: hints.takenOn as string } : {}),
    ...(fillPlace ? { placeName: hints.placeName.slice(0, PLACE_MAX) } : {}),
    ...(fillCoordinates || fillPlace ? { lat: roundCoordinate(hints.lat as number), lng: roundCoordinate(hints.lng as number) } : {}),
  };
  // Only a day or a name the owner can see is worth a note; coordinates alone are saved quietly.
  const note: PhotoHintNote | null = fillDate && hints.spansDays ? 'differentDays' : fillPlace && hints.spansPlaces ? 'differentPlaces' : fillDate || fillPlace ? 'filled' : null;
  return { draft: next, filled: { date: fillDate, place: fillPlace }, note };
}

/** What the chips offer, from the point of view of the person holding the phone. */
export type WhoChoice = 'me' | 'partner' | 'both';

/** The stored value for a chip: `creator` is whoever added the memory, which is me only when `iAmCreator`. */
export function whoFromChoice(choice: WhoChoice, iAmCreator: boolean): MemoryWho {
  if (choice === 'both') return 'both';
  return (choice === 'me') === iAmCreator ? 'creator' : 'other';
}

/** The chip a stored value shows as on this phone (null when nobody was tagged). */
export function choiceFromWho(who: MemoryWho | null, iAmCreator: boolean): WhoChoice | null {
  if (!who) return null;
  if (who === 'both') return 'both';
  return (who === 'creator') === iAmCreator ? 'me' : 'partner';
}

/** "Mia", "Leo" or "Mia & Leo" for the detail line; null when a needed name isn't known (never guessed). */
export function whoNames(who: MemoryWho | null, creatorName: string | null, otherName: string | null): string | null {
  if (who === 'creator') return creatorName;
  if (who === 'other') return otherName;
  if (who === 'both') return creatorName && otherName ? `${creatorName} & ${otherName}` : null;
  return null;
}
