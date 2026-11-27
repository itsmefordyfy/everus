import type { MemorySummary, TimelineMilestone } from './types';

/** Builders for the story's tests (never imported by the app). */
export function summary(id: string, happenedOn: string, extra: Partial<MemorySummary> = {}): MemorySummary {
  return {
    id,
    title: `Memory ${id}`,
    caption: null,
    happenedOn,
    placeName: null,
    isFavorite: false,
    isPrivate: false,
    milestoneId: null,
    createdAt: `${happenedOn}T12:00:00.000Z`,
    cover: { mediaId: `${id}-p1`, kind: 'photo', uri: `documents://memories/${id}.jpg`, thumbUri: null, width: 1600, height: 1200, durationMs: null },
    photoCount: 1,
    videoCount: 0,
    addedBy: 'me',
    ...extra,
  };
}

export function milestone(id: string, date: string, extra: Partial<TimelineMilestone> = {}): TimelineMilestone {
  return { id, title: `Milestone ${id}`, date, kind: 'custom', ...extra };
}
