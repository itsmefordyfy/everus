import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { mediaUri } from '@/lib/media';
import { toStored } from '@/lib/stored-uri';
import { supabase } from '@/lib/supabase';

import { MEDIA_BUCKET } from '../api/couple-api';
import { CoupleError, errorFromServer } from '../api/protocol';
import type { MediaDownloader, MediaUploader, MediaVariant } from './media';

/**
 * The real file work behind `media.ts`: files read and written with expo-file-system, the couple's
 * private bucket through Supabase Storage. Rows hold kept files as `documents://<folder>/<file>`
 * (`lib/stored-uri`, `lib/media`); photos were already shrunk to 1600 px when kept (`keepPhoto`), so the
 * main file goes up as it is and only the 400 px thumbnail is made here. Kept apart so the engine's
 * tests never load a native module.
 */

/** Files downloaded from the partner live under Documents/couple-media. */
export const COUPLE_MEDIA_FOLDER = 'couple-media';

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'heic', 'heif', 'webp']);
const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  heic: 'image/heic',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  caf: 'audio/x-caf',
  '3gp': 'audio/3gpp',
};
const THUMB_SIZE = 400;

/** A stored value (`documents://…`) as today's file URI. */
export const resolveStoredUri = (stored: string): string => mediaUri(stored) ?? stored;

const extensionOf = (uri: string) => /\.([A-Za-z0-9]{1,5})(?:[?#].*)?$/.exec(uri)?.[1]?.toLowerCase() ?? 'bin';

const storageError = (error: unknown, step: string): CoupleError => errorFromServer(error, step);

/** The 400 px thumbnail of a photo, in the cache folder. */
async function thumbnail(fileUri: string): Promise<string> {
  const context = ImageManipulator.manipulate(fileUri);
  let image = await context.renderAsync();
  if (image.width > THUMB_SIZE || image.height > THUMB_SIZE) {
    context.resize(image.width >= image.height ? { width: THUMB_SIZE } : { height: THUMB_SIZE });
    image = await context.renderAsync();
  }
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return saved.uri;
}

/** The variant a file goes up as (a thumbnail is always a JPEG). */
const isThumb = (variant: MediaVariant) => variant === 'thumb';

export const nativeMediaUploader: MediaUploader = {
  async upload({ uri, basePath, variant }) {
    if (!supabase) throw new CoupleError('not_configured');
    const source = new File(resolveStoredUri(uri));
    if (!source.exists) return null;
    const extension = extensionOf(uri);
    // A thumbnail can only be made from a photo.
    if (isThumb(variant) && !IMAGE_EXTENSIONS.has(extension)) return null;
    let temporary: string | null = null;
    try {
      const fileUri = isThumb(variant) ? (temporary = await thumbnail(source.uri)) : source.uri;
      const finalExtension = isThumb(variant) ? 'jpg' : extension === 'jpeg' ? 'jpg' : extension;
      const path = `${basePath}.${finalExtension}`;
      // Whole-file read: videos are at most 60 s and the bucket caps a file at 50 MB.
      const bytes = await new File(fileUri).bytes();
      const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, bytes, { contentType: CONTENT_TYPES[finalExtension] ?? 'application/octet-stream', upsert: true });
      if (error) throw storageError(error, 'storage_upload');
      return path;
    } catch (error) {
      throw error instanceof CoupleError ? error : storageError(error, 'storage_upload');
    } finally {
      if (temporary) {
        try {
          new File(temporary).delete();
        } catch {
          // A leftover in the cache folder; the system clears it.
        }
      }
    }
  },
};

export const nativeMediaDownloader: MediaDownloader = {
  exists: (stored) => {
    try {
      return new File(resolveStoredUri(stored)).exists;
    } catch {
      return false;
    }
  },
  resolve: resolveStoredUri,
  async download(path, name) {
    if (!supabase) throw new CoupleError('not_configured');
    const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(path, 60);
    if (error || !data?.signedUrl) throw storageError(error ?? new Error('no_signed_url'), 'storage_download');
    const directory = new Directory(Paths.document, COUPLE_MEDIA_FOLDER);
    if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
    const saved = await File.downloadFileAsync(data.signedUrl, new File(directory, name), { idempotent: true });
    return toStored(saved.uri, Paths.document.uri);
  },
};
