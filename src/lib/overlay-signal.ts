import { useEffect, useSyncExternalStore } from 'react';

/**
 * Whether a full-screen card (a letter or pulse from the partner, a dialog, a sheet of choices) is open over the app. Kept
 * outside React state: each overlay reports itself with `useReportOverlay`, and the one thing that must never open on top of
 * another (the rating question) reads `useOverlayShowing`.
 */
let open = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Counts this overlay as open for as long as `visible` is true. */
export function useReportOverlay(visible: boolean): void {
  useEffect(() => {
    if (!visible) return;
    open += 1;
    emit();
    return () => {
      open -= 1;
      emit();
    };
  }, [visible]);
}

/** True while any reporting overlay is open. */
export function useOverlayShowing(): boolean {
  return useSyncExternalStore(subscribe, () => open > 0);
}
