/**
 * The one signal that this phone's data changed: local reads refetch, and sync, reminders and widgets
 * react. `origin` is 'sync' for rows the sync engine just pulled, so sync doesn't send them straight back.
 * Kept in lib, below the database and the store that call it.
 */
export type DataOrigin = 'local' | 'sync';

type Listener = (origin: DataOrigin) => void;

const listeners = new Set<Listener>();

export function notifyDataChanged(origin: DataOrigin = 'local'): void {
  for (const listener of listeners) listener(origin);
}

export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
