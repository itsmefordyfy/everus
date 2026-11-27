import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyLayout } from '@/components/ui/empty-layout';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { IconSize, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';
import { tapFeedback } from '@/lib/haptics';
import { track } from '@/lib/analytics';

import { useLocateMemories } from '../hooks/use-locate-memories';
import { useMemoryMap } from '../hooks/use-story';
import { MAP_AVAILABLE } from '../lib/map-support';
import { groupPins, mapCounts, pinCountBucket, regionFor, type PinGroup } from '../lib/memory-map';
import type { MemorySummary } from '../lib/types';
import { STORY_STRINGS } from '../strings';
import { MemoryMapCanvas } from './memory-map-canvas';
import { MemoryPicture } from './memory-picture';
import { PlaceCard } from './place-card';

const S = STORY_STRINGS.map;
const THUMB = 56;

type MapView = 'map' | 'list';

const VIEWS = [
  { value: 'map', label: S.views.map },
  { value: 'list', label: S.views.list },
] as const;

const openMemory = (id: string) => router.push({ pathname: '/memory/[id]', params: { id } });

const dateLine = (memory: MemorySummary) => [formatDate(memory.happenedOn, { month: 'long' }), memory.placeName?.trim()].filter(Boolean).join(' · ');

/** The place's name for a group: the first memory that has one. */
const nameOf = (group: PinGroup): string | null => group.memories.find((memory) => memory.placeName?.trim())?.placeName?.trim() ?? null;

function MemoryRow({ memory, onPress }: { memory: MemorySummary; onPress: () => void }) {
  return (
    <ListRow
      title={memory.title}
      subtitle={dateLine(memory)}
      leading={<MemoryPicture cover={memory.cover} thumb style={styles.thumb} />}
      onPress={onPress}
      accessibilityLabel={`${memory.title}, ${dateLine(memory)}`}
    />
  );
}

/**
 * The memory map (EverUs Pro): the memories that have a place, pinned where their photos were taken. The places come from
 * the coordinates each memory stored on this phone (and in the couple's own synced rows); nothing is looked up, no network
 * call is made and the phone's location is never asked for. The map is Apple Maps on iPhone and iPad; where it can't be
 * drawn (Android, a build without the native module) the same places are listed, and the List view is always one tap away
 * for people who can't use a map.
 */
export function MemoryMapScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const map = useMemoryMap();
  // Memories with a typed place but no coordinates get located by the phone's geocoder, so every one that can be is on the map.
  useLocateMemories(map.data?.unplaced);
  const [view, setView] = useState<MapView>('map');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);

  const loaded = !!map.data;
  const pinTotal = map.data?.pins.length ?? 0;
  const tracked = useRef(false);
  useEffect(() => {
    if (!loaded || tracked.current) return;
    tracked.current = true;
    track('memory_map_viewed', { pin_count_bucket: pinCountBucket(pinTotal) });
  }, [loaded, pinTotal]);

  const header = <Stack.Screen options={{ title: S.title }} />;

  if (map.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (map.isError) {
    return (
      <>
        {header}
        <ErrorState message={S.loadError} illustration={<Evy pose="sorry" size={120} />} onRetry={() => void map.refetch()} />
      </>
    );
  }

  const { pins, unlocated, unplaced } = map.data;
  const groups = groupPins(pins);
  const counts = mapCounts(groups, unlocated);
  const region = regionFor(groups);
  const selected = groups.find((group) => group.key === selectedKey) ?? null;
  const drawMap = MAP_AVAILABLE && !mapFailed && view === 'map' && region !== null;
  const unavailable = !MAP_AVAILABLE ? (process.env.EXPO_OS === 'ios' ? S.noMapIos : S.noMapAndroid) : mapFailed ? S.noMapFailed : null;

  // Nothing is pinned yet: say how a place gets attached, and how many memories are waiting for one.
  if (!region) {
    return (
      <>
        {header}
        <Screen variant="stack" wallpaper={false} contentStyle={styles.grow}>
          <EmptyLayout>
            <EmptyState
              illustration={<Evy pose="memories" size={150} />}
              title={S.empty.title}
              message={S.empty.message}
              action={<Button title={S.empty.addMemory} icon="plus" onPress={() => router.replace('/memory/new')} />}
            />
          </EmptyLayout>
        </Screen>
      </>
    );
  }

  // The count and the Map / List switch: one card, floating over the map and leading the list.
  const summaryCard = (
    <Card style={styles.floatCard}>
      <View style={styles.floatRow}>
        <Icon name="map-pin" size={IconSize.medium} color="primary" />
        <ThemedText type="cardTitle" tabular accessibilityRole="header" style={styles.floatTitle} numberOfLines={1}>
          {S.count(counts.memories, counts.places)}
        </ThemedText>
      </View>
      {MAP_AVAILABLE && !mapFailed && (
        <SegmentedControl
          options={VIEWS}
          value={view}
          onChange={(next) => {
            setView(next);
            setSelectedKey(null);
          }}
          accessibilityLabel={S.views.label}
        />
      )}
    </Card>
  );
  // Memories with no place yet: one quiet line with its button at the end, never a wrapped sentence beside a link.
  const unlocatedCard =
    unlocated > 0 ? (
      <Card style={styles.unlocatedCard}>
        <Icon name="info" size={IconSize.medium} color="textSecondary" />
        <ThemedText type="secondary" themeColor="textSecondary" tabular style={styles.unlocatedText} numberOfLines={2}>
          {S.unlockedShort(unlocated)}
        </ThemedText>
        <Button
          title={S.seeThem}
          variant="ghost"
          size="small"
          onPress={() => {
            // They are all in the List view's last section: nothing is hidden from the map screen.
            setView('list');
            setSelectedKey(null);
          }}
        />
      </Card>
    ) : null;

  if (drawMap) {
    return (
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        {header}
        <View style={styles.mapFrame}>
          <MemoryMapCanvas
            groups={groups}
            region={region}
            selectedKey={selected?.key ?? null}
            onSelect={(group) => {
              if (group.key === selectedKey) return;
              tapFeedback();
              setSelectedKey(group.key);
            }}
            onDeselect={() => setSelectedKey(null)}
            onFailed={() => setMapFailed(true)}
          />
          {/* Over the map, not above it: the count and the Map / List switch float on a card, so the map runs to the edges. */}
          <View style={[styles.floatTop, { paddingTop: Spacing.two }]} pointerEvents="box-none">
            {summaryCard}
          </View>
          <View style={[styles.floatBottom, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]} pointerEvents="box-none">
            {selected ? (
              <PlaceCard group={selected} onClose={() => setSelectedKey(null)} onOpenMemory={openMemory} />
            ) : (
              unlocatedCard
            )}
          </View>
        </View>
      </View>
    );
  }

  // The list: every place with its memories. The accessible way through the map, and the whole screen where no map can be drawn.
  return (
    <>
      {header}
      <Screen variant="stack" wallpaper={false}>
        {summaryCard}
        {unavailable && <Notice tone="info" message={unavailable} />}
        {groups.map((group) => {
          const name = nameOf(group);
          return (
            <View key={group.key} style={styles.group}>
              <View style={styles.groupHead}>
                <Icon name="map-pin" size={IconSize.small} color="primary" />
                <ThemedText type="label" accessibilityRole="header" style={styles.groupName} numberOfLines={1}>
                  {name ?? S.place(null, group.memories.length)}
                </ThemedText>
                <ThemedText type="caption" themeColor="textSecondary" tabular>
                  {S.memoriesCount(group.memories.length)}
                </ThemedText>
              </View>
              <Card padded={false} style={styles.groupCard}>
                {group.memories.map((memory, index) => (
                  <View key={memory.id}>
                    {index > 0 && <View style={[styles.rule, { backgroundColor: theme.border }]} />}
                    <MemoryRow memory={memory} onPress={() => openMemory(memory.id)} />
                  </View>
                ))}
              </Card>
            </View>
          );
        })}
        {unplaced.length > 0 && (
          <View style={styles.group}>
            <View style={styles.groupHead}>
              <Icon name="info" size={IconSize.small} color="textSecondary" />
              <ThemedText type="label" accessibilityRole="header" style={styles.groupName} numberOfLines={1}>
                {S.noPlace}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary" tabular>
                {S.memoriesCount(unplaced.length)}
              </ThemedText>
            </View>
            <Card padded={false} style={styles.groupCard}>
              {unplaced.map((memory, index) => (
                <View key={memory.id}>
                  {index > 0 && <View style={[styles.rule, { backgroundColor: theme.border }]} />}
                  <MemoryRow memory={memory} onPress={() => openMemory(memory.id)} />
                </View>
              ))}
            </Card>
            <ThemedText type="caption" themeColor="textSecondary" style={styles.noPlaceHint}>
              {S.noPlaceHint}
            </ThemedText>
          </View>
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  grow: { flexGrow: 1 },
  unlocatedText: { flexShrink: 1 },
  mapFrame: { flex: 1, overflow: 'hidden' },
  floatTop: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: Spacing.three, alignItems: 'center' },
  floatBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: Spacing.three, alignItems: 'center' },
  floatCard: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.two },
  floatRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  floatTitle: { flex: 1 },
  unlocatedCard: { width: '100%', maxWidth: MaxContentWidth, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.three },
  thumb: { width: THUMB, height: THUMB, borderRadius: Radius.chip, overflow: 'hidden' },
  group: { gap: Spacing.two, marginTop: Spacing.two },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one + Spacing.half, paddingHorizontal: Spacing.one },
  groupName: { flex: 1 },
  noPlaceHint: { paddingHorizontal: Spacing.one },
  rule: { height: StyleSheet.hairlineWidth, marginLeft: THUMB + Spacing.three * 2 },
  groupCard: { overflow: 'hidden' },
});
