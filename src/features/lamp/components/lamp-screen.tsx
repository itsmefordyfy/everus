import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { useModalPadding } from '@/components/ui/modal-safe-area';
import { Spacing } from '@/constants/theme';
import { DismissButton, StageBackdrop, StageInk, StageText, stageFor, usePartner } from '@/features/notes';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useViewport } from '@/hooks/use-viewport';
import { tapFeedback } from '@/lib/haptics';
import { useAppSelector } from '@/store/hooks';
import { selectDemo } from '@/store/settings-slice';

import { useLamp } from '../hooks/use-lamp';
import { useLampStyleControls } from '../hooks/use-lamp-style';
import { GLOW_MS } from '../lib/lamp';
import { LAMP_STRINGS as S } from '../strings';
import { HeartLamp } from './heart-lamp';
import { LampStylePanel } from './lamp-style-panel';
import { LampTorch } from './lamp-torch';

/**
 * The heart lamp (owner's request, 2026-11-24, like the paired lamps of the drama "I'm Not a Robot"): just the heart, on the same
 * stage as a love letter (the app blurred behind it, a round close button), that you touch and hold. Wherever your partner is,
 * their phone lights up and buzzes while you do, and yours does the same when they touch theirs; together the light turns gold.
 * For anyone who can't hold a finger down, "Send a glow" lights it for a few seconds. The route is a transparent modal, so there
 * is an app behind to blur.
 */
export function LampScreen() {
  const scheme = useColorScheme();
  const look = stageFor({ scheme });
  const viewport = useViewport();
  const padding = useModalPadding(Spacing.four);
  const partner = usePartner();
  const demo = useAppSelector(selectDemo);
  const lamp = useLamp();
  const [styling, setStyling] = useState(false);
  const { locked: styleLocked } = useLampStyleControls();
  const glowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (glowTimer.current) clearTimeout(glowTimer.current);
    },
    [],
  );

  const close = () => router.back();
  const name = partner.name;

  const sendGlow = () => {
    tapFeedback();
    if (glowTimer.current) clearTimeout(glowTimer.current);
    lamp.press('glow');
    glowTimer.current = setTimeout(lamp.release, GLOW_MS);
  };

  const status = lamp.mood === 'dark' ? S.status.dark(name, lamp.partnerHere) : lamp.mood === 'you' ? S.status.you(name, lamp.partnerHere, lamp.connected) : lamp.mood === 'them' ? S.status.them(name) : S.status.both;
  const lampSize = Math.min(viewport.width - padding.paddingLeft - padding.paddingRight, 320);

  return (
    <StageInk look={look}>
      <View style={styles.root}>
        <StageBackdrop look={look} />
        {/* No scrolling while a finger is on the lamp: a slight drag would let the scroll view take the touch and end the hold
            early, turning the partner's torch off while the finger is still down. */}
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.frame, padding]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEnabled={!lamp.youTouching}>
          {!lamp.linked ? (
            <View style={styles.content}>
              <Evy pose="in-love" size={140} />
              <StageText type="title" style={styles.center} accessibilityRole="header">
                {S.needTitle}
              </StageText>
              <StageText type="body" muted style={styles.center}>
                {S.needBody}
              </StageText>
              <Button title={S.connect} icon="qr-code" onPress={() => router.replace('/link' as Href)} />
            </View>
          ) : (
            <View style={styles.content}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={S.label(name)}
                accessibilityHint={S.hint}
                onPressIn={() => lamp.press('hold')}
                onPressOut={lamp.release}
                // Dragging a finger off the lamp ends the touch, as lifting it does.
                pressRetentionOffset={{ top: 24, left: 24, right: 24, bottom: 24 }}
                hitSlop={Spacing.three}>
                <HeartLamp mood={lamp.mood} size={lampSize} />
              </Pressable>
              <StageText type="bodySemiBold" style={styles.center} accessibilityLiveRegion="polite">
                {demo ? S.demo : status}
              </StageText>
              <Button title={S.glow} icon="sparkles" variant="secondary" onPress={sendGlow} />
              {/* Style (Pro): the lamp itself stays free; this opens the colours, rhythms and hearts this month. */}
              <Button
                title={styling ? S.style.close : S.style.open}
                icon="palette"
                variant="ghost"
                size="small"
                locked={styleLocked}
                accessibilityHint={S.style.openHint}
                accessibilityState={{ expanded: styling }}
                onPress={() => setStyling((open) => !open)}
              />
              {styling && <LampStylePanel partnerName={name} />}
            </View>
          )}
        </ScrollView>
        <DismissButton label={S.close} onPress={close} />
        {lamp.linked && <LampTorch partnerTouching={lamp.themTouching} touchingSince={lamp.themSince} />}
      </View>
    </StageInk>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  frame: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  content: { width: '100%', maxWidth: 420, alignItems: 'center', gap: Spacing.four },
  center: { textAlign: 'center' },
});
