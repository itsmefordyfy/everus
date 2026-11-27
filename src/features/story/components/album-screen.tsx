import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Evy } from '@/components/evy';
import { HeaderIconButton } from '@/components/header-icon-button';
import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { ripple, showsPressed } from '@/components/ui/press';
import { useScreenPadding } from '@/components/ui/screen';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { HeroInk, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useViewport } from '@/hooks/use-viewport';
import { formatDate } from '@/lib/calendar';
import { tapFeedback } from '@/lib/haptics';

import { isShared } from '@/lib/sharing';
import { addToAlbum, deleteAlbum, removeFromAlbum, renameAlbum, setAlbumCover } from '../api/story-data';
import { useAlbumDetail, useMemorySummaries } from '../hooks/use-story';
import { mosaicBlock, mosaicChunks } from '../lib/mosaic';
import type { MemorySummary } from '../lib/types';
import { headerRightOptions } from '../navigation';
import { STORY_STRINGS } from '../strings';
import { AlbumNameDialog } from './album-name-dialog';
import { MemoryPicture } from './memory-picture';

export type AlbumScreenProps = {
  albumId: string;
  /** Opens straight into choosing memories (from Manage albums). */
  startChoosing?: boolean;
};

const COLUMNS = 3;
const GAP = Spacing.one;

/**
 * One album: its memories as a photo mosaic, one big tile among the regular ones like Instagram's Explore (tap to open, hold
 * for cover or remove). "Add memories" switches to every
 * memory with a tick on those in the album; a tap adds or takes out at once.
 */
