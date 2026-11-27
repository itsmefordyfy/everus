import { router, type Href, Stack } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Evy } from '@/components/evy';
import { isPrivate } from '@/lib/sharing';
import { PrivateBadge } from '@/components/ui/private-badge';
import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { ripple, showsPressed } from '@/components/ui/press';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { ensureLocalMedia } from '@/features/couple';
import { KIND_ICONS, kindOf } from '@/features/milestones';
import { useTheme } from '@/hooks/use-theme';
import { useViewport } from '@/hooks/use-viewport';
import { formatDate } from '@/lib/calendar';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { discardMedia } from '@/lib/media';

import { deleteMemory, setFavorite } from '../api/story-data';
import { useMemoryDetail, useStoryPeople } from '../hooks/use-story';
import { whoNames } from '../lib/memory-form';
import { STORY_STRINGS } from '../strings';
import { ConflictBanner } from './conflict-banner';
import { MediaPager } from './media-pager';
import { MediaViewer } from './media-viewer';

export type MemoryDetailScreenProps = { memoryId: string };

/** The photo takes most of the first screen, never all of it: the title shows under it. */
const PHOTO_SHARE_OF_HEIGHT = 0.62;

/**
 * One memory: its photos and videos full bleed (swipe, dots, tap for full screen), then the title in Playfair, the
 * day in Playfair italic, the place, the caption, its albums, its milestone and who added it. Favorite, share, edit and
 * delete float over the photo.
 */
