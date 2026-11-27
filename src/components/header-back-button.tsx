import { router } from 'expo-router';

import { HeaderIconButton } from '@/components/header-icon-button';
import { UI_STRINGS } from '@/components/ui/strings';

/** Lucide's chevron sits a little right of its box's middle; this centers it in the circle. */
const BACK_NUDGE = -1;

/**
 * The back button in a stack header: the app's one round button, so it matches every other header circle. On iOS 26
 * it's placed with the system's shared glass hidden (see useStackHeaderOptions), so there's one circle. Android's system
 * back and predictive back still work as usual; this is only the visible button.
 */
export function HeaderBackButton() {
  return <HeaderIconButton icon="chevron-left" iconOffsetX={BACK_NUDGE} accessibilityLabel={UI_STRINGS.back} onPress={() => router.back()} />;
}
