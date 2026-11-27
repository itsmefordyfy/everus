import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ripple } from '@/components/ui/press';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { SUBSCRIPTION_STRINGS as S } from '../strings';

export type LockedRowProps = {
  /** What is locked, in a few words ("Albums"). */
  title: string;
  /** One line under it; "Part of EverUs Pro" by default. */
  subtitle?: string;
  /** Opens the paywall (`requirePlus`). */
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * A whole section that is part of EverUs Pro, as one tappable row: a lock, what it is, one line saying so, a chevron.
 * It replaces the old "tag + sentence + See Pro button" strip, which wrapped badly: nothing sits beside it and there is
 * no second thing to tap.
 */
export function LockedRow({ title, subtitle = S.locked, onPress, style }: LockedRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      android_ripple={ripple(theme.ripple)}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, style]}>
      <View style={[styles.well, { backgroundColor: theme.primarySoft }]}>
        <Icon name="lock" size={16} color="primaryText" strokeWidth={2.25} />
      </View>
      <View style={styles.text}>
        <ThemedText type="secondarySemiBold">{title}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {subtitle}
        </ThemedText>
      </View>
      <Icon name="chevron-right" size={18} color="textTertiary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouchSize + Spacing.three,
    borderRadius: Radius.button,
  },
  pressed: {
    opacity: 0.7,
  },
  well: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