export function AlbumScreen({ albumId, startChoosing = false }: AlbumScreenProps) {
  const theme = useTheme();
  const viewport = useViewport();
  const padding = useScreenPadding('stack');
  const detail = useAlbumDetail(albumId);
  const all = useMemorySummaries();
  const [choosing, setChoosing] = useState(startChoosing);
  const [menu, setMenu] = useState(false);
  const [itemMenu, setItemMenu] = useState<MemorySummary | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  const title = detail.data?.album.title ?? '';
  const header = (
    <Stack.Screen
      options={{
        title: choosing ? STORY_STRINGS.albums.choose : title,
        ...headerRightOptions(
          choosing ? (
            <Button title={STORY_STRINGS.albums.done} size="small" variant="secondary" onPress={() => setChoosing(false)} />
          ) : (
            <HeaderIconButton icon="ellipsis" accessibilityLabel={STORY_STRINGS.albums.actions(title)} onPress={() => setMenu(true)} />
          ),
        ),
      }}
    />
  );

  if (detail.isPending || all.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (detail.isError || all.isError) {
    return (
      <>
        {header}
        <ErrorState
          illustration={<Evy pose="sorry" size={120} />}
          onRetry={() => {
            void detail.refetch();
            void all.refetch();
          }}
        />
      </>
    );
  }
  if (!detail.data) {
    return (
      <>
        {header}
        <NotFoundState icon="album" title={STORY_STRINGS.albums.notFound} />
      </>
    );
  }

  const { album, summary, memories } = detail.data;
  const members = new Set(summary.memoryIds);
  const shown = choosing ? all.data : memories;
  const contentWidth = Math.min(viewport.width, MaxContentWidth) - padding.paddingLeft - padding.paddingRight;
  const tile = Math.floor((contentWidth - GAP * (COLUMNS - 1)) / COLUMNS);

  const run = (task: () => Promise<void>) => {
    setProblem(false);
    task().catch(() => setProblem(true));
  };

  const toggle = (memory: MemorySummary) => {
    tapFeedback();
    run(() => (members.has(memory.id) ? removeFromAlbum(album.id, memory.id) : addToAlbum(album.id, memory.id)));
  };

  /** One memory's tile, at the size and place it is given (a grid cell, or a rectangle of the mosaic). */
  const renderTile = (item: MemorySummary, frame: ViewStyle, big = false) => {
    const inAlbum = members.has(item.id);
    const label = [item.title, formatDate(item.happenedOn, { month: 'long' }), choosing ? (inAlbum ? STORY_STRINGS.albums.inAlbum : STORY_STRINGS.albums.notInAlbum) : null].filter(Boolean).join(', ');
    return (
      <Pressable
        key={item.id}
        accessibilityRole={choosing ? 'checkbox' : 'button'}
        accessibilityState={choosing ? { checked: inAlbum } : undefined}
        accessibilityLabel={label}
        onPress={() => (choosing ? toggle(item) : router.push({ pathname: '/memory/[id]', params: { id: item.id } }))}
        onLongPress={choosing ? undefined : () => setItemMenu(item)}
        android_ripple={ripple(theme.ripple)}
        style={({ pressed }) => [frame, styles.tile, showsPressed(pressed) && styles.pressed]}>
        {/* The big tile is drawn from the full picture: a 400 px thumbnail would be soft at two cells wide. */}
        <MemoryPicture cover={item.cover} thumb={!big} style={StyleSheet.absoluteFill} />
        {!item.cover && (
          <View style={styles.wordsOnly} pointerEvents="none">
            <ThemedText type={big ? 'bodySemiBold' : 'caption'} numberOfLines={big ? 4 : 3} style={styles.wordsText}>
              {item.title}
            </ThemedText>
          </View>
        )}
        {choosing && (
          <View style={[styles.check, inAlbum ? { backgroundColor: theme.primary, borderColor: theme.primary } : { backgroundColor: HeroInk.chip, borderColor: HeroInk.text }]} pointerEvents="none">
            {inAlbum && <Icon name="check" size={14} color="onPrimary" strokeWidth={2.5} />}
          </View>
        )}
        {!choosing && album.cover_memory_id === item.id && (
          <View style={styles.coverMark} pointerEvents="none">
            <Icon name="star" size={12} tint={HeroInk.text} filled />
          </View>
        )}
      </Pressable>
    );
  };

  const listProps = {
    // Lazy drawing: only what's near the screen is mounted (pictures included), a batch at a time as it scrolls.
    initialNumToRender: 6,
    maxToRenderPerBatch: 6,
    windowSize: 7,
    removeClippedSubviews: process.env.EXPO_OS === 'android',
    contentInsetAdjustmentBehavior: 'automatic' as const,
    style: { backgroundColor: theme.background },
    contentContainerStyle: [styles.content, { paddingTop: padding.paddingTop, paddingBottom: padding.paddingBottom, paddingLeft: padding.paddingLeft, paddingRight: padding.paddingRight }],
    ListHeaderComponent: (
      <View style={styles.header}>
        {problem && <Notice tone="danger" message={STORY_STRINGS.albums.saveFailed} />}
        {choosing ? (
          <ThemedText type="secondary" themeColor="textSecondary">
            {STORY_STRINGS.albums.chooseHint}
          </ThemedText>
        ) : (
          memories.length > 0 && (
            <ThemedText type="secondary" themeColor="textSecondary" tabular>
              {STORY_STRINGS.albums.count(memories.length)}
            </ThemedText>
          )
        )}
      </View>
    ),
    ListEmptyComponent: choosing ? (
      <EmptyState icon="images" title={STORY_STRINGS.albums.noMemories} action={<Button title={STORY_STRINGS.addMemory} icon="plus" onPress={() => router.push('/memory/new')} />} />
    ) : (
      <EmptyState icon="album" title={STORY_STRINGS.albums.emptyTitle} message={STORY_STRINGS.albums.emptyMessage} action={<Button title={STORY_STRINGS.albums.choose} icon="plus" variant="secondary" onPress={() => setChoosing(true)} />} />
    ),
  };

  return (
    <>
      {header}
      {choosing ? (
        <FlatList
          {...listProps}
          key="choose"
          data={shown}
          numColumns={COLUMNS}
          keyExtractor={(memory) => memory.id}
          columnWrapperStyle={styles.gridRow}
          renderItem={({ item }) => renderTile(item, { width: tile, height: tile })}
        />
      ) : (
        <FlatList
          {...listProps}
          key="album"
          data={mosaicChunks(shown)}
          keyExtractor={(block) => block[0].id}
          renderItem={({ item: block, index }) => {
            const { rects, height } = mosaicBlock(block.length, tile, GAP, index % 2 === 0);
            return <View style={{ width: contentWidth, height }}>{rects.map((rect) => renderTile(block[rect.index], { position: 'absolute', left: rect.x, top: rect.y, width: rect.size, height: rect.size }, rect.index === 0))}</View>;
          }}
        />
      )}

      <ActionSheet
        visible={menu}
        title={album.title}
        options={[
          { label: STORY_STRINGS.albums.choose, icon: 'images', onPress: () => setChoosing(true) },
          { label: STORY_STRINGS.albums.rename, icon: 'pencil', onPress: () => setRenaming(true) },
          { label: STORY_STRINGS.albums.delete, icon: 'trash-2', destructive: true, onPress: () => setConfirmDelete(true) },
        ]}
        onClose={() => setMenu(false)}
      />
      <ActionSheet
        visible={itemMenu !== null}
        title={itemMenu?.title}
        options={
          itemMenu
            ? [
                ...(itemMenu.cover ? [{ label: STORY_STRINGS.albums.makeCover, icon: 'star' as const, onPress: () => run(() => setAlbumCover(album.id, itemMenu.id)) }] : []),
                { label: STORY_STRINGS.albums.removeFromAlbum, icon: 'x' as const, destructive: true, onPress: () => run(() => removeFromAlbum(album.id, itemMenu.id)) },
              ]
            : []
        }
        onClose={() => setItemMenu(null)}
      />
      <AlbumNameDialog
        visible={renaming}
        title={STORY_STRINGS.albums.renameTitle}
        confirmLabel={STORY_STRINGS.albums.rename}
        initialName={album.title}
        initialShared={isShared(album)}
        ownerId={album.created_by ?? album.updated_by}
        onSubmit={async (name, shared) => {
          await renameAlbum(album.id, name, shared);
          setRenaming(false);
        }}
        onCancel={() => setRenaming(false)}
      />
      <ConfirmationDialog
        visible={confirmDelete}
        title={STORY_STRINGS.albums.deleteTitle(album.title)}
        message={STORY_STRINGS.albums.deleteMessage}
        confirmLabel={STORY_STRINGS.albums.deleteConfirm}
        destructive
        busy={busy}
        onConfirm={() => {
          setBusy(true);
          deleteAlbum(album.id)
            .then(() => {
              setConfirmDelete(false);
              router.back();
            })
            .catch(() => {
              setBusy(false);
              setConfirmDelete(false);
              setProblem(true);
            });
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: GAP,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
  header: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
  },
  gridRow: {
    gap: GAP,
  },
  tile: {
    borderRadius: Radius.small,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.85,
  },
  wordsOnly: {
    ...StyleSheet.absoluteFill,
    padding: Spacing.two,
    justifyContent: 'flex-end',
  },
  wordsText: {
    fontStyle: 'italic',
  },
  check: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverMark: {
    position: 'absolute',
    top: Spacing.two,
    left: Spacing.two,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: HeroInk.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
