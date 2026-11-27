import type { StyleProp, ViewStyle } from 'react-native';

import { IconStroke, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ICONS, type IconName } from './icon-set';

export type { IconName } from './icon-set';

export type IconProps = {
  name: IconName;
  size?: number;
  color?: ThemeColor;
  /** Fixed color for icons on photos or fixed-color surfaces, where theme colors don't apply. */
  tint?: string;
  /** The shape filled in, for an "on" state (a favorite heart, a chosen star). */
  filled?: boolean;
  /** The outline's weight; the app's `IconStroke` by default. */
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * A Lucide outline icon (the brief), the same on iOS and Android. Decorative: the control around it carries the label.
 * `color="primary"` draws in the accent's text step, which reads on every surface.
 */
export function Icon({ name, size = 20, color = 'text', tint, filled = false, strokeWidth = IconStroke, style }: IconProps) {
  const theme = useTheme();
  const themed = color === 'primary' ? 'primaryText' : color;
  const ink = tint ?? theme[themed];
  const Glyph = ICONS[name];
  return <Glyph size={size} color={ink} strokeWidth={strokeWidth} fill={filled ? ink : 'none'} style={style} accessible={false} importantForAccessibility="no" />;
}
