import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { LampMood } from '../lib/lamp';
import { useTheme } from '@/hooks/use-theme';

import { useAppliedLampStyle } from '../hooks/use-lamp-style';
import { lampPalette } from '../lib/lamp-look';
import { LAMP_RHYTHMS } from '../lib/lamp-rhythm';

/** A heart in a 100 x 92 box. */
const HEART = 'M50 90 C18 63 4 44 4 27 C4 13 15 4 28 4 C38 4 46 9 50 18 C54 9 62 4 72 4 C85 4 96 13 96 27 C96 44 82 63 50 90 Z';

/** The heart is drawn in 100 x 92 units; this sets it into the lamp's 100 x 100 box (62 wide, its point just over the base). */
const HEART_PLACE = 'translate(19 8) scale(0.62)';
/** The filament: a small heart outline in the middle of the glass, with two wires down to the base. */
const FILAMENT = HEART;
const FILAMENT_PLACE = 'translate(34 22) scale(0.32)';
/** The screw base's metal. */
const BASE = { metal: '#B7B0BD', line: '#8C8592', neck: '#9E97A4', tip: '#6F6877' } as const;

/** How strongly each mood lights the lamp, 0 to 1. */
const BRIGHTNESS: Record<LampMood, number> = { dark: 0, you: 0.9, them: 0.9, both: 1 };

export type HeartLampProps = {
  mood: LampMood;
  /** The side of the square the lamp and its glow are drawn in. */
  size: number;
};

/**
 * The lamp itself (owner's request, 2026-11-24): a heart-shaped light bulb, a glass heart on a small screw base with a filament
 * inside, that lights red when it is touched (vivid red for your touch, coral for your partner's, red-gold for both). It fades
 * between moods and breathes with the beat while lit (not with Reduce Motion on, where it only fades).
 */
export function HeartLamp({ mood, size }: HeartLampProps) {
  const theme = useTheme();
  const style = useAppliedLampStyle();
  const palette = lampPalette(theme, style.colour);
  const breath = LAMP_RHYTHMS[style.rhythm].breathMs;
  const reduceMotion = useReducedMotion();
  const light = useSharedValue(0);
  const beat = useSharedValue(1);

  useEffect(() => {
    light.set(withTiming(BRIGHTNESS[mood], { duration: 380, easing: Easing.out(Easing.quad) }));
    cancelAnimation(beat);
    if (mood === 'dark' || reduceMotion) {
      beat.set(withTiming(1, { duration: 200 }));
      return;
    }
    // Your own touch breathes at the lamp's own pace; the partner's and both follow this phone's rhythm.
    const period = mood === 'both' ? breath.both : mood === 'them' ? breath.them : 520;
    beat.set(withRepeat(withSequence(withTiming(1.05, { duration: period * 0.4 }), withTiming(1, { duration: period * 0.6 })), -1));
  }, [mood, reduceMotion, light, beat, breath]);

  const glow = useAnimatedStyle(() => ({ opacity: light.get(), transform: [{ scale: 0.9 + light.get() * 0.2 }] }));
  const lit = useAnimatedStyle(() => ({ opacity: light.get() }));
  // The glass breathes with the beat; the base stays still.
  const bulb = useAnimatedStyle(() => ({ transform: [{ scale: beat.get() }] }));

  const colors = palette.light[mood === 'dark' ? 'you' : mood];
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');

  return (
    <View style={{ width: size, height: size }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Animated.View style={[StyleSheet.absoluteFill, glow]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`glow${id}`} cx="50" cy="50" rx="50" ry="50" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={colors.glow} stopOpacity="0.8" />
              <Stop offset="0.55" stopColor={colors.glow} stopOpacity="0.25" />
              <Stop offset="1" stopColor={colors.glow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="50" r="50" fill={`url(#glow${id})`} />
        </Svg>
      </Animated.View>

      {/* The glass heart: dark (the accent's tint) and the lit layer over it, with the filament inside. */}
      <Animated.View style={[StyleSheet.absoluteFill, bulb]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <G transform={HEART_PLACE}>
            <Path d={HEART} fill={palette.off.body} stroke={palette.off.rim} strokeWidth={2.2} />
            <G opacity={0.55}>
              <Path d={FILAMENT} transform={FILAMENT_PLACE} fill="none" stroke={palette.off.filament} strokeWidth={5} strokeLinejoin="round" />
              <Line x1="44" y1="88" x2="44" y2="52" stroke={palette.off.filament} strokeWidth={3} strokeLinecap="round" />
              <Line x1="56" y1="88" x2="56" y2="52" stroke={palette.off.filament} strokeWidth={3} strokeLinecap="round" />
            </G>
          </G>
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, lit]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id={`lit2${id}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.top} />
                <Stop offset="1" stopColor={colors.bottom} />
              </LinearGradient>
            </Defs>
            <G transform={HEART_PLACE}>
              <Path d={HEART} fill={`url(#lit2${id})`} />
              <Path d="M22 24 C24 17 30 13 37 13" stroke={colors.shine} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.65} />
              <Path d={FILAMENT} transform={FILAMENT_PLACE} fill="none" stroke={colors.filament} strokeWidth={5} strokeLinejoin="round" />
              <Line x1="44" y1="88" x2="44" y2="52" stroke={colors.filament} strokeWidth={3} strokeLinecap="round" />
              <Line x1="56" y1="88" x2="56" y2="52" stroke={colors.filament} strokeWidth={3} strokeLinecap="round" />
            </G>
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* The bulb's neck and screw base: a plain metal, not the theme's. */}
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Rect x="44" y="66" width="12" height="4" fill={BASE.neck} />
        <Rect x="38" y="69" width="24" height="15" rx="3" fill={BASE.metal} />
        <Line x1="38" y1="73" x2="62" y2="73" stroke={BASE.line} strokeWidth={1.6} />
        <Line x1="38" y1="77" x2="62" y2="77" stroke={BASE.line} strokeWidth={1.6} />
        <Line x1="38" y1="81" x2="62" y2="81" stroke={BASE.line} strokeWidth={1.6} />
        <Path d="M44 84 L56 84 L54 89 Q50 91 46 89 Z" fill={BASE.tip} />
      </Svg>
    </View>
  );
}
