import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { HeroGradient, HeroInk, MinTouchSize, Radius, Spacing } from '@/constants/theme';
import { tapFeedback } from '@/lib/haptics';

import { purchases } from '../api/purchases';
import { SUBSCRIPTION_STRINGS as S } from '../strings';

const APP_ICON = require('@/assets/images/icon.png');
const ICON_SIZE = 56;

/**
 * The Free plan's pitch at the top of Settings, as Pawfetti's (2026-11-23): the brand gradient, the app's icon, and one
 * button to the paywall that leads with the free trial when the store offers one. Only the label asks the store.
 */
export function UpgradeCard() {
  const router = useRouter();
  const [trialDays, setTrialDays] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    purchases
      .getOffering()
      .then((offering) => {
        if (current) setTrialDays(offering?.packages.find((pkg) => pkg.trialDays)?.trialDays ?? null);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  const cta = trialDays ? S.upgradeCard.tryFree(trialDays) : S.upgradeCard.seePlans;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${S.upgradeCard.title}. ${cta}`}
      onPress={() => {
        tapFeedback();
        router.push('/paywall' as Href);
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <LinearGradient colors={[...HeroGradient]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.body}>
        <View style={styles.text}>
          <ThemedText type="section" style={styles.ink}>
            {S.upgradeCard.title}
          </ThemedText>
          <ThemedText type="secondary" style={styles.muted}>
            {S.upgradeCard.hint}
          </ThemedText>
        </View>
        <Image source={APP_ICON} style={[styles.icon, { borderColor: HeroInk.glassBorder }]} contentFit="cover" accessibilityIgnoresInvertColors />
      </View>
      <View style={styles.cta}>
        <ThemedText type="label" style={styles.ctaText}>
          {cta}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const EVY_SIZE = 76;

export type ProCardProps = {
  /** The plan's status in one line ("Yearly · Renews 12 March 2027", or who covers it). */
  status: string;
};

/**
 * The EverUs Pro plan's card at the top of Settings, as Ulamin's `ProCard` (owner's request, 2026-11-24): the
 * `UpgradeCard` turned around, with the same brand gradient and fixed light ink, Evy instead of the app icon, the
 * plan's own status line and a button to the plan screen, whose footer opens the store's subscription page.
 */
export function ProCard({ status }: ProCardProps) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${S.activeTitle}. ${status}. ${S.manage}`}
      onPress={() => {
        tapFeedback();
        router.push('/paywall' as Href);
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <LinearGradient colors={[...HeroGradient]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.body}>
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <Icon name="crown" size={22} tint={HeroInk.text} />
            <ThemedText type="section" style={styles.ink}>
              {S.activeTitle}
            </ThemedText>
          </View>
          <ThemedText type="secondary" style={styles.muted}>
            {status}
          </ThemedText>
        </View>
        <Evy pose="happy" size={EVY_SIZE} />
      </View>
      <View style={styles.cta}>
        <ThemedText type="label" style={styles.ctaText}>
          {S.manage}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(90, 40, 64, 0.24)',
  },
  pressed: {
    opacity: 0.85,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE * 0.225,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  cta: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: MinTouchSize - 8,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    backgroundColor: HeroInk.text,
  },
  ctaText: {
    color: HeroInk.onLight,
  },
  ink: {
    color: HeroInk.text,
  },
  muted: {
    color: HeroInk.muted,
  },
});
