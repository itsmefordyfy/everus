import type { AlbumMemoryRow, AlbumRow, MemoryMediaRow, MemoryRow } from '@/db/schema';

import { isPrivate } from '@/lib/sharing';
import type { MemoryCover, MemorySummary } from './types';

/** The media columns the summaries need (a lighter read than whole rows). */
export type MediaForSummary = Pick<MemoryMediaRow, 'id' | 'memory_id' | 'kind' | 'uri' | 'thumb_uri' | 'width' | 'height' | 'duration_ms' | 'position' | 'created_at' | 'updated_by'>;

const byPosition = (a: MediaForSummary, b: MediaForSummary) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);

export function coverOf(media: MediaForSummary): MemoryCover {
  return { mediaId: media.id, kind: media.kind, uri: media.uri, thumbUri: media.thumb_uri, width: media.width, height: media.height, durationMs: media.duration_ms };
}

/**
 * Live memories and their live media → summaries, newest first (day, then the later added). Media of a memory that
 * isn't in `memories` (deleted) is ignored.
 */
export function summarizeMemories(memories: readonly MemoryRow[], media: readonly MediaForSummary[]): MemorySummary[] {
  const mediaOf = new Map<string, MediaForSummary[]>();
  for (const item of media) {
    const list = mediaOf.get(item.memory_id);
    if (list) list.push(item);
    else mediaOf.set(item.memory_id, [item]);
  }
  return memories
    .map((memory) => {
      const items = [...(mediaOf.get(memory.id) ?? [])].sort(byPosition);
      const oldest = [...items].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
      return {
        id: memory.id,
        title: memory.title,
        caption: memory.caption,
        happenedOn: memory.happened_on,
        placeName: memory.place_name,
        isFavorite: memory.is_favorite === 1,
        isPrivate: isPrivate(memory),
        milestoneId: memory.milestone_id,
        createdAt: memory.created_at,
        cover: items[0] ? coverOf(items[0]) : null,
        photoCount: items.filter((item) => item.kind === 'photo').length,
        videoCount: items.filter((item) => item.kind === 'video').length,
        // The creator (migration v2); a row from an older app falls back to the first photo's or the last editor.
        addedBy: memory.created_by ?? oldest?.updated_by ?? memory.updated_by,
      };
    })
    .sort(newestFirst);
}

export function newestFirst(a: Pick<MemorySummary, 'happenedOn' | 'createdAt' | 'id'>, b: Pick<MemorySummary, 'happenedOn' | 'createdAt' | 'id'>): number {
  return b.happenedOn.localeCompare(a.happenedOn) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
}

export type AlbumSummary = {
  id: string;
  title: string;
  position: number;
  /** Live memories in it, newest first. */
  memoryIds: string[];
  count: number;
  /** The cover's memory: the chosen cover while it's still in the album and has a picture, else its newest with one. */
  coverMemoryId: string | null;
  cover: MemoryCover | null;
  /** "Only me": not shared with the partner (shows a lock). */
  isPrivate: boolean;
  /** Who made it (only they may change who sees it); null for an older row. */
  createdBy: string | null;
};

/** Albums in their order with their live memories and cover. Links to memories that are gone are left out. */
export function summarizeAlbums(albums: readonly AlbumRow[], links: readonly Pick<AlbumMemoryRow, 'album_id' | 'memory_id'>[], memories: readonly MemorySummary[]): AlbumSummary[] {
  const memoryById = new Map(memories.map((memory) => [memory.id, memory]));
  return [...albums]
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
    .map((album) => {
      const inAlbum = [...new Set(links.filter((link) => link.album_id === album.id).map((link) => link.memory_id))]
        .map((id) => memoryById.get(id))
        .filter((memory): memory is MemorySummary => !!memory)
        .sort(newestFirst);
      const chosen = album.cover_memory_id ? inAlbum.find((memory) => memory.id === album.cover_memory_id && memory.cover) : undefined;
      const coverMemory = chosen ?? inAlbum.find((memory) => memory.cover);
      return {
        id: album.id,
        title: album.title,
        position: album.position,
        memoryIds: inAlbum.map((memory) => memory.id),
        count: inAlbum.length,
        coverMemoryId: coverMemory?.id ?? null,
        cover: coverMemory?.cover ?? null,
        isPrivate: isPrivate(album),
        createdBy: album.created_by ?? album.updated_by ?? null,
      };
    });
}

/** Positions for albums in the order given (0, 1, 2…), only for those whose position changes. */
export function reorderedPositions(orderedIds: readonly string[], current: readonly Pick<AlbumRow, 'id' | 'position'>[]): { id: string; position: number }[] {
  const now = new Map(current.map((album) => [album.id, album.position]));
  return orderedIds.flatMap((id, position) => (now.get(id) === position ? [] : [{ id, position }]));
}

/** Where a new album goes: after every other. */
export function nextAlbumPosition(albums: readonly Pick<AlbumRow, 'position'>[]): number {
  return albums.reduce((max, album) => Math.max(max, album.position + 1), 0);
}
