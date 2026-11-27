import type { Stack } from 'expo-router';
import type { ComponentProps } from 'react';
import { Text } from 'react-native';

import { HeaderBackButton } from '@/components/header-back-button';
import { Typography } from '@/constants/theme';
import { useChromeLayout } from '@/hooks/use-chrome-layout';
import { useTheme } from '@/hooks/use-theme';

/** A stack's screen options as an object (Stack also accepts a function). */
type StackScreenOptions = Exclude<NonNullable<ComponentProps<typeof Stack>['screenOptions']>, (...args: never[]) => unknown>;

/**
 * Header settings shared by every stack screen: titles in Inter SemiBold (large titles in Playfair), the page color
 * behind, no shadow line, and the round back button. iOS 26 wraps header buttons in its own glass; the back button
 * brings its own circle, so it goes in as a custom item with that shared background hidden. Android keeps its own
 * conventions: a start-aligned title and the system back arrow.
 */
export function useStackHeaderOptions(): StackScreenOptions {
  const colors = useTheme();
  // The iPhone Duo closed (the system's bars down one side): UIKit moves the back button into that bar and puts the title
  // beside it instead of in the middle. There the title is drawn as the header's own centered view (the back button is
  // already the app's round one on iOS).
  const { vertical } = useChromeLayout();
  const sideBars = process.env.EXPO_OS === 'ios' && vertical;
  return {
    ...(sideBars && {
      headerTitle: ({ children }: { children: string }) => (
        <Text numberOfLines={1} style={{ color: colors.text, fontFamily: Typography.cardTitle.fontFamily, fontWeight: '600', fontSize: 17, textAlign: 'center', maxWidth: 220 }}>
          {children}
        </Text>
      ),
    }),
    headerShadowVisible: false,
    headerTintColor: colors.primaryText,
    headerTitleStyle: { color: colors.text, fontFamily: Typography.cardTitle.fontFamily, fontWeight: '600' },
    headerLargeTitleStyle: { color: colors.text, fontFamily: Typography.largeTitle.fontFamily, fontWeight: '600' },
    headerStyle: { backgroundColor: colors.background },
    contentStyle: { backgroundColor: colors.background },
    // Android keeps the system's own back arrow (tinted by headerTintColor), its convention; iOS gets the round button.
    ...(process.env.EXPO_OS === 'ios'
      ? {
          headerBackVisible: false,
          unstable_headerLeftItems: ({ canGoBack }: { canGoBack?: boolean }) => (canGoBack ? [{ type: 'custom' as const, element: <HeaderBackButton />, hidesSharedBackground: true }] : []),
        }
      : {}),
  };
}
