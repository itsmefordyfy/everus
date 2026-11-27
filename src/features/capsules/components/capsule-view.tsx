import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { FormActions } from '@/components/ui/form-actions';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { Radius, Spacing } from '@/constants/theme';
import type { CapsuleItemRow } from '@/db/schema';
import { MediaImage } from '@/features/couple';
import { NOTE_ROUTES, letterDateTime, longDate, nameOf, useNow, usePartner } from '@/features/notes';
import { noteMilestone } from '@/features/review';
import { useRequirePlus } from '@/features/subscription';

import { markOpened, removeCapsule, removeFromCapsule } from '../api/capsules';
import { useCapsule } from '../hooks/use-capsules';
import { capsuleLock, contributions, countdown, msUntilUnlock, openId } from '../lib/capsule-state';
import { CAPSULE_STRINGS } from '../strings';
import { CapsuleItemView } from './capsule-item-view';
import { CountdownCard } from './countdown-card';
import { OpeningCeremony } from './opening-ceremony';

export type CapsuleViewProps = { id: string };

const S = CAPSULE_STRINGS.capsules;

/**
 * One time capsule. Locked: the countdown, how much each of us sealed in (the partner's only as a count, since their
 * items don't reach this phone until it opens), my own items, Add. On the day: the opening ceremony. Opened: everything
 * inside as keepsakes, with who it's from.
 */
export function CapsuleView({ id }: CapsuleViewProps) {
  const gate = useRequirePlus();
  const partner = usePartner();
  const now = useNow(30_000);
  const query = useCapsule(id);
  const [itemToRemove, setItemToRemove] = useState<CapsuleItemRow | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const options = <Stack.Screen options={{ title: S.title }} />;

  if (query.isPending) {
    return (
      <>
        {options}
        <LoadingState />
      </>
    );
  }
  if (query.error) {
    return (
      <>
        {options}
        <ErrorState message={CAPSULE_STRINGS.loadError} onRetry={() => void query.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  }
  const capsule = query.data?.capsule;
  if (!capsule || capsule.kind !== 'capsule') {
    return (
      <>
        {options}
        <NotFoundState icon="hourglass" title={S.notFound.title} message={S.notFound.message} />
      </>
    );
  }

  const items = query.data?.items ?? [];
  const opens = query.data?.opens ?? [];
  const me = partner.me;
  const lock = capsuleLock(capsule, opens, me, now);
  const counts = contributions(capsule, items, me);
  const mine = items.filter((item) => (item.updated_by ?? me) === me);
  const opensOn = capsule.unlock_at ? longDate(capsule.unlock_at) : '';
  const myOpen = opens.find((open) => open.id === openId(capsule.id, me));

  const removeItem = async () => {
    if (!itemToRemove) return;
    setBusy(true);
    try {
      await removeFromCapsule(capsule, itemToRemove, me);
      setItemToRemove(null);
    } catch {
      setProblem(S.removeFailed);
      setItemToRemove(null);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await removeCapsule(capsule, items);
      setConfirmRemove(false);
      if (router.canGoBack()) router.back();
    } catch {
      setBusy(false);
      setConfirmRemove(false);
      setProblem(S.removeFailed);
    }
  };

  const hero = capsule.cover ? (
    <View style={styles.cover}>
      <MediaImage table="capsules" column="cover" rowId={capsule.id} stored={capsule.cover} style={StyleSheet.absoluteFill} />
    </View>
  ) : null;

  const heading = (
    <View style={styles.heading}>
      <ThemedText type="largeTitle" accessibilityRole="header">
        {capsule.title}
      </ThemedText>
      {opensOn ? (
        <ThemedText type="date" themeColor="textSecondary">
          {lock === 'locked' ? S.opensOn(opensOn) : myOpen ? S.openedOn(longDate(myOpen.opened_at)) : opensOn}
        </ThemedText>
      ) : null}
    </View>
  );

  const keepsakes = (
    <Section title={S.keepsakes}>
      <View style={styles.list}>
        {items.map((item) => (
          <CapsuleItemView key={item.id} item={item} byline={S.from(nameOf(partner, item.updated_by ?? me))} />
        ))}
        {counts.partnerPending > 0 && <Notice tone="info" message={S.partnerArriving(partner.name, counts.partnerPending)} />}
      </View>
    </Section>
  );

  return (
    <>
      {options}
      <Screen>
        {hero}
        {heading}

        {lock === 'locked' && (
          <>
            <CountdownCard countdown={countdown(msUntilUnlock(capsule, now))} opensOn={capsule.unlock_at ? letterDateTime(capsule.unlock_at, now) : ''} />
            <View style={styles.counts}>
              <ThemedText type="secondary">{S.youAdded(counts.mine)}</ThemedText>
              <ThemedText type="secondary" themeColor="textSecondary">
                {S.partnerAdded(partner.name, counts.partner)}
              </ThemedText>
            </View>
            {mine.length > 0 && (
              <Section title={S.yourItems}>
                <View style={styles.list}>
                  {mine.map((item) => (
                    <CapsuleItemView key={item.id} item={item} onRemove={() => setItemToRemove(item)} />
                  ))}
                </View>
              </Section>
            )}
            <Button title={S.add} icon="plus" variant="secondary" locked={gate.locked('capsules')} onPress={() => gate.requirePlus('capsules', () => router.push(NOTE_ROUTES.capsuleAdd(capsule.id)))} />
            <Notice tone="info">
              <ThemedText type="secondarySemiBold">{S.whoSees.title}</ThemedText>
              <ThemedText type="secondary">{S.whoSees.body(partner.name)}</ThemedText>
            </Notice>
          </>
        )}

        {lock !== 'locked' && (
          <OpeningCeremony
            condition={capsule.title}
            overline={S.itsTime}
            caption={S.readyMessage(capsule.title)}
            opened={lock === 'opened'}
            openLabel={S.open}
            failedText={S.openFailed}
            onOpen={async () => {
              await markOpened(capsule.id, me);
              noteMilestone('capsule_opened', capsule.id);
              return true;
            }}>
            {keepsakes}
          </OpeningCeremony>
        )}

        {problem && <Notice tone="danger" message={problem} />}
        <FormActions>
          <Button title={S.remove} variant="danger" icon="trash-2" onPress={() => setConfirmRemove(true)} />
        </FormActions>
      </Screen>
      <ConfirmationDialog
        visible={itemToRemove !== null}
        title={S.removeItemTitle}
        confirmLabel={S.removeItem}
        destructive
        busy={busy}
        onConfirm={() => void removeItem()}
        onCancel={() => setItemToRemove(null)}
      />
      <ConfirmationDialog
        visible={confirmRemove}
        title={S.removeTitle}
        message={S.removeMessage(partner.name)}
        confirmLabel={S.remove}
        destructive
        busy={busy}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmRemove(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  cover: {
    aspectRatio: 4 / 3,
    borderRadius: Radius.hero,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  heading: {
    gap: Spacing.one,
  },
  counts: {
    gap: Spacing.one,
    alignItems: 'center',
  },
  list: {
    gap: Spacing.three,
  },
});
