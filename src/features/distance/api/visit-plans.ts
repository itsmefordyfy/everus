import type { SQLiteDatabase } from 'expo-sqlite';

import { liveRow, liveRows } from '@/db/read';
import type { VisitPlanRow } from '@/db/schema';
import { removeRow, writeRow, type WriteContext } from '@/db/write';

/**
 * The Visit planner's reads and writes (EverUs Pro). Every write goes through `db/write.ts`, so a plan is stamped, queued for
 * the partner and soft-deleted. Gating is the screens' job (adding is locked on Free; reading and removing never are).
 */

/** Every live plan, soonest first. */
export const listVisitPlans = (db: SQLiteDatabase): Promise<VisitPlanRow[]> => liveRows('visit_plans', { orderBy: 'starts_on, created_at' }, db);

export const getVisitPlan = (db: SQLiteDatabase, id: string): Promise<VisitPlanRow | null> => liveRow('visit_plans', id, db);

export const saveVisitPlan = (row: Record<string, unknown>, context?: WriteContext): Promise<void> => writeRow('visit_plans', row, context);

export const deleteVisitPlan = (id: string, context?: WriteContext): Promise<void> => removeRow('visit_plans', id, context);
