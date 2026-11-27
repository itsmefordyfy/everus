import { tierOf, type PlusFeature } from './features';

/**
 * The plan rules (spec "Plans and pricing"), pure. A couple is on Plus when either phone pays (the payer's own
 * entitlement on their phone; the couple's `plus_until` / `ai_until`, written by the server for the payer, on both),
 * and AI includes Plus.
 *
 * **Locking never hides or deletes anything.** A gate only stops *creating* beyond Free's limits and Plus-only
 * *actions*; rows already saved (a 60th memory from a lapsed plan, a scheduled note, a capsule) stay readable,
 * editable and removable whatever the plan, and show their Plus parts again when the plan comes back. And nothing is
 * locked while the plan is still loading.
 */

export type PlanSource = 'mine' | 'partner' | 'none';

export type PlanView = {
  plus: boolean;
  ai: boolean;
  /** The plan isn't known yet (first launch, before the store answered): gates stay open meanwhile. */
  loading: boolean;
  /** Who the running plan comes from: this phone's own subscription, the partner's (through the couple), or none. */
  source: PlanSource;
};

export type PlanInput = {
  /** This phone's own entitlements (null until the store answered and nothing was cached). */
  own: { plus: boolean; ai: boolean } | null;
  /** The couple's shared plan (`useCouple().plan`), false/false when solo. */
  couple: { plus: boolean; ai: boolean };
};

export function resolvePlan({ own, couple }: PlanInput): PlanView {
  const ownAi = own?.ai === true;
  const ownPlus = ownAi || own?.plus === true;
  const coupleAi = couple.ai;
  const couplePlus = coupleAi || couple.plus;
  const plus = ownPlus || couplePlus;
  const ai = ownAi || coupleAi;
  const source: PlanSource = ownPlus ? 'mine' : couplePlus ? 'partner' : 'none';
  // Already unlocked by the couple: nothing to wait for.
  const loading = own === null && !plus;
  return { plus, ai, loading, source };
}

/** Whether a Plus (or AI) feature may be used now. Open while the plan is loading, so nothing flashes locked. */
export function isAllowed(feature: PlusFeature, plan: Pick<PlanView, 'plus' | 'ai' | 'loading'>): boolean {
  if (plan.loading) return true;
  return tierOf(feature) === 'ai' ? plan.ai : plan.plus;
}

/** Free's limits [call]: counted for the couple, across both phones' rows that aren't deleted. */
export const FREE_LIMITS = { memories: 50, milestones: 10, photosPerMemory: 4, activeChallenges: 1, budgets: 1, savingsAccounts: 1 } as const;

export type LimitKey = keyof typeof FREE_LIMITS;

/** The paywall reason each limit opens. */
export const LIMIT_FEATURE: Record<LimitKey, PlusFeature> = {
  memories: 'memories',
  milestones: 'milestones',
  photosPerMemory: 'photos',
  activeChallenges: 'challenges',
  budgets: 'money',
  savingsAccounts: 'money',
};

/** Whether one more can be added when `count` already exist. Plus (or a loading plan) has no limit. */
export function canAddMore(key: LimitKey, count: number, plan: Pick<PlanView, 'plus' | 'loading'>): boolean {
  if (plan.plus || plan.loading) return true;
  return count < FREE_LIMITS[key];
}

/** How many more can be added (Infinity on Plus or while loading; never negative when over the limit). */
export function remainingFree(key: LimitKey, count: number, plan: Pick<PlanView, 'plus' | 'loading'>): number {
  if (plan.plus || plan.loading) return Number.POSITIVE_INFINITY;
  return Math.max(0, FREE_LIMITS[key] - count);
}

export type RowAccess = { read: true; edit: true; remove: true };

/**
 * What a saved row allows under any plan: everything. The one place this rule is written down, so a gate can't
 * quietly start hiding rows: limits stop new rows, never old ones.
 */
export function savedRowAccess(): RowAccess {
  return { read: true, edit: true, remove: true };
}

/** The rows to show from a list, whatever the plan: all of them (see `savedRowAccess`). */
export function visibleRows<T>(rows: readonly T[]): readonly T[] {
  return rows;
}
