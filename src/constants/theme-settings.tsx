import { createContext, use, useEffect, type ReactNode } from 'react';
import { Appearance } from 'react-native';

import { DEFAULT_ACCENT, type AccentName } from '@/constants/theme';

/** System follows the phone; Light and Dark are the owner's own choice (Us → Appearance). */
export type AppearanceMode = 'system' | 'light' | 'dark';

export type ThemeSettings = {
  appearance: AppearanceMode;
  accent: AccentName;
  /** Whether the theme's picture shows behind each tab (its soft tint always does). */
  wallpaper: boolean;
};

const ThemeSettingsContext = createContext<ThemeSettings>({ appearance: 'system', accent: DEFAULT_ACCENT, wallpaper: false });

export type ThemeSettingsProviderProps = {
  /** The chosen appearance; `system` by default. */
  appearance?: AppearanceMode;
  /** The chosen theme color; rose (the brief's burgundy) by default. */
  accent?: AccentName;
  /** The picture behind each tab; off by default. */
  wallpaper?: boolean;
  children: ReactNode;
};

/**
 * Hands the appearance and accent the owner chose to `useTheme()` and `useColorScheme()`. The values come in as props
 * (the root reads them from the persisted settings), so nothing in the UI layer reads the store.
 *
 * A manual Light or Dark is also given to the system (`Appearance.setColorScheme`), so what the app doesn't draw itself
 * (native headers, alerts, the keyboard, iOS's glass) matches; System hands the choice back to the phone.
 */
export function ThemeSettingsProvider({ appearance = 'system', accent = DEFAULT_ACCENT, wallpaper = false, children }: ThemeSettingsProviderProps) {
  useEffect(() => {
    Appearance.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
  }, [appearance]);
  return <ThemeSettingsContext value={{ appearance, accent, wallpaper }}>{children}</ThemeSettingsContext>;
}

/** The appearance and accent in effect (System and rose outside a provider). */
export function useThemeSettings(): ThemeSettings {
  return use(ThemeSettingsContext);
}
