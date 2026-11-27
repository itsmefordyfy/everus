import { StyleSheet, View } from 'react-native';

import { SkeletonBlock } from '@/components/ui/skeleton';
import { Radius, Spacing } from '@/constants/theme';

/** The timeline's shape while the story loads: a month heading and two photo cards on the rail. */
export function StorySkeleton() {
  return (
    <View style={styles.container} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SkeletonBlock width="45%" height={24} />
      {[0, 1].map((index) => (
        <View key={index} style={styles.row}>
          <SkeletonBlock width={9} height={9} radius={Radius.pill} style={styles.dot} />
          <View style={styles.card}>
            <SkeletonBlock height={220} radius={Radius.hero} />
            <SkeletonBlock width="70%" height={22} />
            <SkeletonBlock width="40%" height={16} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  dot: {
    marginTop: Spacing.four,
    marginLeft: Spacing.one,
  },
  card: {
    flex: 1,
    gap: Spacing.two,
  },
});
