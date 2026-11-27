import { useSyncExternalStore } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';

import type { ColorSchemeName } from '@/constants/theme';
import { useThemeSettings } from '@/constants/theme-settings';

const noopSubscribe = () => () => {};

/**
 * Web: the owner's choice, else the browser's scheme. With static rendering the browser's is only known on the client,
 * so it reads as light until hydrated; `useSyncExternalStore` flips it without an extra effect-triggered render.
 */
export function useColorScheme(): ColorSchemeName {
  const { appearance } = useThemeSettings();
  const hasHydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const system = useSystemColorScheme();
  if (appearance !== 'system') return appearance;
  return hasHydrated && system === 'dark' ? 'dark' : 'light';
}
