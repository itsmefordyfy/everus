import { useWindowDimensions } from 'react-native';
import { useSafeAreaFrame } from 'react-native-safe-area-context';

/**
 * The size of the area the app is drawn in. The safe-area frame follows the root view's real layout (a foldable, Split
 * View), where `useWindowDimensions` was seen keeping a stale size (Pawfetti and Bubblie on the iPhone Duo). Falls back
 * to the window's size before the frame is known.
 */
export function useViewport(): { width: number; height: number } {
  const frame = useSafeAreaFrame();
  const window = useWindowDimensions();
  return frame.width > 0 && frame.height > 0 ? { width: frame.width, height: frame.height } : { width: window.width, height: window.height };
}
