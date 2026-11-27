import { usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';

/**
 * The way out of a form, as every form here does it: a blocked leave (the X, a swipe down, Android's back) with unsaved
 * changes asks first; once saved or discarded, `finish(action)` runs the exit after the guard is off (a navigation in the
 * same tick is still blocked).
 */
export function useFormExit(dirty: boolean) {
  // Asking whether to discard: the blocked way out, run if they say yes.
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  const [exit, setExit] = useState<null | (() => void)>(null);
  usePreventRemove(dirty && exit === null, ({ repeat }) => setLeaving(() => repeat));
  useEffect(() => {
    exit?.();
  }, [exit]);
  return {
    asking: leaving !== null,
    finish: (action: () => void) => setExit(() => action),
    keepEditing: () => setLeaving(null),
    discard: () => {
      setExit(() => leaving);
      setLeaving(null);
    },
  };
}
