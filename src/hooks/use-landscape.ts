import { useViewport } from '@/hooks/use-viewport';

/** The area the app is drawn in is wider than it is tall (a phone on its side, a tablet), read from the viewport. */
export function useLandscape(): boolean {
  const { width, height } = useViewport();
  return width > height;
}
