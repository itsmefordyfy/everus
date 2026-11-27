import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

export type BadgeProps = {
  label: string;
  color: ThemeColor;
  background: ThemeColor;
  /** A glyph in place of the status dot (Plus's crown, a lock). */
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
};

/**
 * Status as a dot + label + color, so meaning never rests on color alone. The pill keeps its own size inside a plain
 * wrapper that takes the parent's alignment, so it isn't stretched in a column.
 */
export function Badge({ label, color, background, icon, style }: BadgeProps) {
  const theme = useTheme();
  return (
    <View style={style}>
      <View style={[styles.badge, { backgroundColor: theme[background] }]}>
        {icon ? <Icon name={icon} size={12} color={color} /> : <View style={[styles.dot, { backgroundColor: theme[color === 'primary' ? 'primaryText' : color] }]} />}
        <ThemedText type="caption" themeColor={color}>
          {label}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
