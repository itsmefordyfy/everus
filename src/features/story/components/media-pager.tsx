import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { HeroInk, PhotoBackdrop, Radius, Spacing } from '@/constants/theme';
import type { MemoryMediaRow } from '@/db/schema';
import { MediaImage, useLocalMedia } from '@/features/couple';

import { coverOf } from '../lib/summaries';
import { STORY_STRINGS } from '../strings';
import { MemoryPicture } from './memory-picture';

export type MediaPagerProps = {
  media: readonly MemoryMediaRow[];
  width: number;
  height: number;
  /** A tap on a photo (opens it full screen). */
  onOpen?: (index: number) => void;
  onIndexChange?: (index: number) => void;
  /** `contain` inside the full-screen viewer; `cover` in the detail's header. */
  fit?: 'cover' | 'contain';
  initialIndex?: number;
  /** Lets an iOS photo be pinched (the full-screen viewer). */
  zoomable?: boolean;
};

/** A video page: its poster until the file is here, then the system player with its own controls. Paused when swiped away. */
function VideoPage({ item, active, width, height, fit }: { item: MemoryMediaRow; active: boolean; width: number; height: number; fit: 'cover' | 'contain' }) {
  const uri = useLocalMedia('memory_media', item.id, 'uri', item.uri ?? item.remote_path);
  const player = useVideoPlayer(uri);
  useEffect(() => {
    if (!active) player.pause();
  }, [active, player]);
  return (
    <View style={[styles.page, { width, height, backgroundColor: PhotoBackdrop }]}>
      {uri ? (
        <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls contentFit={fit} accessibilityLabel={STORY_STRINGS.detail.videoLabel} />
      ) : (
        <MemoryPicture cover={coverOf(item)} style={StyleSheet.absoluteFill} />
      )}
    </View>
  );
}

function PhotoPage({ item, width, height, fit, zoomable, onPress }: { item: MemoryMediaRow; width: number; height: number; fit: 'cover' | 'contain'; zoomable: boolean; onPress?: () => void }) {
  const image = <MediaImage table="memory_media" column="uri" rowId={item.id} stored={item.uri} contentFit={fit} style={{ width, height, backgroundColor: fit === 'contain' ? PhotoBackdrop : undefined }} />;
  if (zoomable && process.env.EXPO_OS === 'ios') {
    // iOS scroll views zoom natively; Android shows the photo whole, without pinch.
    return (
      <ZoomFrame width={width} height={height}>
        {image}
      </ZoomFrame>
    );
  }
  if (!onPress) return image;
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={STORY_STRINGS.detail.viewFull} onPress={onPress}>
      {image}
    </Pressable>
  );
}

function ZoomFrame({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  return (
    <ScrollView style={{ width, height }} maximumZoomScale={3} minimumZoomScale={1} bouncesZoom centerContent showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

/** The memory's photos and videos side by side, a page each, with dots under them. */
export function MediaPager({ media, width, height, onOpen, onIndexChange, fit = 'cover', initialIndex = 0, zoomable = false }: MediaPagerProps) {
  const [index, setIndex] = useState(initialIndex);
  return (
    <View style={{ width, height }}>
      <FlatList
        data={media}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex}
        getItemLayout={(_data, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        keyExtractor={(item) => item.id}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          if (next !== index) {
            setIndex(next);
            onIndexChange?.(next);
          }
        }}
        renderItem={({ item, index: itemIndex }) =>
          item.kind === 'video' ? (
            <VideoPage item={item} active={itemIndex === index} width={width} height={height} fit={fit} />
          ) : (
            <PhotoPage item={item} width={width} height={height} fit={fit} zoomable={zoomable} onPress={onOpen ? () => onOpen(itemIndex) : undefined} />
          )
        }
      />
      {media.length > 1 && (
        <View style={styles.dots} pointerEvents="none" accessible accessibilityLabel={STORY_STRINGS.detail.page(index + 1, media.length)}>
          {media.map((item, dot) => (
            <View key={item.id} style={[styles.dot, { backgroundColor: dot === index ? HeroInk.text : HeroInk.glassBorder }, dot === index && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    overflow: 'hidden',
  },
  dots: {
    position: 'absolute',
    bottom: Spacing.three,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one + Spacing.half,
    borderRadius: Radius.pill,
    backgroundColor: HeroInk.chip,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 16,
  },
});
