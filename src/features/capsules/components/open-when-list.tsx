import { Stack, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { NOTE_ROUTES, headerActionOptions, letterDate, nameOf, usePartner } from '@/features/notes';
import { useRequirePlus } from '@/features/subscription';

import { useOpenWhenLetters } from '../hooks/use-capsules';
import { openWhenState, openWhenWriter } from '../lib/capsule-state';
import { conditionText } from '../lib/display';
import { CAPSULE_STRINGS } from '../strings';
import { Envelope } from './envelope';

const S = CAPSULE_STRINGS.openWhen;

/** Open-When letters: the sealed envelopes written for me, and the ones I wrote (with whether they've been opened). */
export function OpenWhenList() {
  const partner = usePartner();
  const query = useOpenWhenLetters();
  const gate = useRequirePlus();
  const locked = gate.locked('open_when');
  // Writing is Plus; every letter already written stays readable and openable by both.
  const write = () => gate.requirePlus('open_when', () => router.push(NOTE_ROUTES.openWhenCompose));
  const options = <Stack.Screen options={{ title: S.title, ...headerActionOptions({ icon: 'plus', tint: 'primary', accessibilityLabel: S.write, onPress: write }) }} />;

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

  const { capsules, items, opens } = query.data;
  const forYou = capsules.filter((letter) => letter.for_member === partner.me);
  const fromYou = capsules.filter((letter) => letter.for_member !== partner.me);
  const itemsOf = (id: string) => items.filter((item) => item.capsule_id === id);

  if (capsules.length === 0) {
    return (
      <>
        {options}
        <Screen contentStyle={styles.grow}>
          {!partner.linked && <Notice tone="info" message={CAPSULE_STRINGS.solo(partner.name)} />}
          <EmptyState illustration={<Evy pose="love-notes" size={140} />} title={S.empty.title} message={S.empty.message} action={<Button title={S.write} icon="plus" onPress={write} />} />
        </Screen>
      </>
    );
  }

  return (
    <>
      {options}
      <Screen>
        {!partner.linked && <Notice tone="info" message={CAPSULE_STRINGS.solo(partner.name)} />}
        <Section title={S.forYou}>
          {forYou.length === 0 ? (
            <ThemedText type="secondary" themeColor="textSecondary">
              {S.emptyForYou(partner.name)}
            </ThemedText>
          ) : (
            <View style={styles.list}>
              {forYou.map((letter) => {
                const state = openWhenState(letter, opens);
                const writer = nameOf(partner, openWhenWriter(letter, itemsOf(letter.id), partner.me));
                const caption = state.opened && state.openedAt ? S.youOpened(letterDate(state.openedAt)) : S.from(writer);
                return (
                  <Envelope
                    key={letter.id}
                    condition={conditionText(letter)}
                    caption={caption}
                    sealed={!state.opened}
                    accessibilityLabel={`${S.phrase(conditionText(letter))}. ${caption}`}
                    onPress={() => router.push(NOTE_ROUTES.openWhenLetter(letter.id))}
                  />
                );
              })}
            </View>
          )}
        </Section>
        {fromYou.length > 0 && (
          <Section title={S.fromYou}>
            <View style={styles.list}>
              {fromYou.map((letter) => {
                const state = openWhenState(letter, opens);
                const caption = state.opened && state.openedAt ? S.openedOn(letterDate(state.openedAt)) : S.notOpenedYet(partner.name);
                return (
                  <Envelope
                    key={letter.id}
                    condition={conditionText(letter)}
                    caption={caption}
                    sealed={!state.opened}
                    accessibilityLabel={`${S.phrase(conditionText(letter))}. ${caption}`}
                    onPress={() => router.push(NOTE_ROUTES.openWhenLetter(letter.id))}
                  />
                );
              })}
            </View>
          </Section>
        )}
        <Button title={S.write} icon="plus" variant="secondary" locked={locked} onPress={write} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  grow: {
    flexGrow: 1,
  },
  list: {
    gap: Spacing.three,
  },
});
