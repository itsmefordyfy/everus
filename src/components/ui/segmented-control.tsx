import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  /** A glyph before the label (Light's sun, Dark's moon). */
  icon?: IconName;
  /** A count after the label (e.g. how many are listed there); left out when absent. */
  count?: number;
};

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What the segments switch between, for screen readers. */
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Two to four views of one thing side by side, the picked one raised on the card surface. Solid, not glass: it sits in
 * content. Same on iOS and Android.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel, style }: SegmentedControlProps<T>) {
  const theme = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={[styles.track, { backgroundColor: theme.backgroundSelected }, style]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.count !== undefined ? `${option.label}, ${option.count}` : option.label}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            style={({ pressed }) => [styles.segment, selected && { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }, pressed && !selected && styles.pressed]}>
            {option.icon && <Icon name={option.icon} size={16} color={selected ? 'primary' : 'textSecondary'} />}
            <ThemedText type="secondarySemiBold" themeColor={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
              {option.label}
              {option.count !== undefined && (
                <ThemedText type="secondary" themeColor="textSecondary" tabular>
                  {`  ${option.count}`}
                </ThemedText>
              )}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: Spacing.one,
    borderRadius: Radius.button,
    borderCurve: 'continuous',
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.one + Spacing.half,
    minHeight: MinTouchSize - Spacing.one,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.button - Spacing.one,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.6,
  },
});
