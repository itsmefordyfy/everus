import { Stack, router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { useScreenPadding } from '@/components/ui/screen';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { NOTE_ROUTES, headerActionOptions, useNow, usePartner } from '@/features/notes';
import { useRequirePlus } from '@/features/subscription';
import { useTheme } from '@/hooks/use-theme';

import { useTimeCapsules } from '../hooks/use-capsules';
import { capsuleLock, openId } from '../lib/capsule-state';
import { CAPSULE_STRINGS } from '../strings';
import { CapsuleCard } from './capsule-card';

const S = CAPSULE_STRINGS.capsules;

/** Time capsules: ready ones first, then the locked ones by the day they open, then the opened keepsakes. */
export function CapsuleList() {
  const theme = useTheme();
  const { paddingTop, paddingBottom, paddingLeft, paddingRight } = useScreenPadding('stack');
  const partner = usePartner();
  const now = useNow();
  const query = useTimeCapsules();
  const gate = useRequirePlus();
  // Making a capsule is Plus; every capsule already sealed still opens on its day.
  const create = () => gate.requirePlus('capsules', () => router.push(NOTE_ROUTES.capsuleCompose));
  const options = <Stack.Screen options={{ title: S.title, ...headerActionOptions({ icon: 'plus', tint: 'primary', accessibilityLabel: S.create, onPress: create }) }} />;

  if (query.isPending) {
    return (
      <>
        {options}
        <LoadingState />
      </>
    );
  }
  if (query.error || !query.data) {
    return (
      <>
        {options}
        <ErrorState message={CAPSULE_STRINGS.loadError} onRetry={() => void query.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  }

  const { capsules, opens } = query.data;
  const order = { ready: 0, locked: 1, opened: 2 } as const;
  const rows = capsules
    .map((capsule) => ({ capsule, lock: capsuleLock(capsule, opens, partner.me, now), openedAt: opens.find((open) => open.id === openId(capsule.id, partner.me))?.opened_at ?? null }))
    .sort((a, b) => order[a.lock] - order[b.lock] || (a.capsule.unlock_at ?? '').localeCompare(b.capsule.unlock_at ?? '') * (a.lock === 'opened' ? -1 : 1));

  return (
    <>
      {options}
      <FlatList
        // Lazy drawing: only what's near the screen is mounted (pictures included), a batch at a time as it scrolls.
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews={process.env.EXPO_OS === 'android'}
        data={rows}
        keyExtractor={(row) => row.capsule.id}
        renderItem={({ item }) => <CapsuleCard capsule={item.capsule} lock={item.lock} openedAt={item.openedAt} onPress={() => router.push(NOTE_ROUTES.capsule(item.capsule.id))} />}
        ListHeaderComponent={!partner.linked ? <Notice tone="info" message={CAPSULE_STRINGS.solo(partner.name)} style={styles.header} /> : undefined}
        ListEmptyComponent={
          <EmptyState illustration={<Evy pose="time-capsule" size={140} />} title={S.empty.title} message={S.empty.message} action={<Button title={S.create} icon="plus" onPress={create} />} />
        }
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { paddingTop, paddingBottom, paddingLeft, paddingRight }]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    marginBottom: Spacing.three,
  },
  gap: {
    height: Spacing.three,
  },
});
