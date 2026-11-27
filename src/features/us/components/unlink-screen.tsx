import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useCouple } from '@/features/couple';
import { track } from '@/lib/analytics';

import { unlinkPartner } from '../api/reset-flows';
import { usePeopleView } from '../hooks/use-us';
import { inviteProblemFor } from '../lib/invite-problems';
import { US_STRINGS } from '../strings';
import { ExplainList } from './explain-list';

const U = US_STRINGS.unlink;

/**
 * Unlink, explained in full before anything happens: the shared story stays on each phone as an archive, the
 * partner's sealed capsules are gone for me, the shared copy is deleted, a subscription stays with its payer, the
 * private space is untouched, and it can't be undone. Then a destructive confirmation, then `unlink()`.
 */
export function UnlinkScreen() {
  const couple = useCouple();
  const people = usePeopleView();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const partnerName = people.partnerName ?? couple.partner?.name ?? '';

  const run = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await unlinkPartner();
      track('partner_unlinked');
      setConfirming(false);
      setDone(true);
    } catch (error) {
      setConfirming(false);
      setProblem(inviteProblemFor(error).code === 'network' ? U.failedOffline : U.failed);
    } finally {
      setBusy(false);
    }
  };

  if (done || couple.status !== 'linked') {
    return (
      <>
        <Stack.Screen options={{ title: U.title, headerBackVisible: !done, gestureEnabled: !done }} />
        <Screen contentStyle={styles.grow}>
          <EmptyState illustration={<Evy pose="sleepy" size={140} />} title={U.title} message={U.done} action={<Button title={US_STRINGS.link.done} onPress={() => router.dismissTo('/us')} />} />
        </Screen>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: U.title }} />
      <Screen footer={<Button title={U.action} variant="danger" icon="log-out" onPress={() => setConfirming(true)} />}>
        <View style={styles.page}>
          <ThemedText type="largeTitle" accessibilityRole="header">
            {U.heading}
          </ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            {U.intro(partnerName)}
          </ThemedText>
          <ExplainList points={U.points} />
          <Notice tone="warning" message={U.cantUndo} />
          {problem && <Notice tone="danger" message={problem} />}
        </View>
        <ConfirmationDialog
          visible={confirming}
          title={U.confirmTitle(partnerName)}
          message={U.confirmMessage}
          confirmLabel={U.action}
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
  grow: {
    flexGrow: 1,
  },
  page: {
    gap: Spacing.three,
  },
});
