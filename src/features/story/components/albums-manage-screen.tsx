import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { HeaderIconButton } from '@/components/header-icon-button';
import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { EmptyLayout } from '@/components/ui/empty-layout';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SortableList } from '@/components/ui/sortable-list';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Radius, Spacing } from '@/constants/theme';
import { useRequirePlus } from '@/features/subscription';
import { useTheme } from '@/hooks/use-theme';
import { newId } from '@/lib/id';

import { createAlbum, deleteAlbum, renameAlbum, reorderAlbums } from '../api/story-data';
import { useAlbumSummaries } from '../hooks/use-story';
import type { AlbumSummary } from '../lib/summaries';
import { headerRightOptions } from '../navigation';
import { STORY_STRINGS } from '../strings';
import { AlbumNameDialog } from './album-name-dialog';
import { MemoryPicture } from './memory-picture';

const ROW_HEIGHT = 72;
const THUMB = 48;

type Naming = { mode: 'create'; id: string } | { mode: 'rename'; album: AlbumSummary } | null;

/** Albums: make, rename, reorder (drag the handle) and delete them. Deleting an album keeps its memories. */
export function AlbumsManageScreen() {
  const theme = useTheme();
  const albums = useAlbumSummaries();
  const [naming, setNaming] = useState<Naming>(null);
  const [menuFor, setMenuFor] = useState<AlbumSummary | null>(null);
  const [deleting, setDeleting] = useState<AlbumSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState(false);
  // While a drop is being saved, the list keeps the dropped order instead of jumping back.
  const [order, setOrder] = useState<string[] | null>(null);
  const createId = useRef(newId());

  const gate = useRequirePlus();
  // Making an album is Plus; renaming, reordering and deleting the ones already made stay open.
  const startCreate = () =>
    gate.requirePlus('albums', () => {
      createId.current = newId();
      setNaming({ mode: 'create', id: createId.current });
    });

  const header = <Stack.Screen options={{ title: STORY_STRINGS.albums.title, ...headerRightOptions(<HeaderIconButton icon="plus" tint="primary" accessibilityLabel={STORY_STRINGS.albums.newAlbum} onPress={startCreate} />) }} />;

  const dialog = (
    <AlbumNameDialog
      visible={naming !== null}
      title={naming?.mode === 'rename' ? STORY_STRINGS.albums.renameTitle : STORY_STRINGS.albums.nameTitle}
      confirmLabel={naming?.mode === 'rename' ? STORY_STRINGS.albums.rename : STORY_STRINGS.albums.create}
      initialName={naming?.mode === 'rename' ? naming.album.title : ''}
      initialShared={naming?.mode === 'rename' ? !naming.album.isPrivate : true}
      ownerId={naming?.mode === 'rename' ? naming.album.createdBy : null}
      onSubmit={async (name, shared) => {
        if (naming?.mode === 'rename') await renameAlbum(naming.album.id, name, shared);
        else if (naming?.mode === 'create') await createAlbum(naming.id, name, shared);
        setNaming(null);
      }}
      onCancel={() => setNaming(null)}
    />
  );

  if (albums.isPending) {
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  }
  if (albums.isError) {
    return (
      <>
        {header}
        <ErrorState illustration={<Evy pose="sorry" size={120} />} onRetry={() => void albums.refetch()} />
      </>
    );
  }

  const list = albums.data;
  const byId = new Map(list.map((album) => [album.id, album]));
  const ordered = order && order.length === list.length && order.every((id) => byId.has(id)) ? order.map((id) => byId.get(id)!) : list;

  const reorder = async (ids: string[]) => {
    setOrder(ids);
    setProblem(false);
    try {
      await reorderAlbums(ids);
    } catch {
      setProblem(true);
    } finally {
      setOrder(null);
    }
  };

  return (
    <>
      {header}
      <Screen scrollEnabled={!dragging} contentStyle={list.length === 0 ? styles.grow : undefined}>
        {list.length === 0 ? (
          <EmptyLayout>
            <EmptyState icon="album" title={STORY_STRINGS.empty.albumsTitle} message={STORY_STRINGS.empty.albumsMessage} action={<Button title={STORY_STRINGS.albums.newAlbum} icon="plus" onPress={startCreate} />} />
          </EmptyLayout>
        ) : (
          <View style={styles.group}>
            {problem && <Notice tone="danger" message={STORY_STRINGS.albums.saveFailed} />}
            <View style={[styles.card, { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }]}>
              <SortableList
                data={ordered.map((album) => ({ key: album.id, album }))}
                rowHeight={ROW_HEIGHT}
                onReorder={(ids) => void reorder(ids)}
                onDragStateChange={setDragging}
                renderRow={({ album }) => (
                  <View style={styles.row}>
                    <MemoryPicture cover={album.cover} thumb style={styles.thumb} />
                    <View style={styles.text}>
                      <ThemedText type="bodySemiBold" numberOfLines={1}>
                        {album.title}
                      </ThemedText>
                      <ThemedText type="caption" themeColor="textSecondary" tabular>
                        {STORY_STRINGS.albums.count(album.count)}
                      </ThemedText>
                    </View>
                    <IconButton icon="ellipsis" accessibilityLabel={STORY_STRINGS.albums.actions(album.title)} background="none" color="textSecondary" onPress={() => setMenuFor(album)} />
                  </View>
                )}
              />
            </View>
            <ThemedText type="caption" themeColor="textSecondary" style={styles.hint}>
              {STORY_STRINGS.albums.reorderHint}
            </ThemedText>
          </View>
        )}
      </Screen>
      {dialog}
      <ActionSheet
        visible={menuFor !== null}
        title={menuFor?.title}
        options={
          menuFor
            ? [
                { label: STORY_STRINGS.albums.choose, icon: 'images', onPress: () => router.push({ pathname: '/albums/[id]', params: { id: menuFor.id, choose: '1' } }) },
                { label: STORY_STRINGS.albums.rename, icon: 'pencil', onPress: () => setNaming({ mode: 'rename', album: menuFor }) },
                { label: STORY_STRINGS.albums.delete, icon: 'trash-2', destructive: true, onPress: () => setDeleting(menuFor) },
              ]
            : []
        }
        onClose={() => setMenuFor(null)}
      />
      <ConfirmationDialog
        visible={deleting !== null}
        title={deleting ? STORY_STRINGS.albums.deleteTitle(deleting.title) : ''}
        message={STORY_STRINGS.albums.deleteMessage}
        confirmLabel={STORY_STRINGS.albums.deleteConfirm}
        destructive
        busy={busy}
        onConfirm={() => {
          if (!deleting) return;
          setBusy(true);
          deleteAlbum(deleting.id)
            .catch(() => setProblem(true))
            .finally(() => {
              setBusy(false);
              setDeleting(null);
            });
        }}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  grow: {
    flexGrow: 1,
  },
  group: {
    gap: Spacing.two,
  },
  card: {
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingLeft: Spacing.three,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  hint: {
    paddingHorizontal: Spacing.three,
  },
});
