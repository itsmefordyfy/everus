import type { ImageSourcePropType } from 'react-native';

import type { IconName } from '@/components/ui/icon';
import { UI_STRINGS } from '@/components/ui/strings';

export type TabName = 'index' | 'story' | 'connect' | 'plans' | 'us';

export type Tab = {
  name: TabName;
  href: '/' | '/story' | '/connect' | '/plans' | '/us';
  label: string;
  /** The Lucide icon, drawn live by Android's bar. */
  icon: IconName;
  /**
   * The same Lucide icon as a template image for iOS's system tab bar, which only takes images. Rendered from Lucide's
   * own paths at the app's stroke weight (assets/images/tabs, 28 pt at @1x/@2x/@3x).
   */
  image: ImageSourcePropType;
};

/** The tabs, in order, shared by the iOS and Android tab bars so they never drift apart. */
export const TABS: readonly Tab[] = [
  { name: 'index', href: '/', label: UI_STRINGS.tabs.home, icon: 'house', image: require('@/assets/images/tabs/home.png') },
  { name: 'story', href: '/story', label: UI_STRINGS.tabs.story, icon: 'book-open', image: require('@/assets/images/tabs/story.png') },
  { name: 'connect', href: '/connect', label: UI_STRINGS.tabs.connect, icon: 'heart', image: require('@/assets/images/tabs/connect.png') },
  { name: 'plans', href: '/plans', label: UI_STRINGS.tabs.plans, icon: 'calendar', image: require('@/assets/images/tabs/plans.png') },
  { name: 'us', href: '/us', label: UI_STRINGS.tabs.us, icon: 'users-round', image: require('@/assets/images/tabs/us.png') },
];
