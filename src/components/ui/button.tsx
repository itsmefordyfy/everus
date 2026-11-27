import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ButtonHeight, ButtonHeightSmall, IconSize, Radius, Spacing, type ThemeColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { Icon, type IconName } from './icon';
import { ripple, showsPressed } from './press';
import { UI_STRINGS } from './strings';

/**
 * `primary`: the accent's fill with its ink (the one main action on a screen). `secondary`: the accent's soft tint with
 * its text color (supporting actions). `outline`: the card surface with a hairline (a quiet choice beside a primary).
 * `ghost`: text only. `danger`: remove and delete.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'medium' | 'small';

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  /** The icon's own color in place of the button's ink, and its filled shape for an "on" state. */
  iconColor?: string;
  iconFilled?: boolean;
  loading?: boolean;
  /**
   * Part of the paid plan and this person doesn't have it: the button looks like any other (so Free sees what is there),
   * with a small lock after its words, and its tap goes to the paywall. Never put a separate "Pro" tag beside a button.
   */
  locked?: boolean;
  style?: StyleProp<ViewStyle>;
};

type Look = { fill: string | null; ink: string; border?: string };

function lookFor(variant: ButtonVariant, theme: ThemeColors): Look {
  switch (variant) {
    case 'primary':
      return { fill: theme.primary, ink: theme.onPrimary };
    case 'secondary':
      return { fill: theme.primarySoft, ink: theme.primaryText };
    case 'outline':
      return { fill: theme.backgroundElement, ink: theme.text, border: theme.border };
    case 'ghost':
      return { fill: null, ink: theme.primaryText };
    case 'danger':
      return { fill: theme.statusDangerSoft, ink: theme.danger };
  }
}

/**
 * Every text button: a solid rounded rectangle (14 pt corners, the brief), the same on iOS and Android. Liquid Glass is
 * kept for the tab bar and controls over photos, so buttons in content stay solid. A primary tap gives a light haptic.
 */
export function Button({ title, variant = 'primary', size = 'medium', icon, iconColor, iconFilled = false, loading = false, locked = false, disabled, style, onPress, ...rest }: ButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled || loading;
  // Disabled reads as disabled by color, not just a fade: a neutral fill and the muted ink.
  const look: Look = disabled && variant !== 'ghost' ? { fill: theme.backgroundSelected, ink: theme.textTertiary } : lookFor(variant, theme);
  const small = size === 'small';

  // A ghost button has no surface, so no visible padding: its label lines up with the content beside it. The room the
  // padding gave the finger comes back as hit slop.
  const bare = variant === 'ghost';
  const padding = small ? Spacing.three : Spacing.four;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={locked ? UI_STRINGS.lockedHint : undefined}
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      hitSlop={bare ? { left: padding, right: padding, top: small ? 8 : 0, bottom: small ? 8 : 0 } : small ? 8 : undefined}
      android_ripple={bare ? undefined : ripple(theme.ripple)}
      onPress={(event) => {
        if (variant === 'primary') tapFeedback();
        onPress?.(event);
      }}
      style={({ pressed }) => [
        styles.base,
        small ? styles.small : styles.medium,
        look.fill !== null && { backgroundColor: look.fill },
        look.border && { borderWidth: StyleSheet.hairlineWidth, borderColor: look.border },
        (showsPressed(pressed) || (bare && pressed)) && styles.pressed,
        style,
      ]}
      {...rest}>
      {/* Padding inside the content, so two `flex: 1` buttons side by side come out the same width. */}
      <View style={[styles.content, !bare && { paddingHorizontal: padding }]}>
        {loading ? <ActivityIndicator size="small" color={look.ink} /> : icon && <Icon name={icon} size={small ? IconSize.small : IconSize.medium} tint={iconColor ?? look.ink} filled={iconFilled} />}
        <ThemedText type={small ? 'secondarySemiBold' : 'button'} style={[styles.label, { color: look.ink }]} numberOfLines={2}>
          {title}
        </ThemedText>
        {locked && !loading && <Icon name="lock" size={small ? 12 : 14} tint={look.ink} strokeWidth={2.25} />}
      </View>
    </Pressable>
  );
}

export type PrimaryButtonProps = Omit<ButtonProps, 'variant'>;

/** The one main action on a screen (the brief's PrimaryButton). */
export function PrimaryButton(props: PrimaryButtonProps) {
  return <Button {...props} variant="primary" />;
}

export type SecondaryButtonProps = Omit<ButtonProps, 'variant'>;

/** A supporting action beside or under the primary one (the brief's SecondaryButton). */
export function SecondaryButton(props: SecondaryButtonProps) {
  return <Button {...props} variant="secondary" />;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.button,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    // Keeps Android's ripple inside the rounded corners (buttons carry no shadow to clip).
    overflow: 'hidden',
  },
  medium: {
    minHeight: ButtonHeight,
  },
  small: {
    minHeight: ButtonHeightSmall,
    borderRadius: Radius.chip,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  // A label that wraps (large text) stays centered.
  label: {
    flexShrink: 1,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});
