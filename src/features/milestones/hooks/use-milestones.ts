import { router, type Href } from 'expo-router';

import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useRequirePlus } from '@/features/subscription';

import { readMemoryChoice, readMemoryChoices, readMilestone, readMilestones, readReminderSource } from '../api/milestones';

/** Every live milestone, newest day first (Story shows them in its timeline). */
export function useMilestones() {
  return useDbQuery(queryKeys.milestones, (db) => readMilestones(db));
}

export function useMilestone(id: string) {
  return useDbQuery(queryKeys.milestone(id), (db) => readMilestone(db, id));
}

export function useMemoryChoices(enabled: boolean) {
  return useDbQuery(queryKeys.table('memories', 'milestone-choices'), (db) => readMemoryChoices(db), { enabled });
}

export function useMemoryChoice(id: string | null) {
  return useDbQuery(queryKeys.table('memories', 'milestone-choice', id), (db) => (id ? readMemoryChoice(db, id) : Promise.resolve(null)));
}

export function useReminderSource() {
  return useDbQuery(queryKeys.table('milestones', 'reminder-source'), (db) => readReminderSource(db));
}

/**
 * The way to add a milestone, with Free's limit (10): `add` opens the form while there's room and the paywall
 * otherwise; `locked` says to draw the Plus pill. Milestones already saved stay readable, editable and removable.
 */
export function useAddMilestone(): { add: () => void; locked: boolean } {
  const gate = useRequirePlus();
  const count = useMilestones().data?.length ?? 0;
  return {
    add: () => {
      gate.requireRoom('milestones', count, () => router.push('/milestones/new' as Href));
    },
    locked: !gate.hasRoom('milestones', count),
  };
}
