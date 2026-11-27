import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { newId } from '@/lib/id';
import { NO_METADATA, readPhotoMetadata, type PhotoMetadata } from '@/lib/photo-metadata';
import { isStored, resolveStored, toStored } from '@/lib/stored-uri';

/**
 * Picking and keeping the couple's photos, videos and voice notes. Every kept file lives under Documents/<folder>
 * and rows store its `documents://` form (lib/stored-uri), never a full path. Photos are shrunk once, when kept
 * (1600 px wide JPEG: sharp on any phone, a few hundred KB); the sync engine uploads what rows point at.
 */

const MAX_WIDTH = 1600;
const COMPRESS = 0.8;
/** The plan's video limit for a memory. */
export const MAX_VIDEO_SECONDS = 60;

export type PickedMedia = {
  uri: string;
  kind: 'photo' | 'video';
  width?: number;
  height?: number;
  durationMs?: number;
  /** The day and place the photo's EXIF names; only read when the caller asks (`metadata: true`), and only for photos. */
  metadata?: PhotoMetadata;
};

/** Asks for the camera first, so a screen can say why nothing opened. */
export async function cameraAllowed(): Promise<boolean> {
  return (await ImagePicker.requestCameraPermissionsAsync()).granted;
}

/**
 * Opens the camera or the system photo library at once and returns what was chosen (temporary URIs), or null on
 * cancel or a refused camera. Never `allowsEditing`: on iOS it swaps the instant system picker for the legacy one.
 */
export async function pickMedia(
  source: 'camera' | 'library',
  { multiple = false, videos = false, limit, metadata = false }: { multiple?: boolean; videos?: boolean; limit?: number; metadata?: boolean } = {},
): Promise<PickedMedia[] | null> {
  const mediaTypes: ImagePicker.MediaType[] = videos ? ['images', 'videos'] : ['images'];
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    if (!(await cameraAllowed())) return null;
    result = await ImagePicker.launchCameraAsync({ mediaTypes, quality: 0.8, videoMaxDuration: MAX_VIDEO_SECONDS, exif: metadata });
  } else {
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes,
      quality: 1,
      allowsMultipleSelection: multiple,
      selectionLimit: limit,
      videoMaxDuration: MAX_VIDEO_SECONDS,
      exif: metadata,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    });
  }
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets.map((asset) => ({
    uri: asset.uri,
    kind: asset.type === 'video' ? 'video' : 'photo',
    width: asset.width,
    height: asset.height,
    durationMs: asset.duration ?? undefined,
    // Read here and the raw EXIF dropped: it also carries the device and camera settings, which nothing here needs.
    ...(metadata ? { metadata: asset.type === 'video' ? NO_METADATA : readPhotoMetadata(asset.exif) } : {}),
  }));
}

function folderOf(name: string): Directory {
  const directory = new Directory(Paths.document, name);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

/** Shrinks a photo and keeps it under Documents/<folder>; returns the stored form and the kept size. */
export async function keepPhoto(uri: string, folder: string): Promise<{ stored: string; width: number; height: number }> {
  if (isStored(uri)) return { stored: uri, width: 0, height: 0 };
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const image = original.width > MAX_WIDTH ? await ImageManipulator.manipulate(original).resize({ width: MAX_WIDTH, height: null }).renderAsync() : original;
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: COMPRESS });
  const destination = new File(folderOf(folder), `${newId()}.jpg`);
  new File(saved.uri).copy(destination);
  return { stored: toStored(destination.uri, Paths.document.uri), width: saved.width, height: saved.height };
}

/** Keeps a video or a voice note as it is (no re-encoding) under Documents/<folder>; returns the stored form. */
export function keepFile(uri: string, folder: string, extension: string): string {
  if (isStored(uri)) return uri;
  const destination = new File(folderOf(folder), `${newId()}.${extension.replace(/^\./, '')}`);
  new File(uri).copy(destination);
  return toStored(destination.uri, Paths.document.uri);
}

/** The URI to show or play a stored file from (null when nothing is stored). */
export function mediaUri(stored: string | null | undefined): string | null {
  return resolveStored(stored, Paths.document.uri);
}

/** Deletes a kept file when its row is removed or replaced; anything not under Documents is left alone. */
export function discardMedia(stored: string | null | undefined): void {
  if (!isStored(stored)) return;
  try {
    const file = new File(resolveStored(stored, Paths.document.uri)!);
    if (file.exists) file.delete();
  } catch {
    // A file that can't be removed only takes space; the row is gone either way.
  }
}
