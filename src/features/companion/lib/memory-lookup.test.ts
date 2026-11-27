import { describe, expect, test } from '@jest/globals';

import type { MemorySummary } from '@/features/story';

import { decodeLookup, encodeLookup, isLookupRequest, lookupMemories, parseLookup } from './memory-lookup';

const NOW = new Date(2026, 10, 23);

const memory = (id: string, happenedOn: string, extra: Partial<MemorySummary> = {}): MemorySummary => ({
  id,
  title: id,
  caption: null,
  happenedOn,
  placeName: null,
  isFavorite: false,
  isPrivate: false,
  milestoneId: null,
  createdAt: `${happenedOn}T10:00:00.000Z`,
  cover: null,
  photoCount: 1,
  videoCount: 0,
  addedBy: null,
  ...extra,
});

describe('isLookupRequest', () => {
  test.each(['can you pull up some photos from Boracay last year', 'show me our pictures from Cebu', 'Do we have any videos of the beach?', 'find the memory of our first date'])('yes: %s', (text) => {
    expect(isLookupRequest(text)).toBe(true);
  });
  test.each(['we had a fight last night', 'what should we do this weekend', 'show me how to apologize', 'I feel ignored'])('no: %s', (text) => {
    expect(isLookupRequest(text)).toBe(false);
  });
});

describe('parseLookup', () => {
  test('place and last year', () => {
    expect(parseLookup('can you pull up some photos from Boracay last year', NOW)).toEqual({ query: 'boracay', year: 2025, month: null, photos: true, videos: false });
  });
  test('an explicit year and a month', () => {
    expect(parseLookup('show me our videos from Cebu in December 2024', NOW)).toEqual({ query: 'cebu', year: 2024, month: 12, photos: false, videos: true });
  });
  test('no place: every memory', () => {
    expect(parseLookup('show me our photos', NOW).query).toBe('');
  });
});

describe('lookupMemories', () => {
  const all = [
    memory('boracay-a', '2025-03-10', { placeName: 'Boracay', title: 'Beach days' }),
    memory('boracay-b', '2024-03-10', { placeName: 'Boracay' }),
    memory('cebu', '2025-05-01', { placeName: 'Cebu', photoCount: 0, videoCount: 2 }),
  ];
  test('filters by place and year, newest first', () => {
    expect(lookupMemories(all, parseLookup('photos from Boracay last year', NOW)).map((m) => m.id)).toEqual(['boracay-a']);
    expect(lookupMemories(all, parseLookup('photos from Boracay', NOW)).map((m) => m.id)).toEqual(['boracay-a', 'boracay-b']);
  });
  test('photos need photos, videos need videos', () => {
    expect(lookupMemories(all, parseLookup('show me photos from Cebu', NOW))).toEqual([]);
    expect(lookupMemories(all, parseLookup('show me videos from Cebu', NOW)).map((m) => m.id)).toEqual(['cebu']);
  });
  test('some of the words match when none has them all', () => {
    expect(lookupMemories(all, parseLookup('photos from Boracay sunset', NOW)).map((m) => m.id)).toEqual(['boracay-a', 'boracay-b']);
  });
});

describe('stored lookups', () => {
  test('round trip, and anything else is not a lookup', () => {
    const lookup = parseLookup('photos from Boracay last year', NOW);
    expect(decodeLookup(encodeLookup(lookup))).toEqual(lookup);
    expect(decodeLookup('{"v":1,"mode":"chat"}')).toBeNull();
    expect(decodeLookup('nope')).toBeNull();
  });
});
