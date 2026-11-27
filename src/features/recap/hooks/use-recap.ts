import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useMyMemberId } from '@/features/couple';
import { coupleNames, splitPeople } from '@/features/milestones';
import { useMemorySummaries } from '@/features/story';

import { readRecapSource } from '../api/recap-data';
import { toRecapInput } from '../lib/to-input';
import type { RecapInput } from '../lib/year-recap';

export type RecapSourceState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; input: RecapInput; names: string | null };

/**
 * Everything the recap is built from, read from this phone (the story's memories plus counts of notes, milestones and
 * daily answers). Both queries refetch after any local write or sync.
 */
export function useRecapSource(): RecapSourceState {
  const me = useMyMemberId();
  const memories = useMemorySummaries();
  const source = useDbQuery(queryKeys.table('recap', 'source'), (db) => readRecapSource(db));

  if (memories.isError || source.isError) {
    return {
      status: 'error',
      retry: () => {
        void memories.refetch();
        void source.refetch();
      },
    };
  }
  if (!memories.data || !source.data) return { status: 'loading' };

  const { me: mine, partner } = splitPeople(source.data.people, me);
  const names = coupleNames(mine?.nickname?.trim() || mine?.display_name, partner?.nickname?.trim() || partner?.display_name) || null;
  return { status: 'ready', input: toRecapInput(source.data, memories.data, me), names };
}
