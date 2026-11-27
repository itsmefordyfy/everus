import { useAppSelector } from '@/store/hooks';
import { selectOnboarded } from '@/store/settings-slice';

/** True until onboarding finished on this phone (`settings.onboarded`, persisted): the tabs redirect to `/onboarding`. */
export function useNeedsOnboarding(): boolean {
  return !useAppSelector(selectOnboarded);
}
