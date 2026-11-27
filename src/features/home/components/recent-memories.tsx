import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ripple, showsPressed } from '@/components/ui/press';
import { Section } from '@/components/ui/section';
import { Radius, Spacing } from '@/constants/theme';
import { MediaImage } from '@/features/couple';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';

import type { HomeMemory } from '../lib/summary';
import { HOME_STRINGS } from '../strings';

export type RecentMemoriesProps = {
  memories: readonly HomeMemory[];
  /** Side padding of the page, so the strip runs edge to edge but starts in line with the content. */
  inset: number;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
};

const TILE_WIDTH = 136;
const TILE_HEIGHT = 176;

/** The newest memories as a strip of photo tiles, sideways; See all opens Our Story. */
export function RecentMemories({ memories, inset, onOpen, onSeeAll }: RecentMemoriesProps) {
  if (memories.length === 0) return null;
  return (
    <Section title={HOME_STRINGS.recent.title} actionLabel={HOME_STRINGS.recent.seeAll} onAction={onSeeAll}>
      <FlatList
        horizontal
        data={memories}
        keyExtractor={(memory) => memory.id}
        renderItem={({ item }) => <Tile memory={item} onPress={() => onOpen(item.id)} />}
        showsHorizontalScrollIndicator={false}
        // Bleeds to the screen's edges while the first tile lines up with the page's content.
        style={{ marginHorizontal: -inset }}
        contentContainerStyle={[styles.strip, { paddingHorizontal: inset }]}
      />
    </Section>
  );
}

function Tile({ memory, onPress }: { memory: HomeMemory; onPress: () => void }) {
  const theme = useTheme();
  const day = formatDate(memory.happened_on, { month: 'short' });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${memory.title}, ${day}`}
      onPress={onPress}
      android_ripple={ripple(theme.ripple)}
      style={({ pressed }) => [styles.tile, showsPressed(pressed) && styles.pressed]}>
      <View style={[styles.photo, { backgroundColor: theme.backgroundSecondary }]}>
        {memory.cover ? (
          <MediaImage table="memory_media" column="uri" rowId={memory.cover.mediaId} stored={memory.cover.uri} thumb style={StyleSheet.absoluteFill} />
        ) : (
          <View style={styles.wordsOnly}>
            <Icon name="quote" size={18} color="dustyPink" />
            <ThemedText type="date" numberOfLines={4}>
              {memory.caption ?? memory.title}
            </ThemedText>
          </View>
        )}
      </View>
      <ThemedText type="secondarySemiBold" numberOfLines={1}>
        {memory.title}
      </ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {day}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    gap: Spacing.three,
  },
  tile: {
    width: TILE_WIDTH,
    gap: Spacing.one,
  },
  photo: {
    width: TILE_WIDTH,
    height: TILE_HEIGHT,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    marginBottom: Spacing.one,
  },
  wordsOnly: {
    flex: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    justifyContent: 'flex-end',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
