import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { HeroInk, PhotoScrim, Radius, Spacing } from '@/constants/theme';
import { MediaImage } from '@/features/couple';
import { formatDate } from '@/lib/calendar';

import type { HomeMemory } from '../lib/summary';
import { HOME_STRINGS } from '../strings';

export type FeaturedMemoryCardProps = {
  memory: HomeMemory;
  onPress: () => void;
};

const FRAME_MAX_HEIGHT = 480;

const longDay = (day: string) => formatDate(day, { month: 'long' });

/** One memory, large: its photo with the title and day over a soft scrim; a memory without a photo reads as words. */
export function FeaturedMemoryCard({ memory, onPress }: FeaturedMemoryCardProps) {
  const label = HOME_STRINGS.featured.open(memory.title);
  // The photo is 4:5 up to FRAME_MAX_HEIGHT, then keeps the card's full width and just stops growing. An
  // `aspectRatio` with a `maxHeight` narrowed the card instead, leaving it short of its column on iPad.
  const [frameWidth, setFrameWidth] = useState(0);
  const frameHeight = frameWidth ? Math.min(frameWidth * 1.25, FRAME_MAX_HEIGHT) : FRAME_MAX_HEIGHT;
  if (!memory.cover) {
    return (
      <Card shape="hero" onPress={onPress} accessibilityLabel={label} tone="backgroundSecondary" style={styles.textCard}>
        {memory.is_favorite === 1 && <FavoriteMark />}
        <ThemedText type="title">{memory.title}</ThemedText>
        {memory.caption && (
          <ThemedText type="special" themeColor="textSecondary" numberOfLines={4}>
            {memory.caption}
          </ThemedText>
        )}
        <ThemedText type="date" themeColor="textSecondary">
          {[longDay(memory.happened_on), memory.place_name].filter(Boolean).join(' · ')}
        </ThemedText>
      </Card>
    );
  }
  return (
    <Card shape="hero" padded={false} onPress={onPress} accessibilityLabel={label}>
      <View style={[styles.frame, { height: frameHeight }]} onLayout={(event) => setFrameWidth(event.nativeEvent.layout.width)}>
        <MediaImage table="memory_media" column="uri" rowId={memory.cover.mediaId} stored={memory.cover.uri} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={[...PhotoScrim.colors]} locations={[...PhotoScrim.locations]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        {memory.is_favorite === 1 && (
          <View style={styles.badge}>
            <FavoriteMark onPhoto />
          </View>
        )}
        <View style={styles.words}>
          <ThemedText type="title" style={styles.ink} numberOfLines={2}>
            {memory.title}
          </ThemedText>
          <ThemedText type="date" style={styles.muted} numberOfLines={1}>
            {[longDay(memory.happened_on), memory.place_name].filter(Boolean).join(' · ')}
          </ThemedText>
        </View>
      </View>
    </Card>
  );
}

function FavoriteMark({ onPhoto = false }: { onPhoto?: boolean }) {
  return (
    <View style={[styles.favorite, onPhoto && styles.favoriteOnPhoto]}>
      <Icon name="star" size={12} filled {...(onPhoto ? { tint: HeroInk.text } : { color: 'primary' as const })} />
      <ThemedText type="caption" themeColor={onPhoto ? undefined : 'primary'} style={onPhoto ? styles.ink : undefined}>
        {HOME_STRINGS.featured.favorite}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  words: {
    padding: Spacing.four,
    gap: Spacing.one,
  },
  ink: {
    color: HeroInk.text,
  },
  muted: {
    color: HeroInk.muted,
  },
  badge: {
    position: 'absolute',
    top: Spacing.three,
    left: Spacing.three,
  },
  favorite: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
  },
  favoriteOnPhoto: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
    backgroundColor: HeroInk.chip,
  },
  textCard: {
    gap: Spacing.two,
    paddingVertical: Spacing.five,
  },
});
