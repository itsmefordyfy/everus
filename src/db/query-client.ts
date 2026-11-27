import { QueryClient } from '@tanstack/react-query';

/**
 * Local reads never go stale on their own: they change only when this phone writes or sync pulls,
 * and both call `notifyDataChanged()`, which invalidates them (`DataProviders`). No retries: a failed
 * local read is a bug to show, not a network blip.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: Infinity, retry: false, networkMode: 'always' },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}

/**
 * Every query that reads this phone's data again. Queries that read a server mark themselves
 * `meta: { server: true }` (RevenueCat's plan, the couple state) and keep their own schedule: a local
 * write can't change them.
 */
export function invalidateLocalQueries(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ predicate: (query) => query.meta?.server !== true });
}
