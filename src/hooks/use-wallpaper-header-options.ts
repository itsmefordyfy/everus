import type { Stack } from 'expo-router';
import type { ComponentProps } from 'react';

import { useTheme } from '@/hooks/use-theme';

/**
 * Header options for a stack screen drawn over the theme wallpaper (`<Screen wallpaper>`; owner, 2026-11-24: the header
 * should be part of the theme, not a solid band over it). iOS: a transparent header, so the wash and the art run behind
 * the title and back button, and the scroll view still starts below it. Android: a transparent header would leave the
 * content under it (no automatic inset), so the header takes the wash's top color, which the page continues from.
 */
export function useWallpaperHeaderOptions(): NonNullable<ComponentProps<typeof Stack.Screen>['options']> {
  const colors = useTheme();
  return process.env.EXPO_OS === 'ios' ? { headerTransparent: true, headerStyle: { backgroundColor: 'transparent' } } : { headerStyle: { backgroundColor: colors.primarySoft } };
}
