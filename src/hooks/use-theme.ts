import { themeColors, type ThemeColors } from '@/constants/theme';
import { useThemeSettings } from '@/constants/theme-settings';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** The current mode's color tokens with the chosen accent laid over them (rose outside a ThemeSettingsProvider). */
export function useTheme(): ThemeColors {
  const scheme = useColorScheme();
  const { accent } = useThemeSettings();
  return themeColors(scheme, accent);
}
