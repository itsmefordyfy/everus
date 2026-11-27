import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { IconTile } from '@/components/ui/icon-tile';
import { ListRow } from '@/components/ui/list-row';
import { Notice, type NoticeTone } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { SettingsGroup } from '@/components/ui/settings-group';
import { Toggle } from '@/components/ui/toggle';
import { Spacing } from '@/constants/theme';
import { ProNote, useRequirePlus } from '@/features/subscription';
import { formatDate } from '@/lib/calendar';
import { localDay } from '@/lib/dates';
import { successFeedback } from '@/lib/haptics';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { cloudBackupChanged, cloudBackupPrivateChanged, selectCloudBackup, selectCloudBackupPrivate } from '@/store/settings-slice';

import { BackupFlowError, exportBackup, pickBackupFile, restoreBackup } from '../api/backup-file';
import { useCloudBackup, type CloudProblem } from '../hooks/use-cloud-backup';
import { countBackupRows, isBackupError, type BackupFile } from '../lib/backup';
import { US_STRINGS } from '../strings';

const B = US_STRINGS.backup;

type Message = { tone: NoticeTone; text: string };

function problemText(error: unknown): string {
  if (isBackupError(error)) return error.problem === 'newer' ? B.newer : error.problem === 'broken' ? B.broken : B.notBackup;
  if (error instanceof BackupFlowError) return error.reason === 'other_couple' ? B.otherCouple : B.sharingUnavailable;
  return B.failed;
}

const dayOf = (iso: string) => (Number.isFinite(Date.parse(iso)) ? formatDate(localDay(new Date(iso)), { month: 'long' }) : '—');

function cloudProblemText(problem: CloudProblem): string {
  if (problem === 'not_backup') return B.notBackup;
  if (problem === 'newer') return B.newer;
  if (problem === 'broken') return B.broken;
  if (problem === 'other_couple') return B.otherCouple;
  return B.cloudProblems[problem];
}

/**
 * Backup and export. Automatic backup to iCloud, free for everyone (iPhone; Android has no cloud provider yet and says
 * so), with Back up now and Restore from iCloud (which only adds what this phone lacks). Below it, the backup FILE: one
 * `.everus` file with every table and the photos (large videos and voice notes left out, and said so), shared through
 * the system sheet, and restored from such a file. The file is part of EverUs Plus (owner's call, 2026-11-23): Free sees
 * it with the Plus pill and the paywall on tap; nothing is ever deleted by the lock.
 */
