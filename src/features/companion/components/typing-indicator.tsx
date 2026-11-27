import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { EvyHead } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { companionStrings } from '../strings';

const DOT_MS = 360;

function Dot({ delay, still }: { delay: number; still: boolean }) {
  const theme = useTheme();
  const lift = useSharedValue(0.35);
  useEffect(() => {
    if (still) return;
    lift.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: DOT_MS }), withTiming(0.35, { duration: DOT_MS })), -1)));
  }, [delay, still, lift]);
  const style = useAnimatedStyle(() => ({ opacity: lift.get() }));
  return <Animated.View style={[styles.dot, { backgroundColor: theme.textSecondary }, style]} />;
}

/** Evy writing: her avatar and three softly pulsing dots (still dots and the words with Reduce Motion). */
export function TypingIndicator() {
  const theme = useTheme();
  const still = useReducedMotion();
  return (
    <View style={styles.row} accessible accessibilityLabel={companionStrings.typing} accessibilityLiveRegion="polite">
      <EvyHead feeling="thinking" size={36} />
      <View style={[styles.bubble, { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }]}>
        {[0, 1, 2].map((index) => (
          <Dot key={index} delay={index * (DOT_MS / 3)} still={still} />
        ))}
        {still && (
          <ThemedText type="caption" themeColor="textSecondary">
            {companionStrings.typing}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    borderBottomLeftRadius: Radius.small,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});
