import { NativeTabs } from 'expo-router/native-tabs';
import { useEffect, useState } from 'react';

import { TABS, type Tab } from '@/components/tab-bar/tabs';
import { useChromeLayout } from '@/hooks/use-chrome-layout';
import { useTheme } from '@/hooks/use-theme';

/**
 * iOS: the system tab bar (Liquid Glass on iOS 26, the one place the brief wants glass across the app), with the Lucide
 * icons as template images tinted by the system, icons only (the names are kept for VoiceOver). The active tab takes the accent.
 * disableAutomaticContentInsets: every tab screen pads for the status bar and tab bar itself (useScreenPadding). No
 * custom labelStyle font: on iOS it replaces the tab bar's own title font.
 */
/**
 * iPad (owner, 2026-11-24: "for iPad, make sure we are using icons for the tabs", then "remove the side panel tab"):
 * iPadOS's floating top tab bar shows a tab's icon only when its title is empty, which the hidden labels give; no
 * `sidebarAdaptable`, so there is no system sidebar button. Seen on the iPad Pro 13-inch simulator (iPadOS 27.2).
 */
export default function AppTabs() {
  const colors = useTheme();
  // The iPhone Duo's vertical tab bar isn't always drawn after a cold start (seen in the owner's other apps); hiding it
  // for a moment and showing it again makes the system lay it out. Never on a normal iPhone or an iPad.
  const { vertical } = useChromeLayout();
  const [laidOut, setLaidOut] = useState(false);
  useEffect(() => {
    if (!vertical) return;
    const timer = setTimeout(() => setLaidOut(true), 400);
    return () => clearTimeout(timer);
  }, [vertical]);
  const trigger = (tab: Tab) => (
    // Icon only (owner, 2026-11-24): with no words under them the system lays the five icons out at equal distances. The name
    // is kept for VoiceOver (accessibilityLabel) and on the label itself, which is only hidden.
    <NativeTabs.Trigger key={tab.name} name={tab.name} disableAutomaticContentInsets accessibilityLabel={tab.label}>
      <NativeTabs.Trigger.Label hidden>{tab.label}</NativeTabs.Trigger.Label>
      <NativeTabs.Trigger.Icon src={tab.image} renderingMode="template" />
    </NativeTabs.Trigger>
  );
  return (
    <NativeTabs hidden={vertical && !laidOut} backgroundColor={colors.background} indicatorColor={colors.primarySoft} tintColor={colors.primaryText} iconColor={{ default: colors.textSecondary, selected: colors.primaryText }}>
      {TABS.map(trigger)}
    </NativeTabs>
  );
}
