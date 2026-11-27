import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PrivateBadge } from '@/components/ui/private-badge';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ripple, showsPressed } from '@/components/ui/press';
import { IconSize, Radius, Spacing } from '@/constants/theme';
import { PlusBadge } from '@/features/subscription';
import { useTheme } from '@/hooks/use-theme';

import type { AlbumSummary } from '../lib/summaries';
import { STORY_STRINGS } from '../strings';
import { MemoryPicture } from './memory-picture';

export type AlbumTileProps = {
  album: AlbumSummary;
  onPress: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** An album in a grid: its cover (square, photo-card corners) over its name and how many memories it holds. */
export function AlbumTile({ album, onPress, onLongPress, style }: AlbumTileProps) {
  const theme = useTheme();
  const count = STORY_STRINGS.albums.count(album.count);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={STORY_STRINGS.albums.open(album.title, count)}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={ripple(theme.ripple)}
      style={({ pressed }) => [styles.tile, showsPressed(pressed) && styles.pressed, style]}>
      <View style={[styles.cover, { boxShadow: theme.shadowCard }]}>
        {album.cover ? (
          <MemoryPicture cover={album.cover} thumb style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.empty, { backgroundColor: theme.backgroundSecondary }]}>
            <Icon name="album" size={IconSize.tile} color="primary" />
          </View>
        )}
      </View>
      <View style={styles.text}>
        <ThemedText type="cardTitle" numberOfLines={1}>
          {album.title}
        </ThemedText>
        {album.isPrivate && <PrivateBadge />}
        <ThemedText type="caption" themeColor="textSecondary" tabular>
          {count}
        </ThemedText>
      </View>
    </Pressable>
  );
}

export type NewAlbumTileProps = {
  onPress: () => void;
  /** New albums are part of EverUs Plus and this couple doesn't have it: the Plus pill under the label. */
  locked?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** The grid's last tile: a dashed square that makes a new album. */
export function NewAlbumTile({ onPress, locked = false, style }: NewAlbumTileProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={STORY_STRINGS.albums.newAlbum}
      onPress={onPress}
      android_ripple={ripple(theme.ripple)}
      style={({ pressed }) => [styles.tile, showsPressed(pressed) && styles.pressed, style]}>
      <View style={[styles.cover, styles.empty, styles.dashed, { borderColor: theme.dustyPink }]}>
        <Icon name="plus" size={IconSize.tile} color="primary" />
      </View>
      <View style={styles.text}>
        <ThemedText type="cardTitle" themeColor="primaryText" numberOfLines={1}>
          {STORY_STRINGS.albums.newAlbum}
        </ThemedText>
        {locked && <PlusBadge style={styles.badge} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.85,
  },
  cover: {
    aspectRatio: 1,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashed: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  text: {
    gap: Spacing.half,
    paddingHorizontal: Spacing.one,
  },
  badge: {
    alignSelf: 'flex-start',
  },
});
