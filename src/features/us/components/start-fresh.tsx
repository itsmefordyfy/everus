import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';

import { exportBackup } from '../api/backup-file';
import { startFresh } from '../api/reset-flows';
import { US_STRINGS } from '../strings';

const L = US_STRINGS.link;

export type StartFreshProps = {
  /** Called once the earlier story is cleared: linking may go on. */
  onDone: () => void;
};

/**
 * "Start a new story", shown by Connect before any code is shown or accepted while this phone holds a story shared in
 * an earlier connection (the lead's privacy rule: it must never reach a new partner). Offers a backup file first, then
 * removes the earlier shared story (profile, journal and mood stay).
 */
export function StartFresh({ onDone }: StartFreshProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<'export' | 'fresh' | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const runExport = async () => {
    setBusy('export');
    setMessage(null);
    try {
      await exportBackup(US_STRINGS.backup.exportTitle);
      setMessage({ tone: 'success', text: L.freshExported });
    } catch {
      setMessage({ tone: 'danger', text: US_STRINGS.backup.failed });
    } finally {
      setBusy(null);
    }
  };

  const runFresh = async () => {
    setBusy('fresh');
    try {
      await startFresh();
      setConfirming(false);
      onDone();
    } catch {
      setConfirming(false);
      setMessage({ tone: 'danger', text: L.freshFailed });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <Button title={L.freshExport} icon="download" variant="secondary" loading={busy === 'export'} disabled={busy === 'fresh'} onPress={() => void runExport()} />
          <Button title={L.freshStart} variant="primary" disabled={busy !== null} onPress={() => setConfirming(true)} />
        </View>
      }
      contentStyle={styles.content}>
      <View style={styles.center}>
        <Evy pose="memories" size={160} />
        <ThemedText type="largeTitle" style={styles.text} accessibilityRole="header">
          {L.freshTitle}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary" style={styles.text}>
          {L.freshIntro}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary" style={styles.text}>
          {L.freshKeep}
        </ThemedText>
        {message && <Notice tone={message.tone} message={message.text} style={styles.notice} />}
      </View>
      <ConfirmationDialog
        visible={confirming}
        title={L.freshConfirmTitle}
        message={L.freshConfirmMessage}
        confirmLabel={L.freshConfirmAction}
        destructive
        busy={busy === 'fresh'}
        onConfirm={() => void runFresh()}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
  },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  text: {
    textAlign: 'center',
  },
  footer: {
    gap: Spacing.two,
  },
  notice: {
    alignSelf: 'stretch',
  },
});
