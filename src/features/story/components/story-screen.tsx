import { router, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Keyboard, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EmptyLayout } from '@/components/ui/empty-layout';
import { EmptyState } from '@/components/ui/empty-state';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { useScreenPadding } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ErrorState } from '@/components/ui/state-view';
import { ThemeWallpaper } from '@/components/ui/theme-wallpaper';
import { MaxContentWidth, MinTouchSize, Spacing, WideContentMaxWidth } from '@/constants/theme';
import { useCouple } from '@/features/couple';
import { useMilestones } from '@/features/milestones';
import { PlusLock, useRequirePlus } from '@/features/subscription';
import { useTheme } from '@/hooks/use-theme';
import { useTwoUp } from '@/hooks/use-two-up';
import { todayISO } from '@/lib/calendar';
import { tapFeedback } from '@/lib/haptics';
import { newId } from '@/lib/id';

import { createAlbum } from '../api/story-data';
import { useAlbumSummaries, useMemorySummaries, useStoryPeople } from '../hooks/use-story';
import { EMPTY_FILTER, isFiltering, matchesStoryFilter, showsMilestone, type StoryFilter } from '../lib/filters';
import type { AlbumSummary } from '../lib/summaries';
import { buildTimeline } from '../lib/timeline';
import { STORY_STRINGS } from '../strings';
import { AlbumNameDialog } from './album-name-dialog';
import { AlbumTile, NewAlbumTile } from './album-tile';
import { MemoryTimeline } from './memory-timeline';
import { StorySearch } from './story-search';
import { StorySkeleton } from './story-skeleton';

type StoryView = 'timeline' | 'albums' | 'favorites';

const VIEWS = [
  { value: 'timeline', label: STORY_STRINGS.views.timeline },
  { value: 'albums', label: STORY_STRINGS.views.albums },
  { value: 'favorites', label: STORY_STRINGS.views.favorites },
] as const;

type GridItem = { type: 'album'; album: AlbumSummary } | { type: 'new' } | { type: 'spacer'; key: string };

const openMemory = (id: string) => router.push({ pathname: '/memory/[id]', params: { id } });
const openMilestone = (id: string) => router.push(`/milestones/${id}` as Href);

/**
 * Our Story: the couple's scrapbook. A Playfair title with the count, Add memory and the scrapbook; Timeline / Albums /
 * Favorites; search with filters; and the timeline with milestone markers, the album grid or the favorites.
 */
