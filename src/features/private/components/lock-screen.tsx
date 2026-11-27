import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { IconSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { authenticateOwner, useDeviceLock, type AuthOutcome } from '../hooks/use-device-lock';
import { PRIVATE_STRINGS } from '../strings';

export type LockScreenProps = {
  /** Unlocked: open the space. */
  onUnlock: () => void;
  /** "Not now" or Android's back: leave the private space. */
  onLeave: () => void;
};

const S = PRIVATE_STRINGS.lock;
const WELL = 72;

/**
 * Covers the whole private space (header and any open page) while it's locked. Asks for Face ID / a fingerprint once
 * on its own when it appears with the app in front; after a cancel it waits for Unlock. The phone's passcode is the
 * fallback, so the owner can always get in while the phone has one.
 */
export function LockScreen({ onUnlock, onLeave }: LockScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const lock = useDeviceLock();
  const [outcome, setOutcome] = useState<AuthOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const asked = useRef(false);

  const unlock = async () => {
    if (busy) return;
    setBusy(true);
    const result = await authenticateOwner(S.prompt);
    setBusy(false);
    setOutcome(result);
    if (result === 'success') onUnlock();
  };

  // Ask once on its own, as soon as the app is in front (asking from the background fails on iOS).
  useEffect(() => {
    const askOnce = () => {
      if (asked.current || AppState.currentState !== 'active') return;
      asked.current = true;
      void unlock();
    };
    askOnce();
    const subscription = AppState.addEventListener('change', askOnce);
    return () => subscription.remove();
    // Runs once; `unlock` reads the latest state when called.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Android's back leaves the space instead of going back underneath the cover.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onLeave();
      return true;
    });
    return () => subscription.remove();
  }, [onLeave]);

  const unavailable = outcome === 'unavailable' || lock.available === false;

  return (
    <View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: theme.background, paddingTop: insets.top + Spacing.five, paddingBottom: insets.bottom + Spacing.four, paddingLeft: insets.left + Spacing.four, paddingRight: insets.right + Spacing.four }]}>
      <View style={styles.center}>
        <View style={[styles.well, { backgroundColor: theme.primarySoft }]}>
          <Icon name={lock.method === 'faceId' ? 'scan-face' : 'lock'} size={IconSize.large + 8} color="primary" />
        </View>
        <ThemedText type="title" style={styles.centerText} accessibilityRole="header">
          {unavailable ? S.unavailableTitle : S.lockedTitle}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary" style={styles.centerText}>
          {unavailable ? S.unavailableMessage : S.lockedMessage(lock.methodLabel)}
        </ThemedText>
        {outcome === 'failed' && <Notice tone="danger" message={S.failed} style={styles.notice} />}
      </View>
      <View style={styles.actions}>
        {unavailable ? (
          <Button title={S.openSettings} icon="settings" onPress={() => void Linking.openSettings().catch(() => {})} />
        ) : (
          <Button title={S.unlock} icon={lock.method === 'faceId' ? 'scan-face' : 'lock-open'} loading={busy} onPress={() => void unlock()} />
        )}
        <Button title={S.notNow} variant="ghost" onPress={onLeave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    justifyContent: 'space-between',
    zIndex: 10,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    maxWidth: 420,
    alignSelf: 'center',
  },
  well: {
    width: WELL,
    height: WELL,
    borderRadius: WELL / 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  centerText: {
    textAlign: 'center',
  },
  notice: {
    marginTop: Spacing.two,
    alignSelf: 'stretch',
  },
  actions: {
    gap: Spacing.two,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
});
