import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, type ReactNode } from 'react';
import { Provider as ReduxProvider } from 'react-redux';

import { DATABASE_NAME, initDatabase } from '@/db/init';
import { createQueryClient, invalidateLocalQueries } from '@/db/query-client';
import { installDemo } from '@/features/demo';
import { onDataChanged } from '@/lib/data-changed';
import { DEMO_DATABASE_NAME } from '@/lib/demo';
import { store } from '@/store';
import { useAppSelector } from '@/store/hooks';
import { selectDemo } from '@/store/settings-slice';

export const queryClient = createQueryClient();

/**
 * Refetches every local query after any write or sync. Several writes in one tick (a loop of
 * `writeRow`s) refetch once.
 */
function LocalQueryRefresher() {
  const client = useQueryClient();
  useEffect(() => {
    let scheduled = false;
    return onDataChanged(() => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        void invalidateLocalQueries(client);
      });
    });
  }, [client]);
  return null;
}

export type DataProvidersProps = { children: ReactNode };

/**
 * Redux (persisted settings), React Query and the SQLite database. Renders nothing until the
 * database is open and migrated, so no screen reads a half-built schema and `getDb()` works in
 * everything below.
 */
export function DataProviders({ children }: DataProvidersProps) {
  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <Database>{children}</Database>
      </QueryClientProvider>
    </ReduxProvider>
  );
}

/** The demo database is filled with the sample couple as it opens (once); the owner's own database is never touched. */
async function openDemo(db: SQLiteDatabase): Promise<void> {
  await initDatabase(db);
  await installDemo(db);
}

/**
 * The owner's database, or the demo one while Settings → Demo data is on. Switching remounts everything below (the
 * provider is keyed by the file) and empties the query cache, so no screen ever shows one database's rows in the other.
 */
function Database({ children }: { children: ReactNode }) {
  const demo = useAppSelector(selectDemo);
  const name = demo ? DEMO_DATABASE_NAME : DATABASE_NAME;
  useEffect(() => {
    queryClient.clear();
  }, [name]);
  return (
    <SQLiteProvider key={name} databaseName={name} onInit={demo ? openDemo : initDatabase}>
      <LocalQueryRefresher />
      {children}
    </SQLiteProvider>
  );
}
