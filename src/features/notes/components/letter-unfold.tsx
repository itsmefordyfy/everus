import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

export type LetterUnfoldProps = {
  /** Unfold on mount (the first time a received letter is opened); otherwise it simply shows. Read once, on mount. */
  active: boolean;
  children: ReactNode;
};

const UNFOLD_MS = 750;

/**
 * A letter opening like folded paper: it tips forward from its top edge, flattens and settles as it opens (owner,
 * 2026-11-23: "when they open it it's like a paper opening"). Played once, the first time a received letter is read;
 * with Reduce Motion it fades in instead.
 */
export function LetterUnfold({ active, children }: LetterUnfoldProps) {
  const reduceMotion = useReducedMotion();
  // Decided when the letter first shows: reading it marks it read a moment later, which must not stop the opening.
  const [play] = useState(active);
  const progress = useSharedValue(play ? 0 : 1);

  useEffect(() => {
    if (play) progress.set(withDelay(120, withTiming(1, { duration: reduceMotion ? 250 : UNFOLD_MS, easing: Easing.out(Easing.cubic) })));
  }, [play, progress, reduceMotion]);

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (reduceMotion) return { opacity: p };
    return {
      opacity: Math.min(1, p * 1.6),
      transform: [{ perspective: 900 }, { translateY: (1 - p) * 48 }, { rotateX: `${(1 - p) * -72}deg` }, { scaleY: 0.55 + 0.45 * p }],
    };
  });

  return <Animated.View style={[styles.origin, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  // The fold opens from the top edge, like a letter lifted out of its envelope.
  origin: { transformOrigin: 'top' },
});
