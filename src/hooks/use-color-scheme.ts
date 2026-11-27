import { useColorScheme as useSystemColorScheme } from 'react-native';

import type { ColorSchemeName } from '@/constants/theme';
import { useThemeSettings } from '@/constants/theme-settings';

/**
 * The mode the app draws in: the owner's Light or Dark when chosen, else the phone's. Read from the settings first, so the
 * first frame after a change is already right (the system override in ThemeSettingsProvider lands an effect later).
 */
export function useColorScheme(): ColorSchemeName {
  const { appearance } = useThemeSettings();
  const system = useSystemColorScheme();
  if (appearance !== 'system') return appearance;
  return system === 'dark' ? 'dark' : 'light';
}
