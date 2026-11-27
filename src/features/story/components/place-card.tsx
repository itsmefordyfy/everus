import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { Radius, Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/calendar';

import { useMemoryDetail } from '../hooks/use-story';
import type { PinGroup } from '../lib/memory-map';
import type { MemoryCover, MemorySummary } from '../lib/types';
import { STORY_STRINGS } from '../strings';
import { MemoryPicture } from './memory-picture';

const S = STORY_STRINGS.map;
const TILE = 108;

export type PlaceCardProps = {
  group: PinGroup;
  onClose: () => void;
  onOpenMemory: (id: string) => void;
};

type Tile = { key: string; cover: MemoryCover | null; label: string | null; memoryId: string };

const dateLine = (memory: MemorySummary) => [formatDate(memory.happenedOn, { month: 'long' }), memory.placeName?.trim()].filter(Boolean).join(' · ');

/** The place's name for a group: the first memory that has one. */
const nameOf = (group: PinGroup): string | null => group.memories.find((memory) => memory.placeName?.trim())?.placeName?.trim() ?? null;

/**
 * What a tapped pin opens (owner, 2026-11-25: "it should show the photos taken here"): the photos from that place in a
 * strip you can slide, each opening its memory. One memory shows all of its own photos; a place with several shows each
 * memory's picture with its name under it.
 */
export function PlaceCard({ group, onClose, onOpenMemory }: PlaceCardProps) {
  const first = group.memories[0];
  const many = group.memories.length > 1;
  // One memory's own photos come from its detail; the strip shows its cover while that loads.
  const detail = useMemoryDetail(many ? '' : first.id);

  let tiles: Tile[];
  if (many) {
    tiles = group.memories.map((memory) => ({ key: memory.id, cover: memory.cover, label: memory.title, memoryId: memory.id }));
  } else {
    const media = detail.data?.media ?? [];
    tiles = media.length
      ? media.map((row) => ({
          key: row.id,
          cover: { mediaId: row.id, kind: row.kind, uri: row.uri, thumbUri: row.thumb_uri, width: row.width, height: row.height, durationMs: row.duration_ms },
          label: null,
          memoryId: first.id,
        }))
      : [{ key: first.id, cover: first.cover, label: null, memoryId: first.id }];
  }
  const photoTotal = group.memories.reduce((sum, memory) => sum + memory.photoCount + memory.videoCount, 0);

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.title}>
          <ThemedText type="cardTitle" accessibilityRole="header" numberOfLines={2}>
            {many ? S.place(nameOf(group), group.memories.length) : first.title}
          </ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={1}>
            {many ? S.photosHere(photoTotal) : dateLine(first)}
          </ThemedText>
        </View>
        <IconButton icon="x" accessibilityLabel={S.closeCard} onPress={onClose} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} nestedScrollEnabled>
        {tiles.map((tile) => (
          <Pressable
            key={tile.key}
            accessibilityRole="button"
            accessibilityLabel={tile.label ? S.openNamed(tile.label) : S.openNamed(first.title)}
            onPress={() => onOpenMemory(tile.memoryId)}
            style={styles.tile}>
            <MemoryPicture cover={tile.cover} thumb style={styles.photo} />
            {tile.label ? (
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                {tile.label}
              </ThemedText>
            ) : null}
          </Pressable>
        ))}
      </ScrollView>

      {!many && <Button title={S.openMemory} icon="arrow-right" onPress={() => onOpenMemory(first.id)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', gap: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  title: { flex: 1, gap: Spacing.half },
  strip: { gap: Spacing.two },
  tile: { width: TILE, gap: Spacing.one },
  photo: { width: TILE, height: TILE, borderRadius: Radius.chip, overflow: 'hidden' },
});
