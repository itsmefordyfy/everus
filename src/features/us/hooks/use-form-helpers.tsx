import { router, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { discardMedia, keepPhoto, pickMedia } from '@/lib/media';

import { US_STRINGS } from '../strings';

/**
 * Asks before leaving a form with unsaved changes (back, swipe, Android back). Returns the dialog to render and
 * `leave()`, which closes the screen without asking (after a successful save).
 */
export function useDiscardGuard(dirty: boolean): { dialog: ReactNode; leave: () => void } {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [allowed, setAllowed] = useState(false);
  usePreventRemove(dirty && !allowed, ({ repeat }) => setPending(() => repeat));
  const dialog = (
    <ConfirmationDialog
      visible={pending !== null}
      title={US_STRINGS.dirty.title}
      message={US_STRINGS.dirty.message}
      confirmLabel={US_STRINGS.dirty.discard}
      cancelLabel={US_STRINGS.dirty.keep}
      destructive
      onConfirm={() => {
        const repeat = pending;
        setPending(null);
        setAllowed(true);
        // Once the guard has dropped (next render), the blocked back or swipe goes ahead.
        setTimeout(() => repeat?.(), 0);
      }}
      onCancel={() => setPending(null)}
    />
  );
  const leave = () => {
    setAllowed(true);
    // The guard drops on the next render; leaving on the next tick lets it go first.
    setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/us')), 0);
  };
  return { dialog, leave };
}

/**
 * A photo chosen in a form before Save: kept at once (shrunk, under Documents/<folder>), so the preview is the real
 * file. Files chosen but not saved are removed when the form closes; on Save, the replaced original is removed.
 */
export function usePhotoDraft(original: string | null | undefined, folder: string) {
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const kept = useRef<string[]>([]);
  const saved = useRef(false);
  const current = photo === undefined ? (original ?? null) : photo;

  useEffect(
    () => () => {
      if (!saved.current) kept.current.forEach(discardMedia);
    },
    [],
  );

  const choose = async (source: 'library' | 'camera' = 'library'): Promise<boolean> => {
    const picked = await pickMedia(source);
    if (!picked?.[0]) return true;
    try {
      const { stored } = await keepPhoto(picked[0].uri, folder);
      kept.current.push(stored);
      setPhoto(stored);
      return true;
    } catch {
      return false;
    }
  };

  /** After the row was saved: the old file and any other unsaved picks go. */
  const commit = () => {
    saved.current = true;
    for (const file of kept.current) if (file !== current) discardMedia(file);
    if (original && original !== current) discardMedia(original);
  };

  return { photo: current, changed: photo !== undefined && photo !== (original ?? null), choose, remove: () => setPhoto(null), commit };
}
