import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { ArrivalEffect } from '../lib/arrival-effects';

export type LetterEffectsProps = {
  effect: ArrivalEffect;
  /** How many glyphs drift at once. */
  count?: number;
};

type Spec = { glyph: string; left: number; size: number; duration: number; delay: number; phase: number };

/** Positions and timings from the index alone (no randomness in render), spread so neighbours never move in step. */
function specsFor(effect: ArrivalEffect, count: number): Spec[] {
  return Array.from({ length: count }, (_, i) => ({
    glyph: effect.glyphs[i % effect.glyphs.length],
    left: 3 + ((i * 37) % 88),
    size: 18 + ((i * 7) % 14),
    // One pass each (2.8 to 4.6 s, started within 1.6 s of each other), so the whole effect is over in about six seconds.
    duration: 2800 + ((i * 613) % 1800),
    delay: (i * 397) % 1600,
    phase: i * 1.7,
  }));
}

/**
 * Soft glyphs drifting as a letter is opened (hearts, snow, stars and leaves falling from the top), **once**: each glyph makes one trip and is
 * gone (owner, 2026-11-24: "the animation should only show once"). It fills its parent, which is the whole screen when handed to
 * `FadingDialog`'s `overlay` ("all over the screen, not inside the letter"). Decorative, takes no touches, hidden from VoiceOver,
 * and still (a few glyphs held in place) with Reduce Motion.
 */
export function LetterEffects({ effect, count = 14 }: LetterEffectsProps) {
  const [height, setHeight] = useState(0);
  const reduceMotion = useReducedMotion();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(event) => setHeight(event.nativeEvent.layout.height)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {height > 0 && specsFor(effect, reduceMotion ? 6 : count).map((spec, index) => <Glyph key={index} spec={spec} height={height} still={reduceMotion} index={index} />)}
    </View>
  );
}

function Glyph({ spec, height, still, index }: { spec: Spec; height: number; still: boolean; index: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    progress.set(withDelay(spec.delay, withTiming(1, { duration: spec.duration, easing: Easing.linear })));
    return () => cancelAnimation(progress);
  }, [still, spec.delay, spec.duration, progress]);

  const style = useAnimatedStyle(() => {
    if (still) return { opacity: 0.5, transform: [{ translateY: (height * ((index * 17) % 80)) / 100 }] };
    const p = progress.get();
    const travel = height + spec.size * 2;
    // Always from the top of the screen down (never rising from the bottom).
    const y = -spec.size + p * travel;
    // Fades in at the start and out at the end of its one trip (so it is gone when it arrives), and sways a little on the way.
    const opacity = p < 0.12 ? p / 0.12 : p > 0.8 ? (1 - p) / 0.2 : 1;
    return { opacity: opacity * 0.85, transform: [{ translateY: y }, { translateX: Math.sin(p * Math.PI * 4 + spec.phase) * 10 }] };
  });

  return (
    <Animated.Text allowFontScaling={false} style={[styles.glyph, { left: `${spec.left}%`, fontSize: spec.size, lineHeight: spec.size + 6 }, style]}>
      {spec.glyph}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  glyph: {
    position: 'absolute',
    top: 0,
  },
});
