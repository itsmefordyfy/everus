import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';

import { invalidateLocalQueries } from './query-client';

/**
 * Wraps a local write for a screen: `isPending` for the Save button, `error` for the message. Inside,
 * write with `writeRow` / `writeRows` / `removeRow` (they stamp, queue sync and notify, which refetches
 * every local query). A failed write also refetches, undoing any optimistic change.
 */
export function useDbMutation<TVariables, TResult = void>(mutate: (variables: TVariables, db: SQLiteDatabase) => Promise<TResult>) {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: TVariables) => mutate(variables, db),
    onError: () => invalidateLocalQueries(queryClient),
  });
}
