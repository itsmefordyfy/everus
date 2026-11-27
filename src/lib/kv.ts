import Storage from 'expo-sqlite/kv-store';

/**
 * Small values kept on this phone (the member id, persisted settings, sync cursors that aren't in the
 * database). Synchronous, so the first frame already has them.
 */
export function kvGet(key: string): string | null {
  return Storage.getItemSync(key);
}

export function kvSet(key: string, value: string): void {
  Storage.setItemSync(key, value);
}

export function kvRemove(key: string): void {
  Storage.removeItemSync(key);
}

/** A stored JSON value, or `fallback` when it's missing or unreadable. */
export function kvGetJson<T>(key: string, fallback: T): T {
  try {
    const raw = kvGet(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function kvSetJson(key: string, value: unknown): void {
  kvSet(key, JSON.stringify(value));
}