export function StoryScreen() {
  const theme = useTheme();
  const padding = useScreenPadding('tab');
  // A wide screen (iPad, the open iPhone Duo) uses the same width as Home, Connect and Plans (owner, 2026-11-24: "it should
  // stretch full width like the other screens"): memories two to a row and albums three to a row. Phones are unchanged.
  const twoUp = useTwoUp();
  const albumColumns = twoUp ? 3 : 2;
  const memories = useMemorySummaries();
  const milestones = useMilestones();
  const albums = useAlbumSummaries();
  const couple = useCouple();
  const { byId: people } = useStoryPeople();
  const [view, setView] = useState<StoryView>('timeline');
  const [filter, setFilter] = useState<StoryFilter>(EMPTY_FILTER);
  const [naming, setNaming] = useState(false);
  const newAlbumId = useRef(newId());
  const gate = useRequirePlus();
  const albumsLocked = gate.locked('albums');

  const contentStyle = [styles.content, twoUp && styles.contentWide, { paddingTop: padding.paddingTop, paddingBottom: padding.paddingBottom, paddingLeft: padding.paddingLeft, paddingRight: padding.paddingRight }];
  const all = memories.data ?? [];

  // Free's 50: the 51st opens the paywall (the 50 stay readable and editable; see features/subscription).
  const addMemory = () => {
    if (!gate.requireRoom('memories', all.length)) return;
    tapFeedback();
    router.push('/memory/new');
  };
  // New albums are Plus; albums made on Plus stay readable and editable after it ends.
  const startNewAlbum = () =>
    gate.requirePlus('albums', () => {
      newAlbumId.current = newId();
      setNaming(true);
    });
  const changeView = (next: StoryView) => {
    if (next === 'albums' && albumsLocked && (albums.data?.length ?? 0) === 0) {
      gate.requirePlus('albums');
      return;
    }
    setView(next);
  };
  const views = VIEWS.map((option) => (option.value === 'albums' && albumsLocked ? { ...option, icon: 'lock' as const } : option));

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <View style={styles.titleText}>
          <ThemedText type="largeTitle" accessibilityRole="header">
            {STORY_STRINGS.tabTitle}
          </ThemedText>
          {all.length > 0 && (
            <ThemedText type="secondary" themeColor="textSecondary" tabular>
              {STORY_STRINGS.memoryCount(all.length)}
            </ThemedText>
          )}
        </View>
        {all.length > 0 && (
          <PlusLock locked={gate.locked('memory_map')}>
            <GlassIconButton icon="map-pin" color="primary" accessibilityLabel={STORY_STRINGS.map.open} onPress={() => gate.requirePlus('memory_map', () => router.push('/memory/map'))} />
          </PlusLock>
        )}
        {all.length > 0 && (
          <PlusLock locked={gate.locked('scrapbook')}>
            <GlassIconButton icon="book-open" color="primary" accessibilityLabel={STORY_STRINGS.makeScrapbook} onPress={() => gate.requirePlus('scrapbook', () => router.push('/scrapbook'))} />
          </PlusLock>
        )}
        <GlassIconButton icon="plus" tint="primary" accessibilityLabel={STORY_STRINGS.addMemory} onPress={addMemory} />
      </View>
      {(all.length > 0 || (albums.data?.length ?? 0) > 0) && (
        <SegmentedControl options={views} value={view} onChange={changeView} accessibilityLabel={STORY_STRINGS.views.label} />
      )}
      {view !== 'albums' && all.length > 0 && <StorySearch filter={filter} onChange={setFilter} memories={all} hideFavoritesChip={view === 'favorites'} />}
    </View>
  );

  const dialog = (
    <AlbumNameDialog
      visible={naming}
      title={STORY_STRINGS.albums.nameTitle}
      confirmLabel={STORY_STRINGS.albums.create}
      onSubmit={async (name, shared) => {
        const id = newAlbumId.current;
        await createAlbum(id, name, shared);
        setNaming(false);
        router.push({ pathname: '/albums/[id]', params: { id } });
      }}
      onCancel={() => setNaming(false)}
    />
  );

  if (memories.isPending || albums.isPending) {
    return (
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        <ThemeWallpaper />
        <View style={contentStyle}>
          {header}
          <StorySkeleton />
        </View>
      </View>
    );
  }

  if (memories.isError || albums.isError) {
    return (
      <ErrorState
        message={STORY_STRINGS.loadError}
        illustration={<Evy pose="sorry" size={120} />}
        onRetry={() => {
          void memories.refetch();
          void albums.refetch();
          void milestones.refetch();
        }}
      />
    );
  }

  // Nothing at all yet: Evy with her camera and the one next step.
  if (all.length === 0 && (albums.data?.length ?? 0) === 0) {
    return (
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        <ThemeWallpaper />
        <View style={[contentStyle, styles.grow]}>
          {header}
          <EmptyLayout>
            <EmptyState
              illustration={<Evy pose="memories" size={150} />}
              title={STORY_STRINGS.empty.title}
              message={STORY_STRINGS.empty.message}
              action={<Button title={STORY_STRINGS.addMemory} icon="plus" onPress={addMemory} />}
            />
          </EmptyLayout>
        </View>
      </View>
    );
  }

  if (view === 'albums') {
    const grid: GridItem[] = [...(albums.data ?? []).map((album): GridItem => ({ type: 'album', album })), { type: 'new' }];
    // A short last row would stretch its tiles across it; spacers keep every tile the same width.
    while (grid.length % albumColumns !== 0) grid.push({ type: 'spacer', key: `spacer-${grid.length}` });
    return (
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        <ThemeWallpaper />
        <FlatList
          // Lazy drawing: only what's near the screen is mounted (pictures included), a batch at a time as it scrolls.
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={process.env.EXPO_OS === 'android'}
          key={`albums-${albumColumns}`}
          data={grid}
          numColumns={albumColumns}
          keyExtractor={(item) => (item.type === 'album' ? item.album.id : item.type === 'spacer' ? item.key : item.type)}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={[contentStyle, styles.grid]}
          ListHeaderComponent={
            <View style={styles.albumsHeader}>
              {header}
              {/* One quiet line above the grid: how many albums, and Reorder at its end (owner, 2026-11-23: the old button
                  sat alone with a big gap under it). */}
              {(albums.data?.length ?? 0) > 0 && (
                <View style={styles.albumsBar}>
                  <ThemedText type="secondary" themeColor="textSecondary">
                    {STORY_STRINGS.albums.albumCount(albums.data?.length ?? 0)}
                  </ThemedText>
                  {(albums.data?.length ?? 0) > 1 && <Button title={STORY_STRINGS.albums.manage} variant="ghost" size="small" icon="arrow-up-down" onPress={() => router.push('/albums')} />}
                </View>
              )}
              {(albums.data?.length ?? 0) === 0 && (
                <EmptyState icon="album" title={STORY_STRINGS.empty.albumsTitle} message={STORY_STRINGS.empty.albumsMessage} />
              )}
            </View>
          }
          renderItem={({ item }) =>
            item.type === 'album' ? (
              <AlbumTile album={item.album} onPress={() => router.push({ pathname: '/albums/[id]', params: { id: item.album.id } })} />
            ) : item.type === 'new' ? (
              <NewAlbumTile onPress={startNewAlbum} locked={albumsLocked} />
            ) : (
              <View style={styles.spacer} />
            )
          }
        />
        {dialog}
      </View>
    );
  }

  const favorites = view === 'favorites';
  const shown = all.filter((memory) => (!favorites || memory.isFavorite) && matchesStoryFilter(memory, filter));
  const markers = favorites ? [] : (milestones.data ?? []).filter((milestone) => showsMilestone(milestone, filter));
  const rows = buildTimeline(shown, markers, todayISO());
  const filtering = isFiltering(filter);
  const noFavorites = favorites && !all.some((memory) => memory.isFavorite);

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
        <ThemeWallpaper />
      <MemoryTimeline
        key={view}
        rows={rows}
        people={couple.status === 'linked' ? people : undefined}
        onOpenMemory={openMemory}
        onOpenMilestone={openMilestone}
        contentContainerStyle={[contentStyle, styles.grow]}
        onScrollBeginDrag={Keyboard.dismiss}
        wide={twoUp}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            {header}
            {filtering && rows.length > 0 && (
              <View style={styles.results}>
                <ThemedText type="secondary" themeColor="textSecondary" tabular>
                  {STORY_STRINGS.search.results(shown.length)}
                </ThemedText>
                <Button title={STORY_STRINGS.search.clearAll} variant="ghost" size="small" onPress={() => setFilter(EMPTY_FILTER)} />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          all.length === 0 ? (
            <EmptyState
              illustration={<Evy pose="memories" size={150} />}
              title={STORY_STRINGS.empty.title}
              message={STORY_STRINGS.empty.message}
              action={<Button title={STORY_STRINGS.addMemory} icon="plus" onPress={addMemory} />}
              style={styles.empty}
            />
          ) : noFavorites ? (
            <EmptyState icon="heart" title={STORY_STRINGS.empty.favoritesTitle} message={STORY_STRINGS.empty.favoritesMessage} style={styles.empty} />
          ) : (
            <EmptyState
              icon="search"
              title={STORY_STRINGS.empty.noMatchTitle}
              message={STORY_STRINGS.empty.noMatchMessage}
              action={filtering ? <Button title={STORY_STRINGS.empty.clearFilters} variant="secondary" onPress={() => setFilter(EMPTY_FILTER)} /> : undefined}
              style={styles.empty}
            />
          )
        }
      />
      {dialog}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  contentWide: {
    maxWidth: WideContentMaxWidth,
  },
  grow: {
    flexGrow: 1,
  },
  header: {
    gap: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  titleText: {
    flex: 1,
  },
  listHeader: {
    gap: Spacing.two,
    paddingBottom: Spacing.one,
  },
  results: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  albumsHeader: {
    gap: Spacing.two,
  },
  albumsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MinTouchSize,
  },
  grid: {
    gap: Spacing.four,
  },
  gridRow: {
    gap: Spacing.three,
  },
  empty: {
    paddingVertical: Spacing.five,
  },
  spacer: {
    flex: 1,
  },
});
