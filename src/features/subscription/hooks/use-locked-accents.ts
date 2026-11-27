import { useRouter } from 'expo-router';

import { ACCENT_NAMES, DEFAULT_ACCENT, type AccentName } from '@/constants/theme';

import { isAllowed } from '../lib/plan';
import { openPaywall, usePlan } from './use-plan';

export type LockedAccents = {
  /** Theme colors Free can't use (every one but Rose); empty on Plus and while the plan loads. */
  lockedAccents: readonly AccentName[];
  /** For `ThemeSelector`'s `onLockedAccentPress`: opens the paywall for themes. */
  onLockedAccentPress: () => void;
};

/** `ThemeSelector`'s lock props in one hook: spread them onto it (`<ThemeSelector {...useLockedAccents()} …/>`). */
export function useLockedAccents(): LockedAccents {
  const router = useRouter();
  const plan = usePlan();
  const locked = isAllowed('themes', plan) ? [] : ACCENT_NAMES.filter((name) => name !== DEFAULT_ACCENT);
  return { lockedAccents: locked, onLockedAccentPress: () => openPaywall(router, 'themes') };
}
