import { Redirect } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { useNeedsOnboarding } from '@/features/onboarding';

/**
 * The five tabs (Home, Our Story, Connect, Plans, Us); the bar itself is platform-specific (app-tabs,
 * app-tabs.android). Until the welcome is done (no login: a name, the start date, connecting is optional) the tabs
 * send the owner to it, so a fresh install always starts there.
 */
export default function TabLayout() {
  const needsOnboarding = useNeedsOnboarding();
  if (needsOnboarding) return <Redirect href="/onboarding" />;
  return <AppTabs />;
}
