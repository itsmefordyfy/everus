import { StyleSheet, Text, type TextProps } from 'react-native';

import { Typography, type ThemeColor, type TypographyRole } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextType = TypographyRole;

export type ThemedTextProps = TextProps & {
  /** The role in the type scale (constants/theme `Typography`); `body` by default. */
  type?: ThemedTextType;
  themeColor?: ThemeColor;
  /** Tabular digits keep counters and amounts from jittering as values change (`figure` roles have them already). */
  tabular?: boolean;
};

/**
 * The big roles stop growing at 1.6× the phone's text size, so a large Dynamic Type setting still fits a heading or a
 * counter in its card; every other role scales freely.
 */
const MAX_SCALE: Partial<Record<ThemedTextType, number>> = { display: 1.5, largeTitle: 1.6, title: 1.6, figure: 1.5, figureSmall: 1.8 };

export function ThemedText({ style, type = 'body', themeColor, tabular, maxFontSizeMultiplier, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  const requested: ThemeColor = themeColor ?? (type === 'link' ? 'primaryText' : 'text');
  // The accent as text always uses its text step, which is checked for contrast on every surface.
  const color: ThemeColor = requested === 'primary' ? 'primaryText' : requested;

  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? MAX_SCALE[type]}
      style={[{ color: theme[color] }, styles.base, Typography[type], tabular && styles.tabular, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    // Android pads text above and below for accents by default; iOS doesn't, so the same line
    // height laid out taller on Android and text sat lower in buttons and rows.
    includeFontPadding: false,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
