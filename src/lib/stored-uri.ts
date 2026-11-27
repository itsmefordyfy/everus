/**
 * Rows never store a full file path for a kept file: iOS moves the app's container on every reinstall or update, and
 * `file:///…/Application/<id>/Documents/x.jpg` would then point at a folder that's gone. They store
 * `documents://<folder>/<file>` instead, resolved against today's Documents folder when read. Anything else (a remote
 * https URL, a bundled asset) passes through unchanged.
 */

export const STORED_PREFIX = 'documents://';

const withSlash = (uri: string) => (uri.endsWith('/') ? uri : `${uri}/`);

/** The stored form of a file under the Documents folder; a path outside it is returned as it is. */
export function toStored(fileUri: string, documentsUri: string): string {
  const documents = withSlash(documentsUri);
  return fileUri.startsWith(documents) ? STORED_PREFIX + fileUri.slice(documents.length) : fileUri;
}

/** The file URI to read a stored value from today; null for nothing stored. */
export function resolveStored(stored: string | null | undefined, documentsUri: string): string | null {
  if (!stored) return null;
  return stored.startsWith(STORED_PREFIX) ? withSlash(documentsUri) + stored.slice(STORED_PREFIX.length) : stored;
}

export const isStored = (value: string | null | undefined): value is string => !!value && value.startsWith(STORED_PREFIX);
