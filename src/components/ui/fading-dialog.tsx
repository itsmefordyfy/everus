import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useReportOverlay } from '@/lib/overlay-signal';

import { ModalSafeArea, useModalPadding } from './modal-safe-area';
import { UI_STRINGS } from './strings';

export type FadingDialogProps = {
  visible: boolean;
  /** Tapping outside the card, or Android's back. */
  onCancel: () => void;
  children: ReactNode;
  /** Ms the card stays invisible once mounted, so content that measures itself first (a calendar) shows in one clean fade. */
  settleMs?: number;
  /** Something drawn over the whole screen, above the card and taking no touches (a shower of hearts behind a letter). */
  overlay?: ReactNode;
};

const FADE_IN_MS = 220;
const FADE_OUT_MS = 160;

/**
 * A card centred over a dimmed screen, drawn by the app so iPhone and Android are the same (PickerDialog,
 * ConfirmationDialog). The fade is the app's, not the Modal's: backdrop and card fade as one layer, and the Modal stays
 * mounted until the fade-out has finished, so the card never empties mid-fade. Reopening mid-fade turns the same fade
 * back up. While it fades out, it takes no touches. Holds still with Reduce Motion.
 */
export function FadingDialog({ visible, onCancel, children, settleMs = 0, overlay }: FadingDialogProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  // Mounted from opening until the fade-out ends; `visible` alone decides where the fade is heading.
  const [mounted, setMounted] = useState(visible);
  const opacity = useSharedValue(0);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  if (visible && !mounted) setMounted(true);
  // The rating question never opens over a dialog.
  useReportOverlay(mounted);
  useEffect(() => {
    if (visible) opacity.set(withDelay(reduceMotion ? 0 : settleMs, withTiming(1, { duration: reduceMotion ? 0 : FADE_IN_MS })));
    else
      opacity.set(
        withTiming(0, { duration: reduceMotion ? 0 : FADE_OUT_MS }, (finished) => {
          // An interrupted fade (reopened) leaves it mounted.
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
  }, [visible, reduceMotion, settleMs, opacity]);
  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onCancel}>
      {/* A Modal is its own root on Android: gestures inside it (the calendar's swipe) need their own handler root. */}
      <GestureHandlerRootView style={StyleSheet.absoluteFill}>
        {/* One layer: Android otherwise fades the card and each of its children on its own. */}
        <Animated.View style={[StyleSheet.absoluteFill, fade]} pointerEvents={visible ? 'auto' : 'none'} needsOffscreenAlphaCompositing renderToHardwareTextureAndroid>
          <Pressable accessibilityRole="button" accessibilityLabel={UI_STRINGS.cancel} onPress={onCancel} style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay }]} />
          <ModalSafeArea>
            <DialogFrame>
              <View accessibilityViewIsModal style={[styles.card, { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowRaised }]}>
                {children}
              </View>
            </DialogFrame>
          </ModalSafeArea>
          {overlay ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {overlay}
            </View>
          ) : null}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Centres the card inside the window's safe area, with at least `Spacing.three` of air on each side. */
function DialogFrame({ children }: { children: ReactNode }) {
  const padding = useModalPadding(Spacing.three);
  return (
    <View style={[styles.center, padding]} pointerEvents="box-none">
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
  },
  card: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 380,
    flexShrink: 1,
    padding: Spacing.four - Spacing.one,
    gap: Spacing.three,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
  },
});
