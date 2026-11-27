import { Image } from 'expo-image';
import { StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { SortableList } from '@/components/ui/sortable-list';
import { IconSize, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { formatDuration } from '../lib/format';
import type { DraftMedia } from '../lib/memory-form';
import { STORY_STRINGS } from '../strings';
import { MemoryPicture } from './memory-picture';

export type MediaEditorProps = {
  media: readonly DraftMedia[];
  onReorder: (ids: string[]) => void;
  onRemove: (id: string) => void;
  /** A drag started or ended (the form stops scrolling meanwhile). */
  onDragStateChange?: (dragging: boolean) => void;
};

const ROW_HEIGHT = 76;
const THUMB = 56;

function itemLabel(item: DraftMedia, index: number): string {
  return item.kind === 'video' ? STORY_STRINGS.form.videoItem(index + 1, formatDuration(item.durationMs)) : STORY_STRINGS.form.photoItem(index + 1);
}

/**
 * A picked or saved item's picture: the kept photo or poster, the picked photo itself, or a film glyph. The rows' small
 * thumb by default; the form's cover preview passes its own size (`thumb` false fetches the full photo when needed).
 */
export function DraftPicture({ item, style = styles.thumb, thumb = true }: { item: DraftMedia; style?: StyleProp<ViewStyle>; thumb?: boolean }) {
  const theme = useTheme();
  if (item.saved) {
    return (
      <MemoryPicture
        cover={{ mediaId: item.id, kind: item.kind, uri: item.uri, thumbUri: item.thumbUri, width: item.width, height: item.height, durationMs: item.durationMs }}
        thumb={thumb}
        style={style}
      />
    );
  }
  if (item.kind === 'photo') return <Image source={{ uri: item.uri }} style={style as StyleProp<ImageStyle>} contentFit="cover" accessible={false} />;
  return (
    <View style={[style, styles.film, { backgroundColor: theme.backgroundSecondary }]}>
      <Icon name="film" size={IconSize.large} color="textSecondary" />
    </View>
  );
}

/** The form's photos and videos: a row each, drag the handle to reorder (the first is the cover), X to take one out. */
export function MediaEditor({ media, onReorder, onRemove, onDragStateChange }: MediaEditorProps) {
  const rows = media.map((item, index) => ({ key: item.id, item, index }));
  return (
    <SortableList
      data={rows}
      rowHeight={ROW_HEIGHT}
      onReorder={onReorder}
      onDragStateChange={onDragStateChange}
      renderRow={({ item, index }) => {
        const label = itemLabel(item, index);
        return (
          <View style={styles.row}>
            <DraftPicture item={item} />
            <View style={styles.text}>
              <ThemedText type="bodySemiBold" numberOfLines={1}>
                {label}
              </ThemedText>
              {index === 0 && (
                <ThemedText type="caption" themeColor="primaryText">
                  {STORY_STRINGS.form.cover}
                </ThemedText>
              )}
            </View>
            <IconButton icon="x" accessibilityLabel={STORY_STRINGS.form.removeItem(label)} background="backgroundSelected" color="textSecondary" iconSize={16} onPress={() => onRemove(item.id)} />
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.one,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  film: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
