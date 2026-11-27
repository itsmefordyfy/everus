import { useEffect } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { ConfettiFall } from '@/components/confetti-fall';
import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { useModalPadding } from '@/components/ui/modal-safe-area';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useViewport } from '@/hooks/use-viewport';
import { successFeedback } from '@/lib/haptics';
import { endProCelebration, useProCelebration } from '@/lib/pro-celebration';

import { SUBSCRIPTION_STRINGS as S } from '../strings';

/** Takes no props; mounted once in the root layout. */
export type ProCelebrationHostProps = Record<string, never>;

/**
 * Evy celebrating once Pro is on, after a purchase: a card in a dimmed modal with confetti falling through it, over the
 * screen beneath the paywall, which closes first (`celebrateProAfterClose`). A copy of Pawfetti's Pro welcome (owner's
 * request, 2026-11-23). Shown only once the store confirms the purchase, never on the tap alone.
 */
export function ProCelebrationHost(_props: ProCelebrationHostProps) {
  const celebration = useProCelebration();
  return (
    <Modal visible={celebration > 0} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={endProCelebration}>
      {/* Keyed by the celebration, so each one gets a fresh fall of confetti. */}
      {celebration > 0 && <Celebration key={celebration} onDone={endProCelebration} />}
    </Modal>
  );
}

function Celebration({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const { height } = useViewport();
  const padding = useModalPadding();
  useEffect(() => {
    successFeedback();
  }, []);
  return (
    <View style={[styles.backdrop, padding, { backgroundColor: theme.overlay }]} accessibilityViewIsModal>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]} accessibilityLiveRegion="polite">
        <Evy pose="flying" size={160} />
        <ThemedText type="title" style={styles.center} accessibilityRole="header">
          {S.celebration.title}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {S.celebration.message}
        </ThemedText>
        <View style={styles.action}>
          <Button title={S.celebration.done} icon="heart" onPress={onDone} />
        </View>
      </View>
      {/* Over the card, falling through it, but never in the way of a tap. */}
      <ConfettiFall height={height} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: MaxContentWidth / 2,
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Radius.large + 10,
    borderCurve: 'continuous',
    boxShadow: '0 18px 40px rgba(0, 0, 0, 0.3)',
  },
  center: {
    textAlign: 'center',
  },
  action: {
    alignSelf: 'stretch',
    marginTop: Spacing.two,
  },
});
