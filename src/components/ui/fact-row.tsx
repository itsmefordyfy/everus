import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ripple, showsPressed } from './press';

export type FactRowProps = {
  label: string;
  value: string;
  /** Makes the row open something (a place, a link): the value in the accent color, with a chevron. */
  onPress?: () => void;
  /** What a tap opens, for screen readers. */
  accessibilityHint?: string;
};

/** One line of a details card: the label on the left, the value on the right (selectable, or a link). */
export function FactRow({ label, value, onPress, accessibilityHint }: FactRowProps) {
  const theme = useTheme();
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        android_ripple={ripple(theme.ripple)}
        style={({ pressed }) => [styles.row, showsPressed(pressed) && styles.pressed]}>
        <ThemedText type="secondary" themeColor="textSecondary">
          {label}
        </ThemedText>
        <View style={styles.link}>
          <ThemedText type="bodySemiBold" themeColor="primaryText" style={styles.value}>
            {value}
          </ThemedText>
          <Icon name="chevron-right" size={20} color="primaryText" />
        </View>
      </Pressable>
    );
  }
  return (
    <View style={styles.row}>
      <ThemedText type="secondary" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="bodySemiBold" selectable style={styles.value}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
  link: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.6,
  },
});
