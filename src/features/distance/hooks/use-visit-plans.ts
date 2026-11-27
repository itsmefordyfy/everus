import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';

import { getVisitPlan, listVisitPlans } from '../api/visit-plans';

/** Every live visit plan, soonest first (kept by the local database: reads work offline, and a plan the partner adds shows up after sync). */
export function useVisitPlans() {
  return useDbQuery(queryKeys.table('visit_plans', 'all'), (db) => listVisitPlans(db));
}

export function useVisitPlan(id: string | null) {
  return useDbQuery(queryKeys.table('visit_plans', id), (db) => (id ? getVisitPlan(db, id) : Promise.resolve(null)), { enabled: id !== null });
}
