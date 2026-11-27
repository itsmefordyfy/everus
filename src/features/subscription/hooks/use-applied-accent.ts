import type { AccentName } from '@/constants/theme';
import { DEFAULT_ACCENT } from '@/constants/theme';

import { isAllowed } from '../lib/plan';
import { usePlan } from './use-plan';

/**
 * The accent to draw with: the chosen one while the couple has Plus (or the plan is still loading), else Rose.
 * The choice itself is kept, so it comes back with the plan (nothing is deleted when a plan lapses).
 */
export function useAppliedAccent(chosen: AccentName): AccentName {
  const plan = usePlan();
  return isAllowed('themes', plan) ? chosen : DEFAULT_ACCENT;
}
