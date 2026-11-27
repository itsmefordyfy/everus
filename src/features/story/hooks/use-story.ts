import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useLocalMedia, useMyMemberId } from '@/features/couple';

import { readAlbumDetail, readAlbumSummaries, readMemoryDetail, readMemoryMap, readMemorySummaries, readPeople } from '../api/story-data';
import type { MemorySummary } from '../lib/types';

/**
 * The story's reads. Keys are the story's own (`queryKeys.memories('story')`…), so another feature reading the same
 * tables in another shape never shares a cache entry with these. Every write refetches them (`notifyDataChanged`).
 */

export function useMemorySummaries() {
  return useDbQuery(queryKeys.memories('story'), (db) => readMemorySummaries(db));
}

/** The newest memories (Home's "recent memories"). */
export function useRecentMemories(limit: number) {
  return useDbQuery(queryKeys.memories('story'), (db) => readMemorySummaries(db), { select: (memories: MemorySummary[]) => memories.slice(0, limit) });
}

/** The memory map's pins and counts (Plus). */
export function useMemoryMap() {
  return useDbQuery(queryKeys.memories('map'), (db) => readMemoryMap(db));
}

export function useAlbumSummaries() {
  return useDbQuery(queryKeys.albums, (db) => readAlbumSummaries(db));
}

export function useAlbumDetail(albumId: string) {
  return useDbQuery(queryKeys.album(albumId), (db) => readAlbumDetail(albumId, db));
}

export function useMemoryDetail(memoryId: string) {
  return useDbQuery(queryKeys.memory(memoryId), (db) => readMemoryDetail(memoryId, db));
}

export type StoryPerson = { id: string; name: string; photoUri: string | null };

/**
 * The two people, for "Added by" lines: names from the local `people` table (works solo and linked), photos fetched
 * once for both, not once per card.
 */
export function useStoryPeople(): { me: string; byId: ReadonlyMap<string, StoryPerson> } {
  const me = useMyMemberId();
  const people = useDbQuery(queryKeys.table('people', 'story'), (db) => readPeople(db)).data ?? [];
  const mine = people.find((person) => person.id === me);
  const partner = people.find((person) => person.id !== me);
  const myPhoto = useLocalMedia('people', mine?.photo || mine?.photo_remote_path ? mine.id : null, 'photo', mine?.photo ?? mine?.photo_remote_path);
  const partnerPhoto = useLocalMedia('people', partner?.photo || partner?.photo_remote_path ? partner.id : null, 'photo', partner?.photo ?? partner?.photo_remote_path);
  const byId = new Map<string, StoryPerson>();
  if (mine) byId.set(mine.id, { id: mine.id, name: mine.nickname?.trim() || mine.display_name, photoUri: myPhoto });
  if (partner) byId.set(partner.id, { id: partner.id, name: partner.nickname?.trim() || partner.display_name, photoUri: partnerPhoto });
  return { me, byId };
}
