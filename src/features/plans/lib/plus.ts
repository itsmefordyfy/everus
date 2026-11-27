import type { PlanKind } from '@/db/schema';

/**
 * What each collection needs (spec "Plans and pricing", the lead's ruling 2026-11-22): date ideas, the wishlist and the
 * bucket list are Free; travel and goals are EverUs Plus. Pure.
 */
export function plusFeatureForKind(kind: PlanKind): 'travel' | 'goals' | null {
  if (kind === 'travel') return 'travel';
  if (kind === 'goal') return 'goals';
  return null;
}
