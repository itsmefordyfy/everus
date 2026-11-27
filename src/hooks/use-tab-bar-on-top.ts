import { Platform } from 'react-native';

import { useViewport } from '@/hooks/use-viewport';

/** From this window width an iPad shows the tab bar across the top (iPadOS 18+); narrower it goes back to the bottom. */
export const TAB_BAR_ON_TOP_MIN_WIDTH = 700;

/**
 * Whether the system tab bar floats at the top of the screen, as on an iPad in a regular-width window: then tab screens
 * need no room at the bottom for it. iPhone and Android: always false.
 */
export function useTabBarOnTop(): boolean {
  const { width } = useViewport();
  return Platform.OS === 'ios' && Platform.isPad && width >= TAB_BAR_ON_TOP_MIN_WIDTH;
}
