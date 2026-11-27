import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { createVideoPlayer } from 'expo-video';

import { discardMedia, keepFile, keepPhoto } from '@/lib/media';

import type { DraftMedia, KeptMedia } from '../lib/memory-form';

/** Where the story keeps its files (Documents/memories). */
export const MEMORY_FOLDER = 'memories';

const POSTER_WIDTH = 1200;

const extensionOf = (uri: string) => /\.([A-Za-z0-9]{2,5})(?:[?#].*)?$/.exec(uri)?.[1]?.toLowerCase();

/**
 * A video's first frame as a kept JPEG (its `thumb_uri`), so lists, the timeline and the scrapbook have a picture for
 * it. Best effort: a video whose frame can't be read still saves, with the film placeholder instead.
 */
async function keepPoster(videoUri: string): Promise<string | null> {
  const player = createVideoPlayer(videoUri);
  try {
    const [frame] = await player.generateThumbnailsAsync(0, { maxWidth: POSTER_WIDTH });
    if (!frame) return null;
    const image = await ImageManipulator.manipulate(frame).renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    return (await keepPhoto(saved.uri, MEMORY_FOLDER)).stored;
  } catch {
    return null;
  } finally {
    player.release();
  }
}

/** Keeps one picked photo (shrunk to 1600 px) or video (as it is, with a poster frame) under Documents/memories. */
export async function keepDraftMedia(item: DraftMedia): Promise<KeptMedia> {
  if (item.kind === 'photo') {
    const kept = await keepPhoto(item.uri, MEMORY_FOLDER);
    return { uri: kept.stored, thumbUri: null, width: kept.width || item.width, height: kept.height || item.height };
  }
  const stored = keepFile(item.uri, MEMORY_FOLDER, extensionOf(item.uri) ?? 'mp4');
  const poster = await keepPoster(item.uri);
  return { uri: stored, thumbUri: poster, width: item.width, height: item.height };
}

/** Lets go of files kept for a form that was then thrown away (never saved into a row). */
export function discardKept(kept: Readonly<Record<string, KeptMedia>>): void {
  for (const file of Object.values(kept)) {
    discardMedia(file.uri);
    discardMedia(file.thumbUri);
  }
}
