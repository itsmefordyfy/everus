import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { successFeedback } from '@/lib/haptics';
import { kvGet, kvSet } from '@/lib/kv';

const SEEN_KEY = (gate: string) => `connect:revealed:${gate}`;
const FLIP_MS = 520;
const FLIP_DELAY_MS = 260;

/**
 * Whether this is the moment a gate is revealed on this phone: the first time it is seen revealed. Remembered per gate
 * on the phone, so the unveiling (and Evy) happens once, not on every visit.
 */
export function useRevealMoment(gate: string, revealed: boolean): boolean {
  const [seenBefore] = useState(() => kvGet(SEEN_KEY(gate)) !== null);
  useEffect(() => {
    if (!revealed || seenBefore) return;
    kvSet(SEEN_KEY(gate), '1');
    successFeedback();
  }, [gate, revealed, seenBefore]);
  return revealed && !seenBefore;
}

export type RevealPairProps = {
  gate: string;
  myLabel: string;
  partnerLabel: string;
  mine: ReactNode;
  partner: ReactNode;
  /** The live reveal (the question or check-in screen): the unveiling plays the first time. Off in history lists. */
  celebrate?: boolean;
};

/**
 * Both answers side by side. The first time a gate is revealed, the partner's card turns over like a card being
 * flipped and Evy cheers once; with Reduce Motion both simply appear.
 */
export function RevealPair({ gate, myLabel, partnerLabel, mine, partner, celebrate = false }: RevealPairProps) {
  const moment = useRevealMoment(gate, celebrate);
  const reduceMotion = useReducedMotion();
  const animate = moment && !reduceMotion;
  const flip = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) flip.set(withDelay(FLIP_DELAY_MS, withTiming(1, { duration: FLIP_MS, easing: Easing.out(Easing.cubic) })));
  }, [animate, flip]);
  const turning = useAnimatedStyle(() => ({
    opacity: flip.get() < 0.02 ? 0 : 1,
    transform: [{ perspective: 900 }, { rotateY: `${(1 - flip.get()) * 90}deg` }, { scale: 0.96 + 0.04 * flip.get() }],
  }));

  return (
    <View style={styles.container}>
      {moment && <Evy pose="excited" size={96} style={styles.evy} />}
      <View style={styles.pair}>
        <AnswerPanel label={myLabel}>{mine}</AnswerPanel>
        <Animated.View style={[styles.flex, turning]}>
          <AnswerPanel label={partnerLabel} highlighted>
            {partner}
          </AnswerPanel>
        </Animated.View>
      </View>
    </View>
  );
}

type AnswerPanelProps = { label: string; highlighted?: boolean; children: ReactNode };

function AnswerPanel({ label, highlighted = false, children }: AnswerPanelProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      style={[styles.panel, styles.flex, { backgroundColor: highlighted ? theme.backgroundSecondary : theme.backgroundElement, boxShadow: highlighted ? undefined : theme.shadowCard }]}>
      <ThemedText type="overline" themeColor="textSecondary">
        {label.toUpperCase()}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  evy: {
    alignSelf: 'center',
  },
  pair: {
    flexDirection: 'row',
    gap: Spacing.two + Spacing.one,
    alignItems: 'stretch',
  },
  flex: {
    flex: 1,
  },
  panel: {
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    padding: Spacing.three,
    gap: Spacing.two,
    minHeight: 120,
  },
});
