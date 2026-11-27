import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';

import { Evy } from '@/components/evy';
import type { EntryCarry } from '@/components/entry-type-switch';
import { headerCloseOptions } from '@/components/header-close-button';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { useMyMemberId } from '@/features/couple';
import { newId } from '@/lib/id';
import { canChooseSharing } from '@/lib/sharing';

import { useMilestone } from '../hooks/use-milestones';
import { draftFromRow, emptyDraft } from '../lib/form';
import { isMilestoneKind } from '../lib/kinds';
import { MILESTONE_STRINGS } from '../strings';
import { MilestoneForm } from './milestone-form';

export type NewMilestoneScreenProps = {
  /** Given by the host that swaps this form for the memory form inside the same sheet. */
  onSwitch?: (carry: EntryCarry) => void;
  /** `?title=` carried over from the memory form when the person switched. */
  title?: string;
  /** `?kind=` from a link ("Add your anniversary"); anything else starts as Something else. */
  kind?: string;
  /** `?date=` prefilled (a `YYYY-MM-DD`). */
  date?: string;
};

/** A new milestone: its id is made once, when the sheet opens. */
export function NewMilestoneScreen({ kind, date, title, onSwitch }: NewMilestoneScreenProps) {
  const [id] = useState(newId);
  const [initial] = useState(() => {
    const draft = emptyDraft(isMilestoneKind(kind) ? kind : 'custom');
    const named = title?.trim() ? { ...draft, title: title.trim().slice(0, 120) } : draft;
    return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? { ...named, date } : named;
  });
  return <MilestoneForm id={id} initial={initial} existing={false} onSwitch={onSwitch} />;
}

export type EditMilestoneScreenProps = { id: string };

/** A saved milestone, opened to edit (or remove). */
export function EditMilestoneScreen({ id }: EditMilestoneScreenProps) {
  const query = useMilestone(id);
  const me = useMyMemberId();
  const [removed, setRemoved] = useState(false);
  useEffect(() => {
    if (removed) router.back();
  }, [removed]);
  const close = headerCloseOptions({ onPress: () => router.back() });
  if (removed) return null;
  if (query.isPending) return <LoadingState />;
  if (query.isError) {
    return (
      <>
        <Stack.Screen options={close} />
        <ErrorState onRetry={() => void query.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  }
  if (!query.data) {
    return (
      <>
        <Stack.Screen options={close} />
        <NotFoundState icon="calendar-heart" title={MILESTONE_STRINGS.notFound} message={MILESTONE_STRINGS.notFoundMessage} />
      </>
    );
  }
  // The form takes the row as it was when it opened; a sync arriving meanwhile doesn't reset what is being typed.
  return <MilestoneForm id={id} initial={draftFromRow(query.data)} existing sharingLocked={!canChooseSharing(query.data, me)} onRemoved={() => setRemoved(true)} />;
}
