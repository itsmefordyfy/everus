import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { SettingsGroup } from '@/components/ui/settings-group';
import { Toggle } from '@/components/ui/toggle';
import { Spacing } from '@/constants/theme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { journalLockChanged, selectJournalLock } from '@/store/settings-slice';

import { usePrivateLock } from '../hooks/private-lock';
import { authenticateOwner, useDeviceLock } from '../hooks/use-device-lock';
import { PRIVATE_STRINGS } from '../strings';

const S = PRIVATE_STRINGS.lock;

/** Us → Backup & export, owned by the Us screens. */
const BACKUP_ROUTE = '/us/backup' as Href;

/**
 * The private space's own settings: the lock (turning it on asks the phone first, so it's known to work) and where to
 * keep a copy, since nothing here is synced.
 */
export function PrivacySettings() {
  const dispatch = useAppDispatch();
  const lockOn = useAppSelector(selectJournalLock);
  const device = useDeviceLock();
  const { markUnlocked } = usePrivateLock();
  const [problem, setProblem] = useState<'unavailable' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);

  const change = async (next: boolean) => {
    setProblem(null);
    if (!next) {
      dispatch(journalLockChanged(false));
      return;
    }
    if (device.available === false) {
      setProblem('unavailable');
      return;
    }
    setBusy(true);
    const outcome = await authenticateOwner(S.confirmPrompt);
    setBusy(false);
    if (outcome === 'success') {
      // Already inside: stay open now; the lock applies from the next visit or a minute away.
      markUnlocked();
      dispatch(journalLockChanged(true));
    } else if (outcome === 'unavailable') setProblem('unavailable');
    else if (outcome === 'failed') setProblem('failed');
  };

  return (
    <View style={styles.root}>
      <SettingsGroup footer={S.footer}>
        <ListRow
          icon={device.method === 'faceId' ? 'scan-face' : 'lock'}
          title={S.rowTitle(device.methodLabel)}
          subtitle={S.rowSubtitle}
          trailing={<Toggle value={lockOn} disabled={busy} onValueChange={(value) => void change(value)} accessibilityLabel={S.rowTitle(device.methodLabel)} />}
        />
        <ListRow icon="archive" title={PRIVATE_STRINGS.backup.action} subtitle={PRIVATE_STRINGS.backup.short} onPress={() => router.push(BACKUP_ROUTE)} />
      </SettingsGroup>
      {problem === 'unavailable' && (
        <Notice tone="warning">
          <ThemedText type="secondary">{S.cannotTurnOn}</ThemedText>
          <Button title={S.openSettings} variant="secondary" size="small" onPress={() => void Linking.openSettings().catch(() => {})} />
        </Notice>
      )}
      {problem === 'failed' && <Notice tone="danger" message={S.failed} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.two,
  },
});
