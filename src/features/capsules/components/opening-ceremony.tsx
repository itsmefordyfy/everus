import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Spacing } from '@/constants/theme';
import { WaxSeal } from '@/features/notes';
import { successFeedback, tapFeedback } from '@/lib/haptics';

import { CAPSULE_STRINGS } from '../strings';
import { Envelope } from './envelope';

export type OpeningCeremonyProps = {
  /** The words on the envelope ("you miss me", a capsule's title) and what's above and under them. */
  condition: string;
  overline?: string;
  caption?: string;
  /** Already opened by this person: show what's inside at once. */
  opened: boolean;
  openLabel: string;
  /** Records the opening (`capsule_opens`); resolves false when it failed, so the envelope stays sealed. */
  onOpen: () => Promise<boolean>;
  failedText: string;
  /** What's revealed: the letter, the keepsakes. */
  children: ReactNode;
};

/** Where the large envelope's seal sits (its flap is 120 pt tall, the seal centred on the flap's point). */
const SEAL_SIZE = 64;
const SEAL_CENTER = 120 * (38 / 40);
const OPEN_MS = 1100;
const OPEN_REDUCED_MS = 450;

/**
 * Opening a sealed letter or capsule: tap, the wax seal breaks (it lifts, turns and fades), the envelope falls away and
 * the letter unfolds from its top edge. With Reduce Motion it's a gentle cross-fade. The opening is saved first, so a
 * failure leaves the envelope sealed and says so.
 */
export function OpeningCeremony({ condition, overline, caption, opened, openLabel, onOpen, failedText, children }: OpeningCeremonyProps) {
  const reduceMotion = useReducedMotion();
  const [ceremony, setPhase] = useState<'sealed' | 'opening' | 'open'>(opened ? 'open' : 'sealed');
  // Opened on the other phone, or by a sync, while it sat sealed here: just show it.
  const phase = opened && ceremony === 'sealed' ? 'open' : ceremony;
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const seal = useSharedValue(0);
  const envelope = useSharedValue(0);
  const letter = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const open = async () => {
    if (busy) return;
    tapFeedback();
    setBusy(true);
    setFailed(false);
    const ok = await onOpen().catch(() => false);
    setBusy(false);
    if (!ok) {
      setFailed(true);
      return;
    }
    successFeedback();
    setPhase('opening');
    if (reduceMotion) {
      envelope.set(withTiming(1, { duration: 200 }));
      letter.set(withDelay(150, withTiming(1, { duration: 280 })));
    } else {
      seal.set(withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
      envelope.set(withDelay(320, withTiming(1, { duration: 320, easing: Easing.in(Easing.quad) })));
      letter.set(withDelay(480, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) })));
    }
    timer.current = setTimeout(() => setPhase('open'), reduceMotion ? OPEN_REDUCED_MS : OPEN_MS);
  };

  const sealStyle = useAnimatedStyle(() => ({
    opacity: 1 - seal.get(),
    transform: [{ scale: 1 + 0.3 * seal.get() }, { rotate: `${-20 * seal.get()}deg` }],
  }));
  const envelopeStyle = useAnimatedStyle(() => ({
    opacity: 1 - envelope.get(),
    transform: [{ translateY: 16 * envelope.get() }],
  }));
  const letterStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: letter.get() }
      : { opacity: letter.get(), transformOrigin: 'top', transform: [{ perspective: 900 }, { rotateX: `${-75 * (1 - letter.get())}deg` }] },
  );

  if (phase === 'open') return <View style={styles.stack}>{children}</View>;

  const sealed = (
    <View>
      <Envelope condition={condition} overline={overline} caption={caption} sealed large showSeal={false} />
      <Animated.View pointerEvents="none" style={[styles.seal, sealStyle]}>
        <WaxSeal size={SEAL_SIZE} />
      </Animated.View>
    </View>
  );

  if (phase === 'sealed') {
    return (
      <View style={styles.stack}>
        {sealed}
        <Button title={openLabel} icon="mail-open" loading={busy} onPress={() => void open()} accessibilityHint={CAPSULE_STRINGS.ceremony.breakSeal} />
        {failed && <Notice tone="danger" message={failedText} />}
      </View>
    );
  }

  return (
    <View accessibilityLabel={CAPSULE_STRINGS.ceremony.opening}>
      <Animated.View style={[styles.stack, letterStyle]}>{children}</Animated.View>
      <Animated.View pointerEvents="none" style={[styles.over, envelopeStyle]}>
        {sealed}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: Spacing.three,
  },
  seal: {
    position: 'absolute',
    left: '50%',
    marginLeft: -SEAL_SIZE / 2,
    top: SEAL_CENTER - SEAL_SIZE / 2,
  },
  over: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
