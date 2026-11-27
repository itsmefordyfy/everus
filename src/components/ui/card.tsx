import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ripple, showsPressed } from './press';
import { useGuardedPress } from './swipe-press-guard';

export type CardProps = Omit<ViewProps, 'style'> & {
  children: ReactNode;
  /** Makes the whole card a single pressable target. */
  onPress?: () => void;
  padded?: boolean;
  tone?: ThemeColor;
  /** `hero`: the larger corners of a hero or photo card (24 pt instead of 20). */
  shape?: 'card' | 'hero';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * A solid content card: 20 pt corners (24 for hero and photo cards), a soft shadow and no border in light mode (the
 * brief: one or the other); in dark mode the plum surface's own step above the charcoal page carries it.
 */
export function Card({ children, onPress, padded = true, tone = 'backgroundElement', shape = 'card', style, accessibilityLabel, ...rest }: CardProps) {
  const theme = useTheme();
  const radius = shape === 'hero' ? Radius.hero : Radius.card;
  const cardStyle = [styles.card, { borderRadius: radius, backgroundColor: theme[tone], boxShadow: theme.shadowCard }, padded && styles.padded, style];
  // Inside a swipeable row, a swipe mustn't also open the card.
  const pressHandlers = useGuardedPress(onPress);

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        {...pressHandlers}
        android_ripple={ripple(theme.ripple)}
        style={({ pressed }) => [cardStyle, showsPressed(pressed) && styles.pressed]}
        {...rest}>
        {children}
      </Pressable>
    );
  }

  return (
    <View style={cardStyle} accessibilityLabel={accessibilityLabel} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderCurve: 'continuous',
  },
  // Comfortable inside: 20 on every side.
  padded: {
    padding: Spacing.three + Spacing.one,
  },
  // A slight press-in rather than only a fade; scaling doesn't move the layout around it.
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
});
