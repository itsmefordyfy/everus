import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SkeletonBlock } from '@/components/ui/skeleton';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { COVER_HEIGHT } from './couple-header';

/** Home's shape while it loads: the cover, the counter, a row of quick actions and two cards. */
export function HomeSkeleton() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: theme.background }]} accessibilityLabel="" importantForAccessibility="no-hide-descendants">
      <SkeletonBlock height={COVER_HEIGHT + insets.top} radius={0} />
      <View style={[styles.content, { paddingLeft: insets.left + Spacing.three, paddingRight: insets.right + Spacing.three }]}>
        <SkeletonBlock height={200} radius={Radius.hero} />
        <View style={styles.tiles}>
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={styles.tile}>
              <SkeletonBlock width={56} height={56} radius={28} />
              <SkeletonBlock width={56} height={10} radius={5} />
            </View>
          ))}
        </View>
        <SkeletonBlock height={150} radius={Radius.hero} />
        <SkeletonBlock height={260} radius={Radius.hero} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    gap: Spacing.five,
    paddingTop: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  tiles: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  tile: {
    alignItems: 'center',
    gap: Spacing.two,
  },
});
