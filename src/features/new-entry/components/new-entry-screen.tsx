import { useState } from 'react';

import type { EntryCarry, EntryType } from '@/components/entry-type-switch';
import { memoryCaptionHelper } from '@/features/companion';
import { NewMilestoneScreen } from '@/features/milestones';
import { NewMemoryScreen } from '@/features/story';

export type NewEntryScreenProps = {
  /** Which form the sheet opens on (the memory route opens a memory, the milestones route a milestone). */
  initialType: EntryType;
  /** Memory only: `?fromPlan=&title=&date=&place=`, Plans' "Turn into a memory". */
  fromPlan?: string | null;
  place?: string | null;
  /** Milestone only: `?kind=` from a link ("Add your anniversary"). */
  kind?: string;
  title?: string | null;
  date?: string | null;
};

/**
 * Adding something to the story (owner, 2026-11-24: "fix the issue that it reopens a new bottom sheet when I switch to a
 * milestone or a memory"): ONE sheet that holds both forms and swaps them in place when the person chooses A memory or A
 * milestone, carrying the title and day across. Switching used to navigate to the other screen, which closed the sheet and
 * presented a new one. Each form is remounted fresh on a switch (what else was typed stays with the form that was left, which is
 * why only the title and the day are carried, and why the switch is only offered before anything is saved).
 */
export function NewEntryScreen({ initialType, fromPlan = null, place = null, kind, title = null, date = null }: NewEntryScreenProps) {
  const [type, setType] = useState<EntryType>(initialType);
  const [carry, setCarry] = useState<EntryCarry | null>(null);
  const switchTo = (next: EntryType) => (carried: EntryCarry) => {
    setCarry(carried);
    setType(next);
  };
  // After a switch the carried words win over the ones the route was opened with.
  const carriedTitle = carry ? carry.title : title;
  const carriedDate = carry ? carry.date : date;

  if (type === 'memory') {
    return <NewMemoryScreen key="memory" fromPlan={carry ? null : fromPlan} title={carriedTitle} date={carriedDate} place={carry ? null : place} captionHelper={memoryCaptionHelper} onSwitch={switchTo('milestone')} />;
  }
  return <NewMilestoneScreen key="milestone" kind={carry ? undefined : kind} title={carriedTitle ?? undefined} date={carriedDate ?? undefined} onSwitch={switchTo('memory')} />;
}
