import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconSize, MinTouchSize, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ripple, showsPressed } from './press';

export type ShortcutTileProps = {
  label: string;
  /** What screen readers say, when the label is shorthand ("Note" reads as "Write a love note"). */
  accessibilityLabel?: string;
  /** The glyph on a soft circle; or `illustration` in the circle. */
  icon?: IconName;
  illustration?: ReactNode;
  /** The glyph's color; the accent by default. */
  color?: ThemeColor;
  /** The circle's color; the accent's soft tint by default. */
  background?: ThemeColor;
  /** The way in is part of Plus and this couple doesn't have it: a small lock on the circle (the tap still goes to `onPress`, which opens the paywall). */
  locked?: boolean;
  onPress: () => void;
  /** Sizing from the row it sits in. */
  style?: StyleProp<ViewStyle>;
};

const CIRCLE_SIZE = 56;

/** A one-tap way into a part of the app (Home's quick actions): a soft circle with its glyph over a short label, no card behind. */
export function ShortcutTile({ label, accessibilityLabel, icon, illustration, color = 'primary', background = 'primarySoft', locked = false, onPress, style }: ShortcutTileProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      // Borderless: Android's ripple spreads from the finger as a circle, with no square tile behind the label.
      android_ripple={ripple(theme.ripple, true)}
      style={({ pressed }) => [styles.tile, style, showsPressed(pressed) && styles.pressed]}>
      <View>
        <View style={[styles.circle, { backgroundColor: theme[background] }]}>{illustration ?? <Icon name={icon ?? 'layout-grid'} size={IconSize.tile} color={color} />}</View>
        {locked && (
          // Outside the circle, which clips its content: the badge overlaps the rim.
          <View style={[styles.lock, { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }]}>
            <Icon name="lock" size={12} color="textSecondary" />
          </View>
        )}
      </View>
      <ThemedText type="caption" style={styles.label} numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouchSize,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  lock: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.96 }],
  },
});
