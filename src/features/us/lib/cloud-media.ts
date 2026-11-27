import { isSafeStoredPath } from './backup';

/**
 * Photos, videos and voice notes in the automatic iCloud backup. They are not embedded in the backup document (a video
 * would not fit in a text file, and one big file would be built in memory): each kept file is copied into the app's
 * iCloud container on its own, under `Media/<its stored path>`, once. Files are written once and never edited (a new
 * photo is a new file), so "copied already" is remembered per path. Pure rules; the files and iCloud are `api/cloud-media.ts`.
 */

/** `documents://memories/abc.jpg` → `memories/abc.jpg`, the path inside the container's Media folder; null for anything unsafe. */
export function cloudMediaPath(stored: string): string | null {
  return isSafeStoredPath(stored) ? stored.slice('documents://'.length) : null;
}

export const parseCopied = (raw: string | null): Set<string> => {
  try {
    const value: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
  } catch {
    return new Set();
  }
};

export const serializeCopied = (copied: ReadonlySet<string>): string => JSON.stringify([...copied]);

export type TransferResult = { done: string[]; failed: string[]; notTried: string[] };

/**
 * Runs `work` for each path in turn until `budgetMs` has passed (a long video library finishes over several launches,
 * not in one stuck backup). `work` resolves true when the file is handled and false when it should be tried again later;
 * a thrown error ends the run and is passed on (a full iCloud does not get better with the next file).
 */
export async function transferMedia(paths: readonly string[], work: (path: string) => Promise<boolean>, budgetMs: number, now: () => number = Date.now): Promise<TransferResult> {
  const result: TransferResult = { done: [], failed: [], notTried: [] };
  const deadline = now() + budgetMs;
  for (const [index, path] of paths.entries()) {
    if (now() >= deadline) {
      result.notTried = paths.slice(index);
      break;
    }
    if (await work(path)) result.done.push(path);
    else result.failed.push(path);
  }
  return result;
}
