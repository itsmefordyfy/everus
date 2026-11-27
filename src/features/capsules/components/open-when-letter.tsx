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
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import type { CapsuleItemRow } from '@/db/schema';
import { LetterPaper, letterDateTime, nameOf, usePartner } from '@/features/notes';
import { noteMilestone } from '@/features/review';

import { markOpened, removeCapsule } from '../api/capsules';
import { useCapsule } from '../hooks/use-capsules';
import { openWhenState, openWhenWriter } from '../lib/capsule-state';
import { conditionText } from '../lib/display';
import { CAPSULE_STRINGS } from '../strings';
import { CapsuleItemView } from './capsule-item-view';
import { OpeningCeremony } from './opening-ceremony';

export type OpenWhenLetterProps = { id: string };

const S = CAPSULE_STRINGS.openWhen;

/** One Open-When letter. Its reader opens it with the ceremony; its writer reads it back and sees if it's been opened. */
export function OpenWhenLetter({ id }: OpenWhenLetterProps) {
  const partner = usePartner();
  const query = useCapsule(id);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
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
  const letter = query.data?.capsule;
  if (!letter || letter.kind !== 'open_when') {
    return (
      <>
        {options}
        <NotFoundState icon="mail" title={S.notFound.title} message={S.notFound.message} />
      </>
    );
  }

  const items = query.data?.items ?? [];
  const state = openWhenState(letter, query.data?.opens ?? []);
  const writer = openWhenWriter(letter, items, partner.me);
  const iAmReader = letter.for_member === partner.me;
  const condition = conditionText(letter);

  const content = <LetterContent condition={condition} items={items} signature={nameOf(partner, writer)} />;

  if (iAmReader) {
    return (
      <>
        {options}
        <Screen>
          <OpeningCeremony
            condition={condition}
            caption={S.from(nameOf(partner, writer))}
            opened={state.opened}
            openLabel={S.openNow}
            failedText={S.openFailed}
            onOpen={async () => {
              await markOpened(letter.id, partner.me);
              noteMilestone('open_when_opened', letter.id);
              return true;
            }}>
            {content}
            {state.openedAt && (
              <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
                {S.youOpened(letterDateTime(state.openedAt))}
              </ThemedText>
            )}
          </OpeningCeremony>
        </Screen>
      </>
    );
  }

  const remove = async () => {
    setRemoving(true);
    try {
      await removeCapsule(letter, items);
      setConfirmRemove(false);
      if (router.canGoBack()) router.back();
    } catch {
      setRemoving(false);
      setConfirmRemove(false);
      setProblem(S.removeFailed);
    }
  };

  return (
    <>
      {options}
      <Screen>
        <Notice tone={state.opened ? 'success' : 'info'} message={state.opened && state.openedAt ? S.openedOn(letterDateTime(state.openedAt)) : S.notOpenedYet(partner.name)} />
        {content}
        {problem && <Notice tone="danger" message={problem} />}
        <FormActions>
          <Button title={S.remove} variant="danger" icon="trash-2" onPress={() => setConfirmRemove(true)} />
        </FormActions>
      </Screen>
      <ConfirmationDialog
        visible={confirmRemove}
        title={S.removeTitle}
        message={S.removeMessage(partner.name)}
        confirmLabel={S.remove}
        destructive
        busy={removing}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmRemove(false)}
      />
    </>
  );
}

function LetterContent({ condition, items, signature }: { condition: string; items: readonly CapsuleItemRow[]; signature: string }) {
  const letters = items.filter((item) => item.kind === 'letter');
  const extras = items.filter((item) => item.kind !== 'letter');
  return (
    <View style={styles.stack}>
      <LetterPaper spacious>
        <ThemedText type="overline" themeColor="textSecondary">
          {S.openWhen.toUpperCase()}
        </ThemedText>
        <ThemedText type="title" accessibilityRole="header">
          {condition}
        </ThemedText>
        {letters.map((item) => (
          <ThemedText key={item.id} type="body" selectable>
            {item.body}
          </ThemedText>
        ))}
        <ThemedText type="special" style={styles.signature}>
          {`— ${signature}`}
        </ThemedText>
      </LetterPaper>
      {extras.map((item) => (
        <CapsuleItemView key={item.id} item={item} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: Spacing.three,
  },
  signature: {
    textAlign: 'right',
    marginTop: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});
