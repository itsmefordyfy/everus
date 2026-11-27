import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { DEFAULT_ENVELOPE, PAPERS, type EnvelopeStyle } from '../lib/envelope-style';
import type { LetterThemeId } from '../lib/themes';
import { NOTES_STRINGS } from '../strings';
import { LetterBackground } from './letter-background';
import { WaxSeal } from './wax-seal';

export type LoveLetterEnvelopeProps = {
  /** "From Clifford", written on the front. */
  fromName: string;
  /** "Dear Francez," on the letter that slides out. */
  salutation: string;
  /** The letter's stationery: it shows on the sheet as it comes out. */
  theme: LetterThemeId;
  /** Starts the opening (the seal or the card's Open button). */
  opening: boolean;
  /** Tapping the seal. */
  onPressSeal: () => void;
  /** The opening has finished: the letter is out. */
  onOpened: () => void;
  width?: number;
  /** The sender's seal colour, monogram and paper (EverUs Pro); the default envelope when left out. Shown to everyone. */
  envelope?: EnvelopeStyle;
  /** A still picture of the sealed envelope (the composer's live preview): no float, the seal isn't a button, no empty space above. */
  preview?: boolean;
};

const S = NOTES_STRINGS.arrival;

/** Ms of each beat: the seal lifts, the flap folds up, the letter slides out. About 850 ms in all. */
const SEAL_MS = 180;
const FLAP_MS = 220;
const PAPER_MS = 420;
const HANDOFF_MS = 160;

/**
 * A sealed envelope for a letter that has just arrived (owner, 2026-11-23: "for letters, make it an envelope, and when
 * they open it it's like a paper opening"). It floats gently while it waits; opening it lifts the wax seal, folds the
 * flap up and slides the letter, on its own stationery, out of the pocket. With Reduce Motion it doesn't float and
 * the opening is a short fade. Drawn in layers: the inside of the envelope, the open flap, the letter, the front
 * pocket, the closed flap and the seal.
 */
