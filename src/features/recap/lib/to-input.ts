import type { RecapSource } from '../api/recap-data';
import type { RecapInput, RecapMemory } from './year-recap';

/** The story's memory summaries, as far as the recap needs them (`MemorySummary` fits). */
export type MemoryLike = {
  id: string;
  title: string;
  happenedOn: string;
  placeName: string | null;
  isFavorite: boolean;
  isPrivate: boolean;
  photoCount: number;
  videoCount: number;
  createdAt: string;
  cover: { mediaId: string; kind: 'photo' | 'video'; uri: string | null; thumbUri: string | null } | null;
};

/** Puts what was read into the builder's shape. `me` is this phone's member id (a note with no sender is mine, as in the letters box). */
export function toRecapInput(source: RecapSource, memories: readonly MemoryLike[], me: string): RecapInput {
  return {
    startDate: source.startDate,
    memories: memories.map(
      (memory): RecapMemory => ({
        id: memory.id,
        title: memory.title,
        happenedOn: memory.happenedOn,
        placeName: memory.placeName,
        isFavorite: memory.isFavorite,
        isPrivate: memory.isPrivate,
        photoCount: memory.photoCount,
        videoCount: memory.videoCount,
        createdAt: memory.createdAt,
        cover: memory.cover ? { mediaId: memory.cover.mediaId, kind: memory.cover.kind, uri: memory.cover.uri, thumbUri: memory.cover.thumbUri } : null,
      }),
    ),
    milestones: source.milestones.map((row) => ({ id: row.id, title: row.title, date: row.date, kind: row.kind, repeatsYearly: row.repeats_yearly === 1, isPrivate: row.shared === 0 })),
    notes: source.notes.map((row) => ({ kind: row.kind, sentByMe: (row.updated_by ?? me) === me, at: row.deliver_at ?? row.created_at })),
    answers: source.answers.map((row) => ({ gate: row.gate, memberId: row.member_id })),
  };
}