export function MemoryDetailScreen({ memoryId }: MemoryDetailScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const viewport = useViewport();
  const detail = useMemoryDetail(memoryId);
  const { byId: people } = useStoryPeople();
  const [page, setPage] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (detail.isPending) return <LoadingState />;
  if (detail.isError) return <ErrorState illustration={<Evy pose="sorry" size={120} />} onRetry={() => void detail.refetch()} />;
  if (!detail.data) {
    return (
      <View style={styles.fill}>
        <View style={[styles.controls, { top: insets.top + Spacing.two, left: insets.left + Spacing.three }]}>
          <GlassIconButton icon="chevron-left" iconOffsetX={-1} accessibilityLabel={STORY_STRINGS.detail.back} onPress={() => router.back()} />
        </View>
        <NotFoundState icon="images" title={STORY_STRINGS.detail.notFoundTitle} message={STORY_STRINGS.detail.notFoundMessage} />
      </View>
    );
  }

  const { memory, media, albums, milestone, addedBy } = detail.data;
  const hasMedia = media.length > 0;
  const photoHeight = Math.round(Math.min(viewport.width * 1.15, viewport.height * PHOTO_SHARE_OF_HEIGHT));
  const author = addedBy ? people.get(addedBy) : undefined;
  // "Who's in the photos" is stored relative to who added the memory; the other person is whoever else the story knows.
  const partner = [...people.values()].find((person) => person.id !== addedBy);
  const withWho = whoNames(memory.who, author?.name ?? null, partner?.name ?? null);
  const favorite = memory.is_favorite === 1;
  const current = media[Math.min(page, media.length - 1)];
  const controlAppearance = hasMedia ? 'dark' : 'theme';

  const toggleFavorite = () => {
    tapFeedback();
    setFavorite(memory.id, !favorite).catch(() => setProblem(STORY_STRINGS.albums.saveFailed));
  };

  const share = async () => {
    if (!current) return;
    setProblem(null);
    try {
      const file = await ensureLocalMedia('memory_media', current.id, 'uri');
      if (!file || !(await Sharing.isAvailableAsync())) throw new Error('not here');
      await Sharing.shareAsync(file, { dialogTitle: memory.title });
    } catch {
      setProblem(STORY_STRINGS.detail.shareFailed);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteMemory(memory.id, { discard: discardMedia });
      successFeedback();
      setConfirmDelete(false);
      router.back();
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
      setProblem(STORY_STRINGS.albums.saveFailed);
    }
  };

  return (
    <View style={[styles.fill, { backgroundColor: theme.background }]}>
      {/* Light ink over the photo: iOS reads the screen's option, Android expo-status-bar. */}
      {hasMedia && <Stack.Screen options={{ statusBarStyle: 'light' }} />}
      {hasMedia && process.env.EXPO_OS === 'android' && <StatusBar style="light" />}
      <ScrollView contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.five }}>
        {hasMedia ? (
          <MediaPager media={media} width={viewport.width} height={photoHeight} onOpen={setViewer} onIndexChange={setPage} />
        ) : (
          <View style={{ height: insets.top + 64, backgroundColor: theme.backgroundSecondary }} />
        )}
        <View style={[styles.body, { paddingLeft: insets.left + Spacing.three, paddingRight: insets.right + Spacing.three }]}>
          <ConflictBanner memoryId={memory.id} />
          {problem && <Notice tone="danger" message={problem} />}
          <View style={styles.heading}>
            <ThemedText type="title" accessibilityRole="header" selectable>
              {memory.title}
            </ThemedText>
            {isPrivate(memory) && <PrivateBadge />}
            <ThemedText type="date" themeColor="primaryText">
              {formatDate(memory.happened_on, { weekday: 'long', month: 'long' })}
            </ThemedText>
            {memory.place_name?.trim() ? (
              <View style={styles.place}>
                <Icon name="map-pin" size={16} color="textSecondary" />
                <ThemedText type="secondary" themeColor="textSecondary" style={styles.flexText}>
                  {memory.place_name.trim()}
                </ThemedText>
              </View>
            ) : null}
            {withWho ? (
              <View style={styles.place}>
                <Icon name="users-round" size={16} color="textSecondary" />
                <ThemedText type="secondary" themeColor="textSecondary" style={styles.flexText}>
                  {STORY_STRINGS.detail.withWho(withWho)}
                </ThemedText>
              </View>
            ) : null}
          </View>
          {memory.caption?.trim() ? (
            <ThemedText type="body" selectable>
              {memory.caption.trim()}
            </ThemedText>
          ) : null}

          {albums.length > 0 && (
            <View style={styles.group}>
              <ThemedText type="overline" themeColor="textSecondary">
                {STORY_STRINGS.detail.albums.toUpperCase()}
              </ThemedText>
              <View style={styles.chips}>
                {albums.map((album) => (
                  <Pressable
                    key={album.id}
                    accessibilityRole="link"
                    accessibilityLabel={album.title}
                    hitSlop={4}
                    onPress={() => router.push({ pathname: '/albums/[id]', params: { id: album.id } })}
                    android_ripple={ripple(theme.ripple)}
                    style={({ pressed }) => [styles.chip, { backgroundColor: theme.primarySoft }, showsPressed(pressed) && styles.pressed]}>
                    <Icon name="album" size={14} color="primary" />
                    <ThemedText type="secondarySemiBold" themeColor="primaryText" numberOfLines={1}>
                      {album.title}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {milestone && (
            <View style={styles.group}>
              <ThemedText type="overline" themeColor="textSecondary">
                {STORY_STRINGS.detail.milestone.toUpperCase()}
              </ThemedText>
              <View style={[styles.rowCard, { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }]}>
                <ListRow icon={KIND_ICONS[kindOf(milestone.kind)]} title={milestone.title} subtitle={formatDate(milestone.date, { month: 'long' })} onPress={() => router.push(`/milestones/${milestone.id}` as Href)} />
              </View>
            </View>
          )}

          {author && (
            <View style={styles.author}>
              <ProfileAvatar name={author.name} uri={author.photoUri} size={28} accessibilityLabel="" />
              <ThemedText type="secondary" themeColor="textSecondary">
                {STORY_STRINGS.detail.addedBy(author.name)}
              </ThemedText>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.controls, { top: insets.top + Spacing.two, left: insets.left + Spacing.three, right: insets.right + Spacing.three }]} pointerEvents="box-none">
        <GlassIconButton icon="chevron-left" iconOffsetX={-1} appearance={controlAppearance} accessibilityLabel={STORY_STRINGS.detail.back} onPress={() => router.back()} />
        <View style={styles.trailing}>
          <GlassIconButton
            icon="heart"
            iconFilled={favorite}
            appearance={controlAppearance}
            accessibilityLabel={favorite ? STORY_STRINGS.detail.unfavorite : STORY_STRINGS.detail.favorite}
            accessibilityState={{ selected: favorite }}
            onPress={toggleFavorite}
          />
          {current && <GlassIconButton icon="share" appearance={controlAppearance} accessibilityLabel={STORY_STRINGS.detail.share} onPress={() => void share()} />}
          <GlassIconButton icon="ellipsis" appearance={controlAppearance} accessibilityLabel={STORY_STRINGS.detail.more} onPress={() => setMenu(true)} />
        </View>
      </View>

      <MediaViewer media={media} index={viewer} onClose={() => setViewer(null)} />
      <ActionSheet
        visible={menu}
        title={memory.title}
        options={[
          { label: STORY_STRINGS.detail.edit, icon: 'pencil', onPress: () => router.push({ pathname: '/memory/[id]/edit', params: { id: memory.id } }) },
          { label: STORY_STRINGS.detail.delete, icon: 'trash-2', destructive: true, onPress: () => setConfirmDelete(true) },
        ]}
        onClose={() => setMenu(false)}
      />
      <ConfirmationDialog
        visible={confirmDelete}
        title={STORY_STRINGS.detail.deleteTitle}
        message={STORY_STRINGS.detail.deleteMessage}
        confirmLabel={STORY_STRINGS.detail.deleteConfirm}
        destructive
        busy={deleting}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  body: {
    gap: Spacing.four,
    paddingTop: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  heading: {
    gap: Spacing.one,
  },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.one,
  },
  flexText: {
    flexShrink: 1,
  },
  group: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.7,
  },
  rowCard: {
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  controls: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  trailing: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
