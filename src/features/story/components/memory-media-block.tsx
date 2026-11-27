import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { showsPressed } from '@/components/ui/press';
import { HeroInk, PhotoScrim, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import type { DraftMedia } from '../lib/memory-form';
import { STORY_STRINGS } from '../strings';
import { DraftPicture, MediaEditor } from './media-editor';

const S = STORY_STRINGS.form;

export type MemoryMediaBlockProps = {
  media: readonly DraftMedia[];
  onAdd: (source: 'library' | 'camera') => void;
  onReorder: (ids: string[]) => void;
  onRemove: (id: string) => void;
  onDragStateChange?: (dragging: boolean) => void;
};

/**
 * The top of the memory form, its heart (owner, 2026-11-23: "improve the UI/UX here"): with nothing picked, a tall,
 * warm drop zone inviting photos (the whole zone opens the library; Library and Camera sit inside it, short enough never
 * to wrap). With photos, the cover shown large, the reorderable list under it (the first is the cover), and a compact
 * row to add more.
 */
export function MemoryMediaBlock({ media, onAdd, onReorder, onRemove, onDragStateChange }: MemoryMediaBlockProps) {
  const theme = useTheme();
  const add = (source: 'library' | 'camera') => {
    tapFeedback();
    onAdd(source);
  };

  if (media.length === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={S.dropTitle}
        accessibilityHint={S.dropHint}
        onPress={() => add('library')}
        style={({ pressed }) => [styles.drop, { backgroundColor: theme.primarySoft, borderColor: theme.dustyPink }, showsPressed(pressed) && styles.pressed]}>
        <View style={[styles.well, { backgroundColor: theme.backgroundElement }]}>
          <Icon name="images" size={28} color="primaryText" />
        </View>
        <View style={styles.dropText}>
          <ThemedText type="section" style={styles.center}>
            {S.dropTitle}
          </ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary" style={styles.center}>
            {S.dropHint}
          </ThemedText>
        </View>
        <View style={styles.dropActions}>
          <Button title={S.library} icon="images" size="small" onPress={() => add('library')} />
          <Button title={S.camera} icon="camera" variant="outline" size="small" onPress={() => add('camera')} />
        </View>
      </Pressable>
    );
  }

  const cover = media[0];
  return (
    <View style={styles.filled}>
      <View style={styles.coverWrap}>
        <DraftPicture item={cover} thumb={false} style={styles.cover} />
        <View pointerEvents="none" style={[styles.coverPill, { backgroundColor: PhotoScrim.colors[2] }]}>
          <Icon name="star" size={12} tint={HeroInk.text} filled />
          <ThemedText type="caption" style={{ color: HeroInk.text }}>
            {S.cover}
          </ThemedText>
        </View>
      </View>
      {media.length > 1 && (
        <Card padded={false}>
          <MediaEditor media={media} onReorder={onReorder} onRemove={onRemove} onDragStateChange={onDragStateChange} />
        </Card>
      )}
      <View style={styles.addRow}>
        {media.length === 1 && <IconButton icon="x" accessibilityLabel={S.removeItem(S.photoItem(1))} background="backgroundSelected" color="textSecondary" iconSize={16} onPress={() => onRemove(cover.id)} />}
        <Button title={S.addMore} icon="plus" variant="secondary" size="small" onPress={() => add('library')} style={styles.flex} />
        <IconButton icon="camera" accessibilityLabel={S.takePhoto} background="backgroundSelected" color="primaryText" onPress={() => add('camera')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  drop: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  pressed: {
    opacity: 0.85,
  },
  well: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropText: {
    gap: Spacing.one,
  },
  center: {
    textAlign: 'center',
  },
  dropActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  filled: {
    gap: Spacing.three,
  },
  coverWrap: {
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  cover: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  coverPill: {
    position: 'absolute',
    left: Spacing.three,
    top: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
