import { Stack, type NativeStackNavigationOptions } from 'expo-router';
import type { ReactElement } from 'react';

import { headerCloseOptions } from '@/components/header-close-button';

import { STORY_STRINGS } from './strings';

/**
 * How the story's screens are presented. A presentation (page sheet, full screen) only takes effect when the root
 * stack knows it before the screen opens, so `storyStackScreens()` is for the root layout's `<Stack>` (the lead wires
 * it); each route also sets its own header from inside (`<Stack.Screen options>`), which works either way.
 */

/** Forms and the scrapbook: iOS's page sheet; on Android a modal page (Android's convention), each with its own X. */
export const SHEET_PRESENTATION: NativeStackNavigationOptions = process.env.EXPO_OS === 'ios' ? { presentation: 'pageSheet' } : { presentation: 'modal', animation: 'slide_from_bottom' };

/** A sheet's header: its title and the round X on the left (Cancel when closing throws edits away). */
export function sheetHeaderOptions(title: string, onClose: () => void, closeLabel?: string): NativeStackNavigationOptions {
  return {
    title,
    headerShown: true,
    headerBackVisible: false,
    ...(process.env.EXPO_OS === 'ios' ? { unstable_headerLeftItems: undefined } : {}),
    ...headerCloseOptions({ onPress: onClose, accessibilityLabel: closeLabel }),
  };
}

/**
 * Controls on the right of a stack header (the app's round buttons). iOS: custom items with the system's shared glass
 * hidden, so each circle is the button's own; Android: the plain header slot.
 */
export function headerRightOptions(element: ReactElement): NativeStackNavigationOptions {
  if (process.env.EXPO_OS === 'ios') return { unstable_headerRightItems: () => [{ type: 'custom' as const, element, hidesSharedBackground: true }] };
  return { headerRight: () => element };
}

/** The memory detail draws its own controls over the photo. */
export const DETAIL_OPTIONS: NativeStackNavigationOptions = { headerShown: false };

/** The story's stack screens with their presentation, for the root layout's `<Stack>`. */
export function storyStackScreens(): ReactElement[] {
  return [
    <Stack.Screen key="memory-new" name="memory/new" options={{ ...SHEET_PRESENTATION, title: STORY_STRINGS.form.newTitle }} />,
    <Stack.Screen key="memory-edit" name="memory/[id]/edit" options={{ ...SHEET_PRESENTATION, title: STORY_STRINGS.form.editTitle }} />,
    <Stack.Screen key="memory-detail" name="memory/[id]/index" options={DETAIL_OPTIONS} />,
    <Stack.Screen key="scrapbook" name="scrapbook" options={{ ...SHEET_PRESENTATION, title: STORY_STRINGS.scrapbook.title }} />,
    <Stack.Screen key="albums" name="albums/index" options={{ title: STORY_STRINGS.albums.title }} />,
    <Stack.Screen key="album" name="albums/[id]" options={{ title: '' }} />,
  ];
}
