import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInRight, ReduceMotion } from 'react-native-reanimated';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { useDbMutation } from '@/db/use-db-mutation';
import { track } from '@/lib/analytics';
import { useMyMemberId } from '@/features/couple';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { notifyPartner } from '@/features/notify';

import { saveAnswer, type AnswerInput } from '../api/connect-api';
import { THIS_OR_THAT, type ThisOrThatPair } from '../content/this-or-that';
import { useAnswersOfKind, useNames } from '../hooks/use-connect';
import { thisOrThatGate } from '../lib/gates';
import { newSeed } from '../lib/shuffle';
import { matchSummary, roundPairs, type Choice, type ThisOrThatItem } from '../lib/this-or-that';
import { CONNECT_STRINGS } from '../strings';

const ENTER = FadeInRight.duration(260).reduceMotion(ReduceMotion.System);

/** Rounds of ten quick picks; once both have picked a pair, "You both chose…" (or each choice) shows. */
export function ThisOrThatScreen() {
  const me = useMyMemberId();
  const names = useNames();
  const answers = useAnswersOfKind('this_or_that');
  const save = useDbMutation(async (input: AnswerInput, db) => {
    await saveAnswer(input, { db });
    track('answer_saved', { kind: input.kind });
  });
  const [round, setRound] = useState<ThisOrThatPair[] | null>(null);
  const [index, setIndex] = useState(0);
  const strings = CONNECT_STRINGS.thisOrThat;

  if (answers.isPending) return <LoadingState />;
  if (answers.error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={() => answers.refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const rows = answers.data ?? [];
  const answered = new Set(rows.filter((row) => row.member_id === me).map((row) => row.prompt_id));
  const all = matchSummary(THIS_OR_THAT, rows, me);
  const left = THIS_OR_THAT.length - answered.size;

  const start = () => {
    tapFeedback();
    save.reset();
    setRound(roundPairs(THIS_OR_THAT, answered, newSeed()));
    setIndex(0);
  };

  const pick = (pairId: string, choice: Choice) => {
    tapFeedback();
    save.mutate(
      { gate: thisOrThatGate(pairId), kind: 'this_or_that', promptId: pairId, value: choice },
      {
        onSuccess: () => {
          if (round && index + 1 >= round.length) {
            successFeedback();
            void notifyPartner('connect', { url: '/connect/this-or-that' });
          }
          setIndex((current) => current + 1);
        },
      },
    );
  };

  const header = <Stack.Screen options={{ title: strings.title }} />;

  // Playing a round.
  if (round && index < round.length) {
    const pair = round[index];
    return (
      <>
        {header}
        <Screen>
          <View style={styles.progress}>
            <ThemedText type="label" themeColor="textSecondary" tabular>
              {strings.progress(index + 1, round.length)}
            </ThemedText>
            <ProgressBar fraction={index / round.length} accessibilityLabel={strings.progress(index + 1, round.length)} />
          </View>
          <Animated.View key={pair.id} entering={ENTER} style={styles.choices}>
            <OptionCard label={pair.a} disabled={save.isPending} onPress={() => pick(pair.id, 'a')} />
            <ThemedText type="date" themeColor="textSecondary" style={styles.or}>
              {strings.or}
            </ThemedText>
            <OptionCard label={pair.b} disabled={save.isPending} onPress={() => pick(pair.id, 'b')} />
          </Animated.View>
          {save.error && <Notice tone="danger" message={strings.saveFailed} />}
        </Screen>
      </>
    );
  }

  // A round just finished: its pairs, with the partner's picks where they're in.
  if (round) {
    const summary = matchSummary(THIS_OR_THAT, rows, me, round.map((pair) => pair.id));
    return (
      <>
        {header}
        <Screen footer={left > 0 ? <Button title={strings.another} icon="shuffle" onPress={start} /> : undefined}>
          <ThemedText type="title" accessibilityRole="header">
            {strings.roundDone}
          </ThemedText>
          {summary.both > 0 && (
            <ThemedText type="body" themeColor="textSecondary">
              {strings.matchCount(summary.matches, summary.both)}
            </ThemedText>
          )}
          <ResultList items={summary.items} names={names} />
        </Screen>
      </>
    );
  }

  // Between rounds.
  if (all.items.length === 0) {
    return (
      <>
        {header}
        <Screen contentStyle={styles.grow}>
          <EmptyState illustration={<Evy pose="question" size={140} />} title={strings.noneYet} message={strings.noneYetBody} action={<Button title={strings.start} onPress={start} />} />
        </Screen>
      </>
    );
  }

  return (
    <>
      {header}
      <Screen footer={left > 0 ? <Button title={strings.start} icon="shuffle" onPress={start} /> : undefined}>
        <ThemedText type="body" themeColor="textSecondary">
          {strings.intro}
        </ThemedText>
        {left === 0 && <Notice tone="success" message={`${strings.allDone}. ${strings.allDoneBody}`} />}
        <Section title={strings.results} subtitle={all.both > 0 ? strings.matchCount(all.matches, all.both) : undefined}>
          <ResultList items={all.items} names={names} />
        </Section>
      </Screen>
    </>
  );
}

function OptionCard({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Card onPress={disabled ? undefined : onPress} accessibilityLabel={CONNECT_STRINGS.thisOrThat.pick(label)} shape="hero" style={styles.option}>
      <ThemedText type="title" style={styles.center}>
        {label}
      </ThemedText>
    </Card>
  );
}

function ResultList({ items, names }: { items: ThisOrThatItem[]; names: ReturnType<typeof useNames> }) {
  const strings = CONNECT_STRINGS.thisOrThat;
  return (
    <View style={styles.list}>
      {items.map((item) => {
        const mine = item.pair[item.mine];
        const theirs = item.partner ? item.pair[item.partner] : null;
        return (
          <Card key={item.pair.id} style={styles.result}>
            <ThemedText type="secondary" themeColor="textSecondary">{`${item.pair.a} ${strings.or} ${item.pair.b}`}</ThemedText>
            {item.match ? (
              <View style={styles.line}>
                <Icon name="sparkles" size={16} color="primary" />
                <ThemedText type="bodySemiBold" themeColor="primary" style={styles.flex}>
                  {strings.bothChose(mine)}
                </ThemedText>
              </View>
            ) : (
              <>
                <ThemedText type="body">{strings.youChose(mine)}</ThemedText>
                <ThemedText type="body" themeColor="textSecondary">
                  {theirs ? strings.theyChose(names.partnerTitle, theirs) : strings.waitingFor(names.partner)}
                </ThemedText>
              </>
            )}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  progress: {
    gap: Spacing.two,
  },
  choices: {
    gap: Spacing.three,
  },
  option: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  or: {
    textAlign: 'center',
  },
  center: {
    textAlign: 'center',
  },
  grow: {
    flexGrow: 1,
  },
  list: {
    gap: Spacing.two,
  },
  result: {
    gap: Spacing.one,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
