import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { IconSize } from '@/constants/theme';
import { MediaImage } from '@/features/couple';
import { useTheme } from '@/hooks/use-theme';

import type { MemoryCover } from '../lib/types';

export type MemoryPictureProps = {
  cover: MemoryCover | null;
  /** Lists and grids: fetch the 400 px thumbnail first when the file must be downloaded. */
  thumb?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/**
 * A memory's picture: the photo, or a video's poster frame; a quiet placeholder (image or film glyph) while it isn't
 * on this phone yet, or for a video without a poster.
 */
export function MemoryPicture({ cover, thumb = false, style, accessibilityLabel }: MemoryPictureProps) {
  const theme = useTheme();
  const placeholder = (
    <View style={styles.placeholder}>
      <Icon name={cover?.kind === 'video' ? 'film' : 'image'} size={IconSize.large} color="textTertiary" />
    </View>
  );
  if (!cover) {
    return (
      <View style={[styles.frame, { backgroundColor: theme.backgroundSecondary }, style]} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel}>
        {placeholder}
      </View>
    );
  }
  const video = cover.kind === 'video';
  return (
    <MediaImage
      table="memory_media"
      column={video ? 'thumb_uri' : 'uri'}
      rowId={cover.mediaId}
      stored={video ? cover.thumbUri : cover.uri}
      thumb={thumb && !video}
      style={style}
      placeholder={placeholder}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
  },
  placeholder: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
