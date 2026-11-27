import { Modal, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { PhotoBackdrop, Spacing } from '@/constants/theme';
import type { MemoryMediaRow } from '@/db/schema';
import { useViewport } from '@/hooks/use-viewport';

import { STORY_STRINGS } from '../strings';
import { MediaPager } from './media-pager';

export type MediaViewerProps = {
  media: readonly MemoryMediaRow[];
  /** The page it opens on; null keeps it closed. */
  index: number | null;
  onClose: () => void;
};

/**
 * A memory's photos full screen on black, whole (not cropped), swiped through; pinch to zoom on iPhone. Videos play
 * with the system controls. A visible X closes it (and Back on Android).
 */
export function MediaViewer({ media, index, onClose }: MediaViewerProps) {
  const { width, height } = useViewport();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={index !== null} animationType="fade" presentationStyle="overFullScreen" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={[styles.root, { backgroundColor: PhotoBackdrop }]}>
        {index !== null && <MediaPager media={media} width={width} height={height} fit="contain" initialIndex={index} zoomable />}
        <View style={[styles.close, { top: insets.top + Spacing.two, left: insets.left + Spacing.three }]}>
          <GlassIconButton icon="x" appearance="dark" accessibilityLabel={STORY_STRINGS.detail.closeViewer} onPress={onClose} />
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  close: {
    position: 'absolute',
  },
});
