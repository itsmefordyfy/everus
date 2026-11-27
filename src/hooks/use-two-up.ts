import { useScreenPadding } from '@/components/ui/screen';
import { PairedMinWidth, TwoUpMinWidth, WideContentMaxWidth } from '@/constants/theme';
import { useViewport } from '@/hooks/use-viewport';

/**
 * Whether a tab's content is wide enough for two columns (the iPhone Duo's open screen, a phone on its side): its
 * content width, the same figure Home's car pager measures, is at least `TwoUpMinWidth`. Zero change on a phone held
 * upright. Read from the viewport (`useViewport`: it follows folding and opening the Duo) and the safe-area padding, so it follows the system's bars (never the device's name).
 */
export function useTwoUp(): boolean {
  const { width } = useViewport();
  const padding = useScreenPadding('tab');
  return Math.min(width, WideContentMaxWidth) - padding.paddingLeft - padding.paddingRight >= TwoUpMinWidth;
}

/**
 * Wide enough to pair Home's cards two to a row, but not for the full two-column layout (`useTwoUp`): the open iPhone
 * Duo held upright, a tall screen about 670 pt wide where one column leaves long, thin cards.
 */
export function usePairedUp(): boolean {
  const { width } = useViewport();
  const padding = useScreenPadding('tab');
  const content = Math.min(width, WideContentMaxWidth) - padding.paddingLeft - padding.paddingRight;
  return content >= PairedMinWidth && content < TwoUpMinWidth;
}
