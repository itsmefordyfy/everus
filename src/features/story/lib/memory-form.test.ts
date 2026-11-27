import { describe, expect, test } from '@jest/globals';

import { albumLinkId, applyPhotoHints, choiceFromWho, draftFromMemory, emptyDraft, isDraftDirty, moveItem, planMemorySave, reorderByKeys, validateMemoryDraft, whoFromChoice, whoNames, type DraftMedia, type MemoryDraft } from './memory-form';

const TODAY = '2026-11-22';

const picked = (id: string, kind: DraftMedia['kind'] = 'photo'): DraftMedia => ({ id, kind, uri: `file:///tmp/${id}`, thumbUri: null, width: 3000, height: 2000, durationMs: kind === 'video' ? 12000 : null, saved: false });
const savedItem = (id: string): DraftMedia => ({ ...picked(id), uri: `documents://memories/${id}.jpg`, saved: true });

const draft = (extra: Partial<MemoryDraft> = {}): MemoryDraft => ({ ...emptyDraft(TODAY), title: 'Beach day', ...extra });

describe('validateMemoryDraft', () => {
  test('needs a title, a real day not in the future, and sensible lengths', () => {
    expect(validateMemoryDraft(draft({ title: '   ' }), TODAY)).toEqual({ title: 'required' });
    expect(validateMemoryDraft(draft({ title: 'x'.repeat(121) }), TODAY)).toEqual({ title: 'tooLong' });
    expect(validateMemoryDraft(draft({ happenedOn: '2026-11-23' }), TODAY)).toEqual({ happenedOn: 'future' });
    expect(validateMemoryDraft(draft({ happenedOn: 'soon' }), TODAY)).toEqual({ happenedOn: 'invalid' });
    expect(validateMemoryDraft(draft({ caption: 'x'.repeat(2001) }), TODAY)).toEqual({ caption: 'tooLong' });
    expect(validateMemoryDraft(draft(), TODAY)).toEqual({});
  });

  test('a memory of only words is fine (photos are optional)', () => {
    expect(validateMemoryDraft(draft({ media: [] }), TODAY)).toEqual({});
  });
});

describe('planMemorySave for a new memory', () => {
  test('writes the memory, each picked item at its position and the album links', () => {
    const plan = planMemorySave(
      'mem',
      draft({ caption: '  Sunset  ', placeName: ' ', isFavorite: true, albumIds: ['trips', 'summer'], milestoneId: 'm1', media: [picked('a'), picked('b', 'video')] }),
      {
        a: { uri: 'documents://memories/a.jpg', thumbUri: null, width: 1600, height: 1067 },
        b: { uri: 'documents://memories/b.mov', thumbUri: 'documents://memories/b-poster.jpg', width: null, height: null },
      },
      { media: [], albumIds: [] },
    );
    expect(plan.writes).toEqual([
      { table: 'memories', row: { id: 'mem', title: 'Beach day', caption: 'Sunset', happened_on: TODAY, place_name: null, lat: null, lng: null, who: null, is_favorite: true, milestone_id: 'm1', shared: 1 } },
      { table: 'memory_media', row: { id: 'a', memory_id: 'mem', kind: 'photo', uri: 'documents://memories/a.jpg', thumb_uri: null, width: 1600, height: 1067, duration_ms: null, position: 0 } },
      { table: 'memory_media', row: { id: 'b', memory_id: 'mem', kind: 'video', uri: 'documents://memories/b.mov', thumb_uri: 'documents://memories/b-poster.jpg', width: 3000, height: 2000, duration_ms: 12000, position: 1 } },
      { table: 'album_memories', row: { id: 'trips:mem', album_id: 'trips', memory_id: 'mem' } },
      { table: 'album_memories', row: { id: 'summer:mem', album_id: 'summer', memory_id: 'mem' } },
    ]);
    expect(plan).toMatchObject({ removedMediaIds: [], removedAlbumLinkIds: [], discardFiles: [] });
  });

  test('refuses to write a picked item whose file was not kept', () => {
    expect(() => planMemorySave('mem', draft({ media: [picked('a')] }), {}, { media: [], albumIds: [] })).toThrow();
  });

  test('is the same plan when Save is tapped again (same ids, nothing duplicated)', () => {
    const input = draft({ albumIds: ['trips'], media: [picked('a')] });
    const kept = { a: { uri: 'documents://memories/a.jpg', thumbUri: null, width: 1600, height: 1067 } };
    expect(planMemorySave('mem', input, kept, { media: [], albumIds: [] })).toEqual(planMemorySave('mem', input, kept, { media: [], albumIds: [] }));
  });
});

