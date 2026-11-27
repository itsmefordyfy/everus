import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { HeroGradient, HeroInk, MinTouchSize, Radius, Spacing } from '@/constants/theme';

import { SUBSCRIPTION_STRINGS as S } from '../strings';

export type PaywallHeroProps = ViewProps & {
  title: string;
  subtitle: string;
  onClose: () => void;
};

const APP_ICON = require('@/assets/images/icon.png');
const ICON_SIZE = 52;

/**
 * The paywall's hero, as Pawfetti's (owner's call, 2026-11-23: "copy the same paywall"): the app's icon beside the
 * title on the brand gradient, one short line under them, and the close button on it, since the sheet has no header.
 * The gradient is fixed, so it uses fixed light ink.
 */
export function PaywallHero({ title, subtitle, onClose, style, ...rest }: PaywallHeroProps) {
  return (
    <View style={[styles.hero, style]} {...rest}>
      <LinearGradient colors={[...HeroGradient]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Pressable accessibilityRole="button" accessibilityLabel={S.close} hitSlop={8} onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
        <Icon name="x" size={16} tint={HeroInk.text} />
      </Pressable>
      <View style={styles.head}>
        <Image source={APP_ICON} style={[styles.icon, { borderColor: HeroInk.glassBorder }]} contentFit="cover" accessibilityIgnoresInvertColors />
        <View style={styles.titles}>
          <ThemedText type="overline" style={styles.muted}>
            {S.title.toUpperCase()}
          </ThemedText>
          <ThemedText type="section" accessibilityRole="header" style={styles.ink}>
            {title}
          </ThemedText>
        </View>
      </View>
      <ThemedText type="secondary" style={styles.muted}>
        {subtitle}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.card + 4,
    borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(90, 40, 64, 0.24)',
  },
  close: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    width: MinTouchSize - 8,
    height: MinTouchSize - 8,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: HeroInk.glass,
    zIndex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    // Clear of the close button.
    paddingRight: MinTouchSize,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    // The app icon's own corner, about 22% of its size.
    borderRadius: ICON_SIZE * 0.225,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  titles: {
    flex: 1,
    gap: Spacing.half,
  },
  ink: {
    color: HeroInk.text,
  },
  muted: {
    color: HeroInk.muted,
  },
});
