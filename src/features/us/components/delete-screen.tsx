import { router, Stack, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { FormActions } from '@/components/ui/form-actions';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useCouple } from '@/features/couple';
import { track } from '@/lib/analytics';

import { deleteEverythingOnPhone } from '../api/reset-flows';
import { useResetSettings } from '../hooks/use-us';
import { inviteProblemFor } from '../lib/invite-problems';
import { US_STRINGS } from '../strings';
import { ExplainList } from './explain-list';

const D = US_STRINGS.delete;

/**
 * Delete everything: what happens, explained first (this phone wiped, the shared copy deleted, the partner keeps their
 * archive, subscriptions are cancelled in the store), a backup offered, then a destructive confirmation. Afterwards the
 * app is as freshly installed and opens onboarding.
 */
export function DeleteScreen() {
  const couple = useCouple();
  const resetSettings = useResetSettings();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await deleteEverythingOnPhone(couple.status === 'linked');
      track('account_deleted');
      resetSettings();
      setConfirming(false);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/onboarding' as Href);
    } catch (error) {
      setConfirming(false);
      setBusy(false);
      setProblem(inviteProblemFor(error).code === 'network' ? D.failedOffline : D.failed);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: D.title, gestureEnabled: !busy }} />
      <Screen
        footer={
          <FormActions>
            <Button title={D.backupFirst} variant="secondary" icon="download" disabled={busy} onPress={() => router.push('/us/backup' as Href)} />
            <Button title={D.action} variant="danger" icon="trash-2" disabled={busy} onPress={() => setConfirming(true)} />
          </FormActions>
        }>
        <View style={styles.page}>
          <ThemedText type="largeTitle" accessibilityRole="header">
            {D.heading}
          </ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            {D.intro}
          </ThemedText>
          <ExplainList points={D.points} />
          <Notice tone="warning" message={D.cantUndo} />
          {problem && <Notice tone="danger" message={problem} />}
        </View>
        <ConfirmationDialog
          visible={confirming}
          title={D.confirmTitle}
          message={D.confirmMessage}
          confirmLabel={D.confirmAction}
          destructive
          busy={busy}
          onConfirm={() => void run()}
          onCancel={() => setConfirming(false)}
        />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: Spacing.three,
  },
});
