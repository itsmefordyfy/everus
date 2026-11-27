import { useDbQuery } from '@/db/use-db-query';

/**
 * The currencies this couple used most recently (budgets, savings, expenses, plan budgets), newest first, at most five:
 * the currency picker lists them right after the phone's own.
 */
export function useRecentCurrencies(): string[] {
  const query = useDbQuery(['table', 'recent-currencies'], (db) =>
    db.getAllAsync<{ currency: string }>(
      `SELECT currency, MAX(updated_at) AS at FROM (
         SELECT currency, updated_at FROM budgets WHERE deleted_at IS NULL
         UNION ALL SELECT currency, updated_at FROM savings_accounts WHERE deleted_at IS NULL
         UNION ALL SELECT currency, updated_at FROM budget_entries WHERE deleted_at IS NULL AND currency IS NOT NULL
         UNION ALL SELECT currency, updated_at FROM plans WHERE deleted_at IS NULL AND currency IS NOT NULL
       ) GROUP BY currency ORDER BY at DESC LIMIT 5`,
    ),
  );
  return (query.data ?? []).map((row) => row.currency);
}