describe('planMemorySave for an edit', () => {
  const before = {
    media: [
      { id: 'a', position: 0, uri: 'documents://memories/a.jpg', thumb_uri: 'documents://memories/a-thumb.jpg' },
      { id: 'b', position: 1, uri: 'documents://memories/b.jpg', thumb_uri: null },
      { id: 'c', position: 2, uri: 'documents://memories/c.jpg', thumb_uri: null },
    ],
    albumIds: ['trips', 'summer'],
  };

  test('moves kept items by position only, adds new ones, removes the rest with their files', () => {
    const plan = planMemorySave('mem', draft({ albumIds: ['summer', 'family'], media: [savedItem('c'), savedItem('b'), picked('d')] }), { d: { uri: 'documents://memories/d.jpg', thumbUri: null, width: 800, height: 600 } }, before);
    expect(plan.writes.slice(1)).toEqual([
      { table: 'memory_media', row: { id: 'c', position: 0 } },
      { table: 'memory_media', row: { id: 'd', memory_id: 'mem', kind: 'photo', uri: 'documents://memories/d.jpg', thumb_uri: null, width: 800, height: 600, duration_ms: null, position: 2 } },
      { table: 'album_memories', row: { id: albumLinkId('family', 'mem'), album_id: 'family', memory_id: 'mem' } },
    ]);
    expect(plan.removedMediaIds).toEqual(['a']);
    expect(plan.removedAlbumLinkIds).toEqual(['trips:mem']);
    expect(plan.discardFiles).toEqual(['documents://memories/a.jpg', 'documents://memories/a-thumb.jpg']);
  });

  test('an unchanged item writes nothing for it', () => {
    const plan = planMemorySave('mem', draft({ albumIds: ['trips', 'summer'], media: [savedItem('a'), savedItem('b'), savedItem('c')] }), {}, before);
    expect(plan.writes.map((write) => write.table)).toEqual(['memories']);
  });
});

describe('Shared / Only me', () => {
  test('a new memory is shared, and the choice is written on the row', () => {
    expect(emptyDraft(TODAY).shared).toBe(true);
    const row = (shared: boolean) => planMemorySave('mem', draft({ shared }), {}, { media: [], albumIds: [] }).writes[0].row;
    expect(row(false)).toMatchObject({ shared: 0 });
    expect(row(true)).toMatchObject({ shared: 1 });
  });
});

