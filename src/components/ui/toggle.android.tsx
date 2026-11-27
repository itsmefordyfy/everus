import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { ripple } from './press';
import type { ToggleProps } from './toggle.types';

export type { ToggleProps } from './toggle.types';

/** Material 3's switch, in dp: a 52 × 32 track; the thumb 16 when off, 24 when on, 4 in from the edge when on. */
const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 32;
const THUMB_OFF = 16;
const THUMB_ON = 24;
const OUTLINE = 2;
const DURATION_MS = 180;

/**
 * Android: Material 3's switch (the brief: Android conventions there), drawn in the app's own colors because the system
 * Switch React Native exposes is the older Material one. Off: an outlined track with a small thumb; on: the accent's
 * track with a larger thumb in its ink. Animated on the UI thread; holds still with Reduce Motion.
 */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled, style }: ToggleProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.set(reduceMotion ? (value ? 1 : 0) : withTiming(value ? 1 : 0, { duration: DURATION_MS }));
  }, [value, reduceMotion, progress]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [theme.toggleOff, theme.toggleOn]),
    borderColor: interpolateColor(progress.get(), [0, 1], [theme.textTertiary, theme.toggleOn]),
  }));
  const thumbStyle = useAnimatedStyle(() => {
    const size = interpolate(progress.get(), [0, 1], [THUMB_OFF, THUMB_ON]);
    const travel = TRACK_WIDTH - OUTLINE * 2;
    // Off, the small thumb sits 6 dp in from the left of the inner track; on, the large one 2 dp in from the right.
    const left = interpolate(progress.get(), [0, 1], [(TRACK_HEIGHT - OUTLINE * 2 - THUMB_OFF) / 2, travel - THUMB_ON - (TRACK_HEIGHT - OUTLINE * 2 - THUMB_ON) / 2]);
    return {
      width: size,
      height: size,
      borderRadius: size / 2,
      transform: [{ translateX: left }],
      backgroundColor: interpolateColor(progress.get(), [0, 1], [theme.textTertiary, theme.onPrimary]),
    };
  });

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      android_ripple={ripple(theme.ripple, true)}
      onPress={() => {
        tapFeedback();
        onValueChange(!value);
      }}
      style={[disabled && styles.disabled, style]}>
      <Animated.View style={[styles.track, trackStyle]}>
        <View style={styles.inner}>
          <Animated.View style={thumbStyle} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    borderWidth: OUTLINE,
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.38,
  },
});
