import { BlurView } from 'expo-blur';
import { createContext, use, type ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { ModalSafeArea, useModalPadding } from '@/components/ui/modal-safe-area';
import { Spacing } from '@/constants/theme';
import { useReportOverlay } from '@/lib/overlay-signal';

import type { StageLook } from '../lib/arrival-stage';

/**
 * Whether this build has the blur's native view: a build made before `expo-blur` was added doesn't, and drawing one there crashes,
 * so such a build shows the tint alone.
 */
const HAS_BLUR = (() => {
  try {
    return !!(globalThis as { expo?: { getViewConfig?: (module: string, view: string) => unknown } }).expo?.getViewConfig?.('ExpoBlur', 'ExpoBlurView');
  } catch {
    return false;
  }
})();

/**
 * How strongly the app behind is blurred (1 to 100). It was a "semi" blur (40, owner 2026-11-24), but at that strength the screen
 * behind still read as shapes: a dark panel's edges and its heart showed through the card ("a noticeable backdrop", owner,
 * 2026-11-24). 90 with a 38% dim fixed that but was then "too blurred and too dark" (owner, same day); 60 with a faint dim
 * is the middle: shapes dissolve into soft colour and the app's own brightness still comes through.
 */
const BLUR_INTENSITY = 60;
const DIM = 'rgba(14, 12, 16, 0.1)';

/** The words on the stage: white on the dark glass (dark ink is kept for a light glass). */
const INK = { dark: { text: '#2A2230', muted: 'rgba(42, 34, 48, 0.72)' }, light: { text: '#FFFFFF', muted: 'rgba(255, 255, 255, 0.82)' } } as const;
const InkContext = createContext<StageLook['ink']>('dark');

/** Tells `StageText` which ink reads on this stage's glass; `ArrivalStage` does it itself, a screen that draws its own stage (the heart lamp) wraps its content in this. */
export function StageInk({ look, children }: { look: StageLook; children: ReactNode }) {
  return <InkContext value={look.ink}>{children}</InkContext>;
}

export type StageTextProps = ThemedTextProps & { muted?: boolean };

/** Text drawn on the stage's glass, in the ink that reads on it. */
export function StageText({ muted = false, style, ...rest }: StageTextProps) {
  const ink = INK[use(InkContext)];
  return <ThemedText {...rest} style={[{ color: muted ? ink.muted : ink.text }, style]} />;
}

/** The stage's glass on its own (no modal, no content): frosted over what is behind it, dimmed evenly, the same on every card and on the heart lamp. */
export function StageBackdrop({ look }: { look: StageLook }) {
  return (
    <>
      {/* Frosted glass over the app with no colour of its own (iPhone). Android's separate window can't blur what is behind it, and a
          build without the blur has no native view, so there it is the same neutral tone, see-through. */}
      {HAS_BLUR ? <BlurView intensity={BLUR_INTENSITY} tint={look.tint} blurMethod="none" style={StyleSheet.absoluteFill} /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: look.fallback }]} />}
      {HAS_BLUR && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} />}
    </>
  );
}

export type ArrivalStageProps = {
  look: StageLook;
  /** Android's back button, or any outside dismissal. */
  onCancel: () => void;
  /** Shows a round close button in the top-right corner ("Later"); leave it out where the content has its own buttons. */
  onDismiss?: () => void;
  dismissLabel?: string;
  /** Drawn over the whole screen, above the content, taking no touches (falling hearts, a heartbeat). */
  overlay?: ReactNode;
  children: ReactNode;
};

/**
 * What a received letter, pulse or reaction appears on (owner, 2026-11-24: "I'm not a fan of modals with containers, make it more
 * creative and fun to look at", then "transparent and blur", "no color"): not a card in a dialog but the whole screen as frosted
 * glass with no colour of its own, over the app blurred behind it, with the content floating straight on it. Content is centred,
 * capped in width and kept inside the safe area; `overlay` is the effect layer.
 */
export function ArrivalStage({ look, onCancel, onDismiss, dismissLabel = 'Close', overlay, children }: ArrivalStageProps) {
  // A letter or a pulse from the partner is one of the couple's moments: the rating question waits for it to close.
  useReportOverlay(true);
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onCancel}>
      <GestureHandlerRootView style={StyleSheet.absoluteFill}>
        <StageBackdrop look={look} />
        <InkContext value={look.ink}>
          <ModalSafeArea>
            <Frame>{children}</Frame>
            {onDismiss && <DismissButton label={dismissLabel} onPress={onDismiss} />}
          </ModalSafeArea>
        </InkContext>
        {overlay ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {overlay}
          </View>
        ) : null}
      </GestureHandlerRootView>
    </Modal>
  );
}

/** A round close button in the top-right corner, inside the safe area (and clear of the Duo's side bars). */
export function DismissButton({ label, onPress }: { label: string; onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.dismiss, { top: insets.top + Spacing.two, right: insets.right + Spacing.three }]}>
      <GlassIconButton icon="x" appearance="dark" accessibilityLabel={label} onPress={onPress} />
    </View>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const padding = useModalPadding(Spacing.four);
  return (
    <View style={[styles.frame, padding]} pointerEvents="box-none">
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  dismiss: {
    position: 'absolute',
  },
  frame: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: Spacing.four,
  },
});
