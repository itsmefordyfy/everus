import type { MediaKind, MilestoneKind } from '@/db/schema';

/** The picture a memory shows in lists: its first item (lowest position). */
export type MemoryCover = {
  mediaId: string;
  kind: MediaKind;
  /** Stored form (`documents://…`) or null when this phone doesn't have the file yet. */
  uri: string | null;
  thumbUri: string | null;
  width: number | null;
  height: number | null;
  durationMs: number | null;
};

/** A memory as lists, the timeline, search and the scrapbook see it. */
export type MemorySummary = {
  id: string;
  title: string;
  caption: string | null;
  /** `YYYY-MM-DD`. */
  happenedOn: string;
  placeName: string | null;
  isFavorite: boolean;
  /** "Only me": not shared with the partner (shows a lock). */
  isPrivate: boolean;
  milestoneId: string | null;
  createdAt: string;
  cover: MemoryCover | null;
  photoCount: number;
  videoCount: number;
  /**
   * Who added it, as best the schema can say: there is no `created_by`, so this is the writer of the memory's oldest
   * photo or video (rewritten only when that item itself is edited), else the memory's own `updated_by`.
   */
  addedBy: string | null;
};

/** What the timeline needs of a milestone (a `milestones` row has it all). */
export type TimelineMilestone = {
  id: string;
  title: string;
  /** `YYYY-MM-DD`: the day it happened (a yearly one is marked once, on its own date). */
  date: string;
  kind: MilestoneKind;
};
