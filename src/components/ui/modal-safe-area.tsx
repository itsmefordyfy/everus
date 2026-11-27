import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaFrame, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useFold } from '@/hooks/use-fold';

/** The least width a sheet may be left with when it moves to one side of the fold; narrower and the fold is ignored. */
const MIN_SIDE = 280;

/**
 * A `Modal` is its own native window: the safe-area values of the screen behind it can be wrong inside it
 * (a tab screen's bottom inset includes its tab bar; a screen's right inset belongs to the vertical bars of the
 * iPhone Duo, 2026-10-25). Wrapping what a Modal draws in its own provider makes it measure the Modal's window, in
 * any orientation, so nothing needs a launch-time value or a device name. It goes inside the fading layer, not
 * around it: on Android a provider above the animated layer left the whole sheet invisible.
 */
export function ModalSafeArea({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {children}
    </SafeAreaProvider>
  );
}

/**
 * Padding that keeps a sheet or dialog inside the window's safe area on every side, with `gap` of air from
 * the edges (more on a side where the system draws bars). Read inside `ModalSafeArea`.
 *
 * While the open iPhone Duo is partly folded, the sheet moves onto the wider side of the fold instead of crossing it
 * (Apple's "Designing for iPhone Duo": sheets and alerts keep clear of the folding region; a custom `Modal` isn't moved
 * by the system). No change anywhere else, or when the wider side would be narrower than `MIN_SIDE`.
 */
export function useModalPadding(gap: number = Spacing.two) {
  const insets = useSafeAreaInsets();
  const frame = useSafeAreaFrame();
  const fold = useFold();
  const padding = {
    paddingTop: insets.top + gap,
    paddingBottom: insets.bottom + gap,
    paddingLeft: Math.max(gap, insets.left),
    paddingRight: Math.max(gap, insets.right),
  };
  if (!fold) return padding;

  const roomLeft = fold.x - gap - padding.paddingLeft;
  const roomRight = frame.x + frame.width - (fold.x + fold.width) - gap - padding.paddingRight;
  if (Math.max(roomLeft, roomRight) < MIN_SIDE) return padding;
  return roomLeft >= roomRight
    ? { ...padding, paddingRight: frame.x + frame.width - fold.x + gap }
    : { ...padding, paddingLeft: fold.x + fold.width + gap - frame.x };
}
