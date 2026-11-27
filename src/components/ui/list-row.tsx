import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconSize, IconTileSize, MinTouchSize, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ripple } from './press';
import { useGuardedPress } from './swipe-press-guard';

export type ListRowProps = {
  title: string;
  /** Lines the title may take before it's cut (1 by default). */
  titleLines?: number;
  subtitle?: string;
  /** More content under the subtitle, inside the row. */
  detail?: ReactNode;
  icon?: IconName;
  iconColor?: ThemeColor;
  iconBackground?: ThemeColor;
  /** Custom leading content (e.g. a photo or an avatar) shown instead of `icon`. */
  leading?: ReactNode;
  /** Right-aligned content such as a value, a badge or a switch. */
  trailing?: ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  accessibilityLabel?: string;
  /** A choice in a list (Appearance): screen readers say it's the selected one. */
  selected?: boolean;
  /** One of several that can be on (a checklist): read as a checkbox, ticked or not. */
  checked?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** One row in a list or settings group: an icon on a soft circle, a title and subtitle, and whatever sits at its end. */
export function ListRow({ title, titleLines = 1, subtitle, detail, icon, iconColor = 'primary', iconBackground = 'primarySoft', leading, trailing, onPress, showChevron = !!onPress, accessibilityLabel, selected, checked, style }: ListRowProps) {
  // Inside a swipeable row, a swipe mustn't also tap it (see SwipeableRow).
  const pressHandlers = useGuardedPress(onPress);
  const theme = useTheme();

  const content = (
    <>
      {leading ??
        (icon && (
          <View style={[styles.iconWrap, { backgroundColor: theme[iconBackground] }]}>
            <Icon name={icon} size={IconSize.medium} color={iconColor} />
          </View>
        ))}
      <View style={styles.text}>
        <ThemedText type="bodySemiBold" numberOfLines={titleLines}>
          {title}
        </ThemedText>
        {subtitle && (
          <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={2}>
            {subtitle}
          </ThemedText>
        )}
        {detail}
      </View>
      {trailing}
      {showChevron && <Icon name="chevron-right" size={IconSize.medium} color="textTertiary" />}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, style]}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      accessibilityState={checked !== undefined ? { checked } : selected === undefined ? undefined : { selected }}
      {...pressHandlers}
      android_ripple={ripple(theme.ripple)}
      style={({ pressed }) => [styles.row, pressed && process.env.EXPO_OS !== 'android' && { backgroundColor: theme.backgroundSelected }, style]}>
      {content}
    </Pressable>
  );
}

/** Where a row's text starts, so dividers can begin there (iOS grouped lists). */
export const ListRowTextInset = Spacing.three + (IconTileSize - 4) + Spacing.three;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: MinTouchSize + 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  iconWrap: {
    width: IconTileSize - 4,
    height: IconTileSize - 4,
    borderRadius: (IconTileSize - 4) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
