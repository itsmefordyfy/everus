import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { IconSize, IconTileSize, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';

export type IconTileProps = {
  icon: IconName;
  /** The glyph's color; the accent by default. */
  color?: ThemeColor;
  /** The circle's color; the accent's soft tint by default. */
  background?: ThemeColor;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/** An icon on a soft circle, sized for rows and cards. */
export function IconTile({ icon, color = 'primary', background = 'primarySoft', size = IconTileSize, style }: IconTileProps) {
  const theme = useTheme();
  const glyph = size >= IconTileSize + 8 ? IconSize.tile : size >= IconTileSize ? IconSize.large : IconSize.medium;
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme[background] }, style]}>
      <Icon name={icon} size={glyph} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
