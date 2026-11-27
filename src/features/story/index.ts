/**
 * Our Story: memories, the timeline with milestone markers, albums, favorites, search and the scrapbook PDF. Other
 * features import only from here (Home: `MemoryCard`, `MemoryTimeline`, `useRecentMemories`).
 */
export { StoryScreen } from './components/story-screen';
export { MemoryDetailScreen, type MemoryDetailScreenProps } from './components/memory-detail-screen';
export { NewMemoryScreen, EditMemoryScreen, type NewMemoryScreenProps, type CaptionHelperSlot } from './components/memory-form-screen';
export { AlbumsManageScreen } from './components/albums-manage-screen';
export { AlbumScreen, type AlbumScreenProps } from './components/album-screen';
export { ScrapbookScreen } from './components/scrapbook-screen';
export { MemoryMapScreen } from './components/memory-map-screen';

export { MemoryCard, type MemoryCardProps } from './components/memory-card';
export { MemoryTimeline, type MemoryTimelineProps } from './components/memory-timeline';
export { MemoryPicture, type MemoryPictureProps } from './components/memory-picture';

export { useMemorySummaries, useRecentMemories, useAlbumSummaries, useStoryPeople, type StoryPerson } from './hooks/use-story';
export { buildTimeline, type TimelineRow } from './lib/timeline';
export type { MemorySummary, MemoryCover, TimelineMilestone } from './lib/types';
export type { AlbumSummary } from './lib/summaries';

export { storyStackScreens, SHEET_PRESENTATION } from './navigation';

/**
 * Where EverUs Plus gates the story (spec "Free: memories up to 50, photos only, 4 per memory; Plus: unlimited
 * memories, video, albums, scrapbook PDF"). Each surface is wired to `features/subscription` (Task 11). Over-limit
 * memories stay readable whatever the plan.
 */
export const PLUS_SURFACES = [
  // Videos: `pickMedia(..., { videos: true })` in components/memory-form-screen.tsx `addMedia`; Free picks photos only (pass `videos: false`).
  { key: 'story.videos', where: 'components/memory-form-screen.tsx#addMedia', what: 'Adding videos to a memory' },
  // More than 4 photos per memory: the same `addMedia` (cap the picker `limit` and the draft's media count at 4 on Free).
  { key: 'story.photosPerMemory', where: 'components/memory-form-screen.tsx#addMedia', what: 'More than 4 photos or videos in one memory' },
  // More than 50 memories: the Add memory buttons (components/story-screen.tsx `addMemory`, album-screen empty state) and NewMemoryScreen itself.
  { key: 'story.memories', where: 'components/story-screen.tsx#addMemory, components/memory-form-screen.tsx#NewMemoryScreen', what: 'A 51st memory' },
  // Albums: the Albums view and grid (story-screen.tsx view 'albums'), AlbumsManageScreen, AlbumScreen, the form's Albums section and New album.
  { key: 'story.albums', where: 'components/story-screen.tsx (Albums segment), albums-manage-screen.tsx, album-screen.tsx, memory-form-screen.tsx (Albums section)', what: 'Album collections' },
  // Scrapbook PDF: the book-open button in the Story header and ScrapbookScreen (`/scrapbook`).
  { key: 'story.scrapbook', where: 'components/story-screen.tsx (book-open header button), components/scrapbook-screen.tsx', what: 'Scrapbook PDF export' },
  // Memory map: the map-pin button in the Story header and MemoryMapScreen (`/memory/map`, behind `PlusGate`).
  { key: 'story.memoryMap', where: 'components/story-screen.tsx (map-pin header button), components/memory-map-screen.tsx', what: 'The memory map' },
] as const;
