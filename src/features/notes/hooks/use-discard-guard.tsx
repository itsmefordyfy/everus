import { useNavigation, usePreventRemove } from 'expo-router';
import { useState, type ReactNode } from 'react';

import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';

type LeaveAction = Parameters<NonNullable<Parameters<typeof usePreventRemove>[1]>>[0]['data']['action'];

export type DiscardGuardText = { title: string; message: string; discard: string; keep: string };

/**
 * Asks before a form with unsaved words is closed (back, swipe, Android back). Pass `active` false once the save has
 * succeeded so the form can close itself. Returns the dialog to render.
 */
export function useDiscardGuard(active: boolean, text: DiscardGuardText): ReactNode {
  const navigation = useNavigation();
  const [pending, setPending] = useState<LeaveAction | null>(null);
  // Set once "Discard" is chosen: the guard must be off before the blocked action is sent again, or it is blocked again and
  // the dialog just comes back (the writer could never leave).
  const [allowed, setAllowed] = useState(false);
  usePreventRemove(active && !allowed, ({ data }) => setPending(data.action));
  return (
    <ConfirmationDialog
      visible={pending !== null}
      title={text.title}
      message={text.message}
      confirmLabel={text.discard}
      cancelLabel={text.keep}
      destructive
      onCancel={() => setPending(null)}
      onConfirm={() => {
        const action = pending;
        setPending(null);
        setAllowed(true);
        // Once the guard has dropped (next render), the blocked back or swipe goes ahead.
        setTimeout(() => {
          if (action) navigation.dispatch(action);
        }, 0);
      }}
    />
  );
}