describe('the form draft', () => {
  test('starts from a saved memory with its media in order', () => {
    const memory = { id: 'mem', title: 'T', caption: null, happened_on: '2026-01-02', place_name: 'Paris', lat: null, lng: null, who: null, is_favorite: 1 as const, milestone_id: null, created_by: null, shared: 1 as const, created_at: '', updated_at: '', updated_by: null, deleted_at: null };
    const row = (id: string, position: number) => ({ id, memory_id: 'mem', kind: 'photo' as const, uri: `documents://${id}`, remote_path: null, thumb_uri: null, thumb_remote_path: null, width: 1, height: 1, duration_ms: null, position, created_at: '', updated_at: '', updated_by: null, deleted_at: null });
    const result = draftFromMemory(memory, [row('b', 1), row('a', 0)], ['trips']);
    expect(result).toMatchObject({ title: 'T', caption: '', placeName: 'Paris', isFavorite: true, albumIds: ['trips'] });
    expect(result.media.map((item) => [item.id, item.saved])).toEqual([
      ['a', true],
      ['b', true],
    ]);
  });

  test('is dirty only when something real changed', () => {
    const initial = draft({ albumIds: ['a', 'b'] });
    expect(isDraftDirty(initial, { ...initial, title: 'Beach day  ', albumIds: ['b', 'a'] })).toBe(false);
    expect(isDraftDirty(initial, { ...initial, caption: 'hello' })).toBe(true);
    expect(isDraftDirty(initial, { ...initial, media: [picked('x')] })).toBe(true);
  });

  test('reorders media', () => {
    const items = [picked('a'), picked('b'), picked('c')];
    expect(moveItem(items, 2, 0).map((item) => item.id)).toEqual(['c', 'a', 'b']);
    expect(reorderByKeys(items, ['b', 'c', 'a', 'zzz']).map((item) => item.id)).toEqual(['b', 'c', 'a']);
    expect(reorderByKeys(items, ['c']).map((item) => item.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('applyPhotoHints', () => {
  const hints = { takenOn: '2026-11-20', lat: 13.62184, lng: 123.19481, placeName: 'Naga City, Camarines Sur', spansDays: false, spansPlaces: false };
  const fresh = { date: false, place: false };

  test('fills the day and the place from the photos, with the coordinates kept to about a metre', () => {
    const result = applyPhotoHints(draft(), hints, fresh, TODAY);
    expect(result.draft).toMatchObject({ happenedOn: '2026-11-20', placeName: 'Naga City, Camarines Sur', lat: 13.62184, lng: 123.19481 });
    expect(result.filled).toEqual({ date: true, place: true });
    expect(result.note).toBe('filled');
  });

  test('never overwrites the day or the place name the owner already typed or picked, but still keeps the photo’s own coordinates', () => {
    const result = applyPhotoHints(draft({ happenedOn: '2026-10-01', placeName: 'Home' }), hints, { date: true, place: true }, TODAY);
    expect(result.draft).toMatchObject({ happenedOn: '2026-10-01', placeName: 'Home', lat: 13.62184, lng: 123.19481 });
    expect(result.filled).toEqual({ date: false, place: false });
    // Coordinates alone are saved quietly: nothing the owner can see changed, so there is no note.
    expect(result.note).toBeNull();
  });

  test('a typed place name is only a label: the photo’s coordinates are kept for the map', () => {
    const result = applyPhotoHints(draft({ placeName: 'Our spot' }), hints, fresh, TODAY);
    expect(result.draft).toMatchObject({ placeName: 'Our spot', lat: 13.62184, lng: 123.19481 });
  });

  test('a place the owner left empty but already filled from earlier photos is not replaced by later ones', () => {
    const result = applyPhotoHints(draft({ placeName: 'Naga City, Camarines Sur', lat: 13.622, lng: 123.195 }), { ...hints, placeName: 'Manila', lat: 14.6, lng: 120.98 }, { date: false, place: true }, TODAY);
    expect(result.draft.placeName).toBe('Naga City, Camarines Sur');
    expect(result.filled.place).toBe(false);
  });

  test('a day after today is never filled', () => {
    expect(applyPhotoHints(draft(), { ...hints, takenOn: '2026-12-25' }, fresh, TODAY).draft.happenedOn).toBe(TODAY);
  });

  test('keeps the coordinates even when the place could not be named', () => {
    const result = applyPhotoHints(draft(), { ...hints, placeName: '' }, fresh, TODAY);
    expect(result.draft).toMatchObject({ placeName: '', lat: 13.62184, lng: 123.19481 });
    expect(result.filled.place).toBe(true);
  });

  test('says when the photos disagree about the day or the place', () => {
    expect(applyPhotoHints(draft(), { ...hints, spansDays: true }, fresh, TODAY).note).toBe('differentDays');
    expect(applyPhotoHints(draft(), { ...hints, spansPlaces: true }, fresh, TODAY).note).toBe('differentPlaces');
  });

  test('nothing to suggest changes nothing', () => {
    const none = { takenOn: null, lat: null, lng: null, placeName: '', spansDays: false, spansPlaces: false };
    const start = draft();
    expect(applyPhotoHints(start, none, fresh, TODAY)).toEqual({ draft: start, filled: { date: false, place: false }, note: null });
  });
});

describe('who is in the photos', () => {
  test('is saved with the memory and read back into the form', () => {
    const plan = planMemorySave('mem', draft({ who: 'both', lat: 13.622, lng: 123.195, placeName: 'Naga City' }), {}, { media: [], albumIds: [] });
    expect(plan.writes[0]).toMatchObject({ table: 'memories', row: { who: 'both', lat: 13.622, lng: 123.195, place_name: 'Naga City' } });
  });

  test('a change of who makes the form dirty', () => {
    expect(isDraftDirty(draft(), draft({ who: 'other' }))).toBe(true);
  });
});

describe('who chips and names', () => {
  test('the chips are relative to the phone, the stored value to who added the memory', () => {
    // I added it: Me is the creator, my partner is the other.
    expect(whoFromChoice('me', true)).toBe('creator');
    expect(whoFromChoice('partner', true)).toBe('other');
    // My partner added it and I'm editing: Me is now the other.
    expect(whoFromChoice('me', false)).toBe('other');
    expect(whoFromChoice('partner', false)).toBe('creator');
    expect(whoFromChoice('both', true)).toBe('both');
    expect(whoFromChoice('both', false)).toBe('both');
  });

  test('reading it back gives the same chip on either phone', () => {
    for (const iAmCreator of [true, false]) {
      for (const choice of ['me', 'partner', 'both'] as const) {
        expect(choiceFromWho(whoFromChoice(choice, iAmCreator), iAmCreator)).toBe(choice);
      }
    }
    expect(choiceFromWho(null, true)).toBeNull();
  });

  test('the detail line names who is in the photos', () => {
    expect(whoNames('creator', 'Mia', 'Leo')).toBe('Mia');
    expect(whoNames('other', 'Mia', 'Leo')).toBe('Leo');
    expect(whoNames('both', 'Mia', 'Leo')).toBe('Mia & Leo');
    expect(whoNames(null, 'Mia', 'Leo')).toBeNull();
    // A name that isn't known yet (not linked) can't be shown, so the line is left out rather than guessed.
    expect(whoNames('other', 'Mia', null)).toBeNull();
    expect(whoNames('both', 'Mia', null)).toBeNull();
    expect(whoNames('creator', null, 'Leo')).toBeNull();
  });
});
