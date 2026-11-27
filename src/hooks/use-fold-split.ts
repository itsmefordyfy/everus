import { useRef, useState } from 'react';
import type { HostInstance } from 'react-native';

import { useFold } from '@/hooks/use-fold';

/** The least a side may be squeezed to by moving the gap onto the fold; narrower than this and the fold is ignored. */
export const MIN_FOLD_COLUMN = 240;

export type FoldSplit = {
  /** The width of the pane left of the fold. */
  leftWidth: number;
  /** The width of the pane right of the fold. */
  rightWidth: number;
  /** The gap between the panes: as wide as the system asks content to stay clear of the fold. */
  gap: number;
};

/**
 * For a row of two panes: where the fold of the open iPhone Duo falls inside the row, so the gap can sit on the fold
 * (Apple's "Designing for iPhone Duo": adapt when the device folds, keep content clear of the folding region). Put
 * `ref` and `onLayout` on the row; `insetLeft` / `insetRight` are the row's own side padding, since the row is measured
 * whole. `split` is null whenever there is nothing to do (a phone, the closed or flat Duo, a build without the native
 * module, a fold outside the row or one that would leave a pane too narrow), so the normal layout stands.
 */
export function useFoldSplit({ insetLeft = 0, insetRight = 0 }: { insetLeft?: number; insetRight?: number } = {}) {
  const fold = useFold();
  const ref = useRef<HostInstance>(null);
  const [frame, setFrame] = useState<{ x: number; width: number } | null>(null);

  const onLayout = () =>
    ref.current?.measureInWindow((x, _y, width) => setFrame((previous) => (previous && previous.x === x && previous.width === width ? previous : { x, width })));

  // The fold's x is in window points, so the row's own window position says how wide each side is.
  const leftWidth = fold && frame ? fold.x - (frame.x + insetLeft) : null;
  const rightWidth = fold && frame ? frame.x + frame.width - insetRight - (fold.x + fold.width) : null;
  const split: FoldSplit | null =
    fold && leftWidth !== null && rightWidth !== null && leftWidth >= MIN_FOLD_COLUMN && rightWidth >= MIN_FOLD_COLUMN
      ? { leftWidth, rightWidth, gap: fold.width }
      : null;

  return { ref, onLayout, split };
}
