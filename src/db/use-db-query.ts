import { keepPreviousData as previousData, useQuery, type QueryKey } from '@tanstack/react-query';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';

/**
 * Reads the local database through React Query for caching and loading/error state. `staleTime` is
 * Infinity; every write or sync calls `notifyDataChanged()`, which refetches every mounted local query,
 * so a change anywhere shows everywhere. Remember to skip deleted rows (`LIVE`, `liveRows` in `db/read.ts`).
 */
export function useDbQuery<TResult, TSelected = TResult>(
  queryKey: QueryKey,
  read: (db: SQLiteDatabase) => Promise<TResult>,
  options?: {
    enabled?: boolean;
    /** While a new key loads, keep returning the previous key's data (lists with filters, date pickers). */
    keepPreviousData?: boolean;
    /** Shapes what the screen gets without changing what is cached (Plus-locked rows hide this way). */
    select?: (data: TResult) => TSelected;
  },
) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey,
    queryFn: () => read(db),
    enabled: options?.enabled,
    placeholderData: options?.keepPreviousData ? previousData : undefined,
    select: options?.select,
  });
}
