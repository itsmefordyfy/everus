import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { HEARTBEAT_MS, heartbeatFeedback } from '@/lib/haptics';

/** How many heartbeats play, then the heart is still (once, like the letter effects). */
export const BEATS = 3;

/**
 * The one heart a pulse arrives as (owner, 2026-11-24: "it should have 1 heart pulsing here"): a big heart that beats "lub-dub",
 * a strong beat then a softer one, with a pause (1.8 s a beat), three beats, and two soft taps in the hand to match; then it is
 * still. Nothing else moves around it. Still with Reduce Motion (and no taps).
 */
export function BeatingHeart() {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    scale.set(
      withRepeat(
        withSequence(
          withTiming(1.22, { duration: 110 }),
          withTiming(1, { duration: 110 }),
          // The second, quieter beat starts 220 ms in, as the second tap in the hand does.
          withTiming(1.14, { duration: 110 }),
          withTiming(1, { duration: 190 }),
          withTiming(1, { duration: HEARTBEAT_MS - 520 }),
        ),
        BEATS,
        false,
      ),
    );
    const stopTaps = heartbeatFeedback(BEATS);
    return () => {
      stopTaps();
      cancelAnimation(scale);
    };
  }, [reduceMotion, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.Text allowFontScaling={false} accessible={false} style={[styles.big, style]}>
      ❤️
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  big: {
    fontSize: 120,
    lineHeight: 140,
  },
});
