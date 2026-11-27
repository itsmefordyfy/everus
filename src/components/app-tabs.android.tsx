import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { forwardRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TABS, type Tab } from '@/components/tab-bar/tabs';
import { Icon } from '@/components/ui/icon';
import { AndroidTabBarHeight, TabIconSize } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Android's bottom navigation bar, Material 3's shape (the brief: Android conventions, the same identity): a full-width
 * bar on the card surface under the screens, not floating over them, each tab an icon alone and the open one on a soft
 * accent pill. Edge to edge: the bar's surface runs down behind the system navigation bar, and its
 * content sits above it. No glass and no blur (the brief: no iOS glass on Android).
 */
export default function AppTabs() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs style={[styles.fill, { backgroundColor: theme.background }]}>
      <TabSlot style={styles.fill} />
      <TabList asChild>
        {/* One flat style: TabList hands its child's style through a Slot, which rejects arrays. */}
        <View
          accessibilityRole="tablist"
          style={StyleSheet.flatten([styles.bar, { height: AndroidTabBarHeight + insets.bottom, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }])}>
          {TABS.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton tab={tab} />
            </TabTrigger>
          ))}
        </View>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = TabTriggerSlotProps & { tab: Tab };

/** One tab: its icon, on the soft pill when it is the open one. The name is only for screen readers (`accessibilityLabel`). */
const TabButton = forwardRef<ComponentRef<typeof Pressable>, TabButtonProps>(function TabButton({ tab, isFocused, ...props }, ref) {
  const theme = useTheme();
  const focused = !!isFocused;
  return (
    <Pressable ref={ref} {...props} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: focused }} android_ripple={{ color: theme.ripple, borderless: true, radius: PILL_WIDTH / 2 }} style={styles.tab}>
      {/* The pill always has a background (transparent when off): an Android view that gains one later keeps square corners. */}
      <View style={[styles.pill, { backgroundColor: focused ? theme.tabSelected : 'transparent' }]}>
        <Icon name={tab.icon} size={TabIconSize} color={focused ? 'primaryText' : 'textSecondary'} strokeWidth={focused ? 2 : undefined} />
      </View>
    </Pressable>
  );
});

/** Material 3's active indicator: 64 × 32 dp. */
const PILL_WIDTH = 64;
const PILL_HEIGHT = 32;

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  // Icons only (owner, 2026-11-24): five equal cells, each icon centred in its cell, so the gaps between them are equal.
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tab: {
    flex: 1,
    height: AndroidTabBarHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
