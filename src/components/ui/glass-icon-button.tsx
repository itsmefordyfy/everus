import { GlassView } from 'expo-glass-effect';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { HeroInk, MinTouchSize, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { hasLiquidGlass } from './glass-surface';
import { Icon, type IconName } from './icon';
import { ripple, showsPressed } from './press';

export type GlassIconButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  /** The glyph; omit it when `glyph` draws something of its own. */
  icon?: IconName;
  /** Something other than an icon inside the circle (the heart lamp's mini lamp). */
  glyph?: ReactNode;
  /** Required: icon-only buttons have no visible text for screen readers. */
  accessibilityLabel: string;
  iconSize?: number;
  /** Glyph color; the text color by default. */
  color?: ThemeColor;
  /** Tints the glass (or the solid circle), e.g. `primary` for a main action. */
  tint?: ThemeColor;
  /**
   * `dark`: for controls over a photo, dark in both themes, with a white glyph. `theme` (default) follows the app's
   * light or dark mode.
   */
  appearance?: 'theme' | 'dark';
  /** Nudges the glyph sideways, in points, for a glyph that doesn't sit centered in its own box. */
  iconOffsetX?: number;
  /** Glyph color on the dark appearance; white by default. */
  iconTint?: string;
  /** The filled shape, for an "on" state. */
  iconFilled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const SIZE = MinTouchSize;

/**
 * A round control that floats: in-page header actions, and controls over a photo or the hero cover. iOS 26: Liquid
 * Glass (the brief keeps glass for floating controls). Android and older iOS: a solid circle on the card surface with a
 * soft shadow (or a dark scrim circle over photos), with Android's ripple. Buttons inside content use IconButton.
 */
export function GlassIconButton({ icon, glyph: custom, iconSize = 20, color = 'text', tint, appearance = 'theme', iconOffsetX = 0, iconFilled = false, iconTint, style, ...rest }: GlassIconButtonProps) {
  const theme = useTheme();
  const dark = appearance === 'dark';
  const nudge = iconOffsetX ? { transform: [{ translateX: iconOffsetX }] } : undefined;
  const glyph = custom ? custom : !icon ? null : dark ? (
    <Icon name={icon} size={iconSize} tint={iconTint ?? HeroInk.text} filled={iconFilled} style={nudge} />
  ) : (
    <Icon name={icon} size={iconSize} color={tint ? 'onPrimary' : color} filled={iconFilled} style={nudge} />
  );
  if (hasLiquidGlass) {
    return (
      // Round like the glass inside it, and a press only scales: fading a glass view's parent drew it as a square.
      <Pressable accessibilityRole="button" hitSlop={4} style={({ pressed }) => [styles.circle, pressed && styles.glassPressed, style]} {...rest}>
        {/* The glass rounds its own corners; it's never clipped, which would flatten it. */}
        <GlassView glassEffectStyle="regular" isInteractive colorScheme={dark ? 'dark' : 'auto'} tintColor={tint ? theme[tint] : undefined} style={styles.circle}>
          {glyph}
        </GlassView>
      </Pressable>
    );
  }
  // The pressable is the circle itself: a shadow drawn by a view inside it was cut off square at the pressable's edges
  // (Android clips to them in a screen header).
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={4}
      android_ripple={ripple(dark ? HeroInk.glass : theme.ripple, true)}
      style={({ pressed }) => [
        styles.circle,
        dark ? styles.darkFallback : { backgroundColor: tint ? theme[tint] : theme.backgroundElement, boxShadow: theme.shadowCard },
        showsPressed(pressed) && styles.pressed,
        style,
      ]}
      {...rest}>
      {glyph}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkFallback: {
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: HeroInk.chip,
    borderColor: HeroInk.glassBorder,
  },
  pressed: {
    opacity: 0.7,
  },
  glassPressed: {
    transform: [{ scale: 0.96 }],
  },
});
