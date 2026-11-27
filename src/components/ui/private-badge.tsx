import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { UI_STRINGS } from './strings';

export type PrivateBadgeProps = {
  /** Icon only (on a photo or in a tight row). */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** The small lock that marks an "Only me" item. */
export function PrivateBadge({ compact = false, style }: PrivateBadgeProps) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={UI_STRINGS.sharing.badgeLabel} style={[styles.pill, { backgroundColor: theme.backgroundSelected }, style]}>
      <Icon name="lock" size={12} color="textSecondary" />
      {!compact && (
        <ThemedText type="caption" themeColor="textSecondary">
          {UI_STRINGS.sharing.badge}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
    borderCurve: 'continuous',
  },
});