export function BackupScreen() {
  const dispatch = useAppDispatch();
  const cloudOn = useAppSelector(selectCloudBackup);
  const includePrivate = useAppSelector(selectCloudBackupPrivate);
  const cloud = useCloudBackup();
  const { requirePlus, locked } = useRequirePlus();
  const fileLocked = locked('backup');
  const [busy, setBusy] = useState<'export' | 'pick' | 'restore' | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);

  const runExport = async () => {
    setBusy('export');
    setMessage(null);
    try {
      const result = await exportBackup(B.exportTitle);
      const text = result.skippedMedia > 0 ? `${B.exported(result.rows)} ${B.skippedMedia(result.skippedMedia)}` : B.exported(result.rows);
      setMessage({ tone: 'success', text });
    } catch (error) {
      setMessage({ tone: 'danger', text: problemText(error) });
    } finally {
      setBusy(null);
    }
  };

  const runCloudNow = async () => {
    setMessage(null);
    if (await cloud.backUpNow()) {
      successFeedback();
      setMessage({ tone: 'success', text: B.cloudBackedUp });
    }
  };

  const runCloudRestore = async () => {
    const added = await cloud.confirmRestore();
    if (added === null) return;
    if (added > 0) successFeedback();
    setMessage({ tone: 'success', text: B.restored(added) });
  };

  const runPick = async () => {
    setBusy('pick');
    setMessage(null);
    try {
      const backup = await pickBackupFile();
      if (backup) setPending(backup);
    } catch (error) {
      setMessage({ tone: 'danger', text: problemText(error) });
    } finally {
      setBusy(null);
    }
  };

  const runRestore = async () => {
    if (!pending) return;
    setBusy('restore');
    try {
      const { added } = await restoreBackup(pending);
      setPending(null);
      if (added > 0) successFeedback();
      setMessage({ tone: 'success', text: B.restored(added) });
    } catch (error) {
      setPending(null);
      setMessage({ tone: 'danger', text: problemText(error) });
    } finally {
      setBusy(null);
    }
  };

  const pendingDate = pending?.createdAt ? dayOf(pending.createdAt) : '—';
  const cloudReady = cloud.status === 'available';
  const cloudBusy = cloud.step !== 'idle';
  const lastBase = cloud.saved.lastSuccessAt ? B.cloudLast(dayOf(cloud.saved.lastSuccessAt), cloud.saved.rows ?? 0) : B.cloudNever;
  const lastLine = cloud.saved.mediaPending > 0 ? `${lastBase} · ${B.cloudMediaPending(cloud.saved.mediaPending)}` : lastBase;
  const shownProblem = cloud.problem ?? (cloud.saved.lastError && cloud.saved.lastError !== 'queued' ? cloud.saved.lastError : null);

  return (
    <>
      <Stack.Screen options={{ title: B.title }} />
      <Screen>
        <View style={styles.page}>
          {message && <Notice tone={message.tone} message={message.text} accessibilityLiveRegion="polite" />}

          <View style={styles.group}>
            <ThemedText type="overline" themeColor="textSecondary" accessibilityRole="header">
              {B.cloudGroup.toUpperCase()}
            </ThemedText>
            <Card style={styles.card}>
              <View style={styles.cardHead}>
                <IconTile icon="cloud" />
                <ThemedText type="section" style={styles.flex} accessibilityRole="header">
                  {B.cloudTitle}
                </ThemedText>
              </View>
              {cloud.status === 'unavailable' ? (
                <ThemedText type="body" themeColor="textSecondary">
                  {process.env.EXPO_OS === 'ios' ? B.cloudUnavailableIos : B.cloudUnavailableOther}
                </ThemedText>
              ) : (
                <>
                  <ThemedText type="body" themeColor="textSecondary">
                    {B.cloudBody}
                  </ThemedText>
                  {cloud.status === 'signed_out' && <Notice tone="info" message={B.cloudSignedOut} />}
                </>
              )}
            </Card>
            {cloud.status !== 'unavailable' && (
              <>
                <SettingsGroup footer={cloudOn ? B.cloudSwitchOn : B.cloudSwitchOff}>
                  <ListRow
                    icon="cloud-upload"
                    title={B.cloudSwitch}
                    subtitle={cloud.status === 'checking' ? B.cloudChecking : lastLine}
                    showChevron={false}
                    trailing={<Toggle value={cloudOn} onValueChange={(next) => dispatch(cloudBackupChanged(next))} accessibilityLabel={B.cloudSwitch} />}
                  />
                </SettingsGroup>
                <SettingsGroup footer={includePrivate ? B.cloudPrivateOn : B.cloudPrivateOff}>
                  <ListRow
                    icon="lock"
                    title={B.cloudPrivate}
                    showChevron={false}
                    trailing={<Toggle value={includePrivate} onValueChange={(next) => dispatch(cloudBackupPrivateChanged(next))} accessibilityLabel={B.cloudPrivate} />}
                  />
                </SettingsGroup>
                {(cloud.problem || cloud.saved.lastError) && shownProblem && <Notice tone={shownProblem === 'queued' ? 'info' : 'warning'} message={cloudProblemText(shownProblem)} accessibilityLiveRegion="polite" />}
                {cloud.saved.lastError === 'queued' && !cloud.problem && <Notice tone="info" message={B.cloudProblems.queued} />}
                <Button title={cloud.step === 'uploading' ? B.cloudNowBusy : B.cloudNow} icon="cloud-upload" loading={cloud.step === 'uploading'} disabled={!cloudReady || (cloudBusy && cloud.step !== 'uploading')} onPress={() => void runCloudNow()} />
                <Button title={cloud.step === 'looking' ? B.cloudLooking : B.cloudRestore} variant="secondary" icon="cloud-download" loading={cloud.step === 'looking'} disabled={!cloudReady || (cloudBusy && cloud.step !== 'looking')} onPress={() => void cloud.findBackup()} />
              </>
            )}
          </View>

          <View style={styles.group}>
            <ThemedText type="overline" themeColor="textSecondary" accessibilityRole="header">
              {B.fileGroup.toUpperCase()}
            </ThemedText>
            {fileLocked && <ProNote text={B.fileLocked} />}
            <Card style={styles.card}>
              <View style={styles.cardHead}>
                <IconTile icon="download" />
                <ThemedText type="section" style={styles.flex} accessibilityRole="header">
                  {B.exportTitle}
                </ThemedText>
              </View>
              <ThemedText type="body" themeColor="textSecondary">
                {B.exportBody}
              </ThemedText>
              <Button title={busy === 'export' ? B.exporting : B.exportAction} icon="share" locked={fileLocked} loading={busy === 'export'} disabled={busy !== null && busy !== 'export'} onPress={() => requirePlus('backup', () => void runExport())} />
            </Card>

            <Card style={styles.card}>
              <View style={styles.cardHead}>
                <IconTile icon="upload" />
                <ThemedText type="section" style={styles.flex} accessibilityRole="header">
                  {B.importTitle}
                </ThemedText>
              </View>
              <ThemedText type="body" themeColor="textSecondary">
                {B.importBody}
              </ThemedText>
              <Button title={B.importAction} variant="secondary" icon="folder" locked={fileLocked} loading={busy === 'pick'} disabled={busy !== null && busy !== 'pick'} onPress={() => requirePlus('backup', () => void runPick())} />
            </Card>
          </View>

          <Card tone="backgroundSecondary" style={styles.card}>
            <ThemedText type="cardTitle">{B.noteTitle}</ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary">
              {B.note}
            </ThemedText>
          </Card>
        </View>
        <ConfirmationDialog
          visible={cloud.pending !== null}
          title={B.cloudConfirmTitle}
          message={cloud.pending ? B.cloudConfirmMessage(countBackupRows(cloud.pending.backup), cloud.pending.backup.createdAt ? dayOf(cloud.pending.backup.createdAt) : dayOf(cloud.pending.entry.modified)) : undefined}
          confirmLabel={B.confirmAction}
          busy={cloud.step === 'restoring'}
          onConfirm={() => void runCloudRestore()}
          onCancel={cloud.cancelRestore}
        />
        <ConfirmationDialog
          visible={pending !== null}
          title={B.confirmTitle}
          message={pending ? B.confirmMessage(countBackupRows(pending), pendingDate) : undefined}
          confirmLabel={B.confirmAction}
          busy={busy === 'restore'}
          onConfirm={() => void runRestore()}
          onCancel={() => setPending(null)}
        />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: Spacing.four,
  },
  group: {
    gap: Spacing.three,
  },
  card: {
    gap: Spacing.three,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
});