export function LoveLetterEnvelope({ fromName, salutation, theme: letterTheme, opening, onPressSeal, onOpened, width = 260, envelope = DEFAULT_ENVELOPE, preview = false }: LoveLetterEnvelopeProps) {
  const theme = useTheme();
  // The paper's colours; the default white envelope keeps drawing from the theme (light and dark).
  const paperColours = PAPERS[envelope.paper];
  const pocketFill = paperColours?.pocket ?? theme.backgroundElement;
  const flapFill = paperColours?.flap ?? theme.primarySoft;
  const insideFill = paperColours?.inside ?? theme.softRose;
  const edge = paperColours?.edge ?? theme.border;
  const reduceMotion = useReducedMotion();
  const height = Math.round(width * 0.64);
  const rise = Math.round(height * 0.62);
  const apex = height * 0.55;
  const paperWidth = width * 0.84;
  const paperHeight = height * 0.92;

  const float = useSharedValue(0);
  const seal = useSharedValue(0);
  const flapDown = useSharedValue(0);
  const flapUp = useSharedValue(0);
  const paper = useSharedValue(0);
  const fade = useSharedValue(1);

  // Waiting: a slow, small float (none with Reduce Motion).
  useEffect(() => {
    if (reduceMotion || opening || preview) return;
    float.set(withRepeat(withSequence(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1600, easing: Easing.inOut(Easing.sin) })), -1));
    return () => cancelAnimation(float);
  }, [float, reduceMotion, opening, preview]);

  useEffect(() => {
    if (!opening) return;
    cancelAnimation(float);
    float.set(withTiming(0, { duration: 120 }));
    const finish = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(onOpened);
    };
    // The envelope fades out as its letter is done sliding, so the letter then fades in over a clean stage: before, it vanished
    // in one frame and the next view started from nothing, which read as a flicker (owner, 2026-11-24: "the animation is glitchy").
    const handOff = (finished?: boolean) => {
      'worklet';
      if (finished) fade.set(withTiming(0, { duration: HANDOFF_MS, easing: Easing.out(Easing.quad) }, finish));
    };
    if (reduceMotion) {
      fade.set(withTiming(0.4, { duration: 200 }, finish));
      return;
    }
    const ease = Easing.out(Easing.cubic);
    seal.set(withTiming(1, { duration: SEAL_MS, easing: ease }));
    flapDown.set(withDelay(SEAL_MS - 60, withTiming(1, { duration: FLAP_MS, easing: Easing.in(Easing.quad) })));
    flapUp.set(withDelay(SEAL_MS - 60 + FLAP_MS, withTiming(1, { duration: FLAP_MS, easing: ease })));
    paper.set(withDelay(SEAL_MS + FLAP_MS * 2 - 120, withTiming(1, { duration: PAPER_MS, easing: ease }, handOff)));
    // `onOpened` is the caller's; the opening runs once per `opening`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opening]);

  const stageStyle = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: -4 * float.get() }] }));
  const sealStyle = useAnimatedStyle(() => ({ opacity: 1 - seal.get(), transform: [{ scale: 1 + 0.35 * seal.get() }] }));
  // The flap folds flat (its height shrinks to nothing from its hinge, then grows back upward on the other side) instead of
  // turning in 3D: a layer in a perspective rotation is drawn without edge smoothing, which left the flap's diagonal edges
  // jagged and pixelated while it moved (owner, 2026-11-24).
  const flapDownStyle = useAnimatedStyle(() => ({
    opacity: flapDown.get() < 1 ? 1 : 0,
    transform: [{ scaleY: Math.max(0.001, 1 - flapDown.get()) }],
  }));
  const flapUpStyle = useAnimatedStyle(() => ({
    opacity: flapDown.get() < 1 ? 0 : 1,
    transform: [{ scaleY: Math.max(0.001, flapUp.get()) }],
  }));
  const paperStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -rise * 0.92 * paper.get() }] }));

  const sealView = <WaxSeal size={SEAL_SIZE} seal={envelope.seal} monogram={envelope.monogram} />;
  const body = (
    <Animated.View style={[{ width, height: height + rise }, preview && styles.previewInner, { top: preview ? -rise : 0 }, stageStyle]} accessible accessibilityRole="image" accessibilityLabel={`${S.envelopeLabel} ${S.from(fromName)}`}>
      {/* The inside of the envelope. */}
      <View style={[styles.layer, { top: rise, width, height, borderRadius: Radius.small, backgroundColor: insideFill }]} />

      {/* The flap once open: standing up behind the letter. */}
      <Animated.View style={[styles.layer, styles.fromBottom, { top: rise - apex, width, height: apex }, flapUpStyle]} pointerEvents="none">
        <Svg width={width} height={apex}>
          <Path d={`M0 ${apex} L${width / 2} 0 L${width} ${apex} Z`} fill={flapFill} stroke={edge} strokeWidth={1} />
        </Svg>
      </Animated.View>

      {/* The letter, on its stationery. */}
      <Animated.View
        style={[styles.layer, styles.paper, { top: rise + height * 0.06, left: (width - paperWidth) / 2, width: paperWidth, height: paperHeight, backgroundColor: theme.backgroundElement }, paperStyle]}
        pointerEvents="none">
        <LetterBackground theme={letterTheme} radius={Radius.small} scale={0.6} />
        <View style={[styles.sheet, letterTheme !== 'plain' && styles.sheetInset, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="special" numberOfLines={1}>
            {salutation}
          </ThemedText>
          <View style={[styles.line, { backgroundColor: theme.border }]} />
          <View style={[styles.line, { backgroundColor: theme.border }]} />
          <View style={[styles.line, styles.lineShort, { backgroundColor: theme.border }]} />
        </View>
      </Animated.View>

      {/* The front pocket, with the V where the flap meets it. */}
      <View style={[styles.layer, { top: rise, width, height }]} pointerEvents="none">
        <Svg width={width} height={height}>
          <Path
            d={`M0 0 L${width / 2} ${apex} L${width} 0 L${width} ${height - Radius.small} Q${width} ${height} ${width - Radius.small} ${height} L${Radius.small} ${height} Q0 ${height} 0 ${height - Radius.small} Z`}
            fill={pocketFill}
            stroke={edge}
            strokeWidth={1}
          />
          <Path d={`M0 ${height} L${width * 0.42} ${apex * 0.95}`} stroke={edge} strokeWidth={1} />
          <Path d={`M${width} ${height} L${width * 0.58} ${apex * 0.95}`} stroke={edge} strokeWidth={1} />
        </Svg>
        <ThemedText type="date" themeColor="primary" style={[styles.from, paperColours && { color: paperColours.ink }]} numberOfLines={1}>
          {S.from(fromName)}
        </ThemedText>
      </View>

      {/* The flap, closed over the letter. */}
      <Animated.View style={[styles.layer, styles.fromTop, { top: rise, width, height: apex }, flapDownStyle]} pointerEvents="none">
        <Svg width={width} height={apex}>
          <Path d={`M0 0 L${width / 2} ${apex} L${width} 0 Z`} fill={flapFill} stroke={edge} strokeWidth={1} />
        </Svg>
      </Animated.View>

      {/* The seal where the flap closes: tapping it opens the letter. */}
      <Animated.View style={[styles.layer, { top: rise + apex - SEAL_SIZE / 2, left: width / 2 - SEAL_SIZE / 2 }, sealStyle]}>
        {preview ? (
          sealView
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={S.open} hitSlop={Spacing.two} disabled={opening} onPress={onPressSeal}>
            {sealView}
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
  // The preview shows only the envelope itself: the empty room above it (where the letter rises) is clipped away.
  return preview ? <View style={{ width, height, overflow: 'hidden' }}>{body}</View> : body;
}

const SEAL_SIZE = 52;

const styles = StyleSheet.create({
  previewInner: {
    position: 'absolute',
    left: 0,
  },
  layer: {
    position: 'absolute',
    left: 0,
  },
  fromTop: {
    transformOrigin: 'top',
  },
  fromBottom: {
    transformOrigin: 'bottom',
  },
  paper: {
    borderRadius: Radius.small,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  sheet: {
    flex: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  sheetInset: {
    margin: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.one,
  },
  line: {
    height: 3,
    borderRadius: 2,
  },
  lineShort: {
    width: '55%',
  },
  from: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: Spacing.three,
    textAlign: 'center',
  },
});
