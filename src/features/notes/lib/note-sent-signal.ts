import { useSyncExternalStore } from 'react';

/**
 * "Love note sent", shown over the screen beneath the composer once its sheet has closed (owner, 2026-11-23: "when sent,
 * the new note sheet should hide and this modal show"). Kept outside React state, like the Pro celebration, so the
 * composer can ask for it as it leaves; one `NoteSentHost` at the root shows it.
 */
export type NoteSent = { partnerName: string; notified: boolean };

let current: NoteSent | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};

/** How long the composer's sheet takes to slide away; iOS drops a modal presented while a sheet is still closing. */
const SHEET_CLOSE_MS = 600;

/** Shows it once the sheet that closed at `closedAt` is gone (at once if that was long enough ago). */
export function showNoteSentAfterClose(sent: NoteSent, closedAt: number = Date.now()): void {
  setTimeout(
    () => {
      current = sent;
      emit();
    },
    Math.max(0, SHEET_CLOSE_MS - (Date.now() - closedAt)),
  );
}

export function endNoteSent(): void {
  current = null;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useNoteSent(): NoteSent | null {
  return useSyncExternalStore(subscribe, () => current);
}
