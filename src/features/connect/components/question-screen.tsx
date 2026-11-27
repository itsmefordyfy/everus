import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useDbMutation } from '@/db/use-db-mutation';
import { track } from '@/lib/analytics';
import { formatDate } from '@/lib/calendar';
import { addDays } from '@/lib/dates';
import { tapFeedback } from '@/lib/haptics';

import { refreshAnsweredGates } from '@/features/couple';
import { notifyPartner } from '@/features/notify';
import { noteMilestone } from '@/features/review';

import { saveAnswer, type AnswerInput } from '../api/connect-api';
import { dailyQuestionById } from '../content/daily-questions';
import { useAnswersOfKind, useGate, useNames, useToday } from '../hooks/use-connect';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { dailyGate, dayOfDailyGate } from '../lib/gates';
import { promptForGate, revealViews } from '../lib/reveal';
import { noteStreakWeek } from '../lib/streak-milestone';
import { canAnswerDay, questionFor } from '../lib/rotation';
import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';
import { LabelledAnswer, WaitingPanel } from './answer-text';
import { ReactionBar } from './reaction-bar';
import { RevealPair } from './reveal-pair';

const MAX_ANSWER = 1000;
const HISTORY_PAGE = 20;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export type QuestionScreenProps = {
  /** `YYYY-MM-DD` from the route (`?day=`); today when missing or malformed. */
  day?: string;
};

/** Answer the day's question, wait for the partner, then see both answers side by side and react. */
export function QuestionScreen({ day: dayParam }: QuestionScreenProps) {
  const router = useRouter();
  const today = useToday();
  const day = dayParam && DAY.test(dayParam) && dayParam <= today ? dayParam : today;
  const gate = dailyGate(day);
  const { view, me, isPending, error, refetch } = useGate(gate);
  const names = useNames();
  const strings = CONNECT_STRINGS.question;
  const question = dailyQuestionById(promptForGate(view, questionFor(day).id)) ?? questionFor(day);
  const answerable = canAnswerDay(day, today);

  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const save = useDbMutation(async (input: AnswerInput, db) => {
    await saveAnswer(input, { db });
    track('answer_saved', { kind: input.kind });
  });

  const composing = answerable && (view.state === 'unanswered' || (editing && view.state === 'waiting'));
  const original = editing ? (view.mine?.value ?? '') : '';
  // A successful save clears the draft (and leaves composing), so the guard lets go by itself.
  useDiscardGuard(composing && draft.trim() !== original.trim());
  const trimmed = draft.trim();
  const validation = trimmed === '' ? strings.required : trimmed.length > MAX_ANSWER ? strings.tooLong : null;

  if (isPending) return <LoadingState />;
  if (error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={() => refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const submit = () => {
    if (validation) {
      setShowErrors(true);
      return;
    }
    tapFeedback();
    save.mutate(
      { gate, kind: 'daily', promptId: question.id, value: trimmed },
      {
        onSuccess: () => {
          // A first answer is news for the partner (a short push without the words; edits say nothing).
          if (!editing) {
            void notifyPartner('answered', { url: '/connect/question' });
            noteMilestone('question_answered', gate);
            void noteStreakWeek(me, today, names.linked);
          }
          setEditing(false);
          setDraft('');
          setShowErrors(false);
          // My answer is in: the server's "partner answered" list changes, ask it again.
          void refreshAnsweredGates();
        },
      },
    );
  };

  const label = day === today ? strings.today : day === addDays(today, -1) ? strings.yesterday : strings.onDay(formatDate(day));

  return (
    <>
      <Stack.Screen options={{ title: strings.title }} />
      <Screen
        footer={
          composing ? (
            <View style={styles.footer}>
              {editing && <Button title={strings.cancelEdit} variant="ghost" onPress={() => setEditing(false)} />}
              <Button title={editing ? strings.saveChanges : strings.save} loading={save.isPending} disabled={save.isPending} onPress={submit} style={styles.grow} />
            </View>
          ) : undefined
        }>
        <View style={styles.header}>
          <ThemedText type="overline" themeColor="textSecondary">
            {`${label} · ${CONNECT_STRINGS.category[question.category]}`.toUpperCase()}
          </ThemedText>
          <ThemedText type="title" accessibilityRole="header">
            {question.text}
          </ThemedText>
        </View>

        {composing ? (
          <View style={styles.block}>
            {view.state === 'unanswered' && (
              <ThemedText type="secondary" themeColor="textSecondary">
                {names.linked ? strings.answerToSee(names.partner) : strings.answerSolo}
              </ThemedText>
            )}
            <TextField
              label={strings.yourAnswer}
              placeholder={strings.placeholder}
              value={draft}
              onChangeText={setDraft}
              multiline
              autoFocus={editing}
              maxLength={MAX_ANSWER + 200}
              error={showErrors ? validation : null}
            />
            {save.error && <Notice tone="danger" message={strings.saveFailed} />}
          </View>
        ) : view.state === 'unanswered' ? (
          <Notice tone="info" message={strings.tooOld} />
        ) : view.state === 'waiting' && view.mine ? (
          <View style={styles.block}>
            <Card style={styles.mine}>
              <LabelledAnswer label={strings.yourAnswer} text={view.mine.value ?? ''} />
              {answerable && (
                <Button
                  title={strings.edit}
                  variant="ghost"
                  size="small"
                  icon="pencil"
                  style={styles.edit}
                  onPress={() => {
                    setDraft(view.mine?.value ?? '');
                    setEditing(true);
                  }}
                />
              )}
            </Card>
            {names.linked ? (
              <WaitingPanel title={strings.waiting(names.partner)} body={strings.waitingBody(names.partner)} />
            ) : (
              <>
                <WaitingPanel title={strings.savedSolo} body={strings.soloBody} />
                <Button title={strings.connect} variant="secondary" icon="qr-code" onPress={() => router.push(CONNECT_ROUTES.link)} />
              </>
            )}
          </View>
        ) : view.mine && view.partner ? (
          <View style={styles.block}>
            <RevealPair
              gate={gate}
              celebrate
              myLabel={CONNECT_STRINGS.you}
              partnerLabel={names.partnerTitle}
              mine={<AnswerBody text={view.mine.value} />}
              partner={<AnswerBody text={view.partner.value} />}
            />
            <ReactionBar gate={gate} me={me} partnerName={names.partner} partnerTitle={names.partnerTitle} />
          </View>
        ) : null}

        {day === today ? (
          <YesterdayLink today={today} onOpen={() => router.setParams({ day: addDays(today, -1) })} />
        ) : (
          <ListRow icon="arrow-left" title={strings.backToToday} onPress={() => router.setParams({ day: today })} />
        )}

        <History me={me} current={gate} names={names} />
      </Screen>
    </>
  );
}

function AnswerBody({ text }: { text: string | null }) {
  return (
    <ThemedText type="body" selectable>
      {text ?? ''}
    </ThemedText>
  );
}

function YesterdayLink({ today, onOpen }: { today: string; onOpen: () => void }) {
  const yesterday = useGate(dailyGate(addDays(today, -1)));
  if (yesterday.isPending || yesterday.view.state !== 'unanswered') return null;
  return <ListRow icon="history" title={CONNECT_STRINGS.question.openYesterday} onPress={onOpen} />;
}

type HistoryProps = { me: string; current: string; names: ReturnType<typeof useNames> };

/** Past questions, newest first: both answers once revealed, otherwise only mine. */
function History({ me, current, names }: HistoryProps) {
  const answers = useAnswersOfKind('daily');
  const [limit, setLimit] = useState(HISTORY_PAGE);
  const strings = CONNECT_STRINGS.question;
  const views = [...revealViews(answers.data ?? [], me).entries()]
    .filter(([gate, view]) => gate !== current && view.mine)
    .sort(([a], [b]) => b.localeCompare(a));
  if (answers.isPending || answers.error) return null;

  return (
    <Section title={strings.history}>
      {views.length === 0 ? (
        <ThemedText type="secondary" themeColor="textSecondary">
          {strings.historyEmpty}
        </ThemedText>
      ) : (
        <View style={styles.history}>
          {views.slice(0, limit).map(([gate, view]) => {
            const day = dayOfDailyGate(gate) ?? '';
            const question = view.mine ? dailyQuestionById(view.mine.prompt_id) : null;
            return (
              <Card key={gate} style={styles.historyItem}>
                <ThemedText type="date" themeColor="textSecondary">
                  {formatDate(day)}
                </ThemedText>
                {question && <ThemedText type="cardTitle">{question.text}</ThemedText>}
                <LabelledAnswer label={CONNECT_STRINGS.you} text={view.mine?.value ?? ''} />
                {view.partner ? (
                  <LabelledAnswer label={names.partnerTitle} text={view.partner.value ?? ''} />
                ) : (
                  <ThemedText type="caption" themeColor="textSecondary">
                    {names.linked ? strings.waiting(names.partner) : strings.historyHidden}
                  </ThemedText>
                )}
              </Card>
            );
          })}
          {views.length > limit && <Button title={CONNECT_STRINGS.showMore} variant="ghost" onPress={() => setLimit(limit + HISTORY_PAGE)} />}
        </View>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.two,
  },
  block: {
    gap: Spacing.three,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
  mine: {
    gap: Spacing.two,
  },
  edit: {
    alignSelf: 'flex-start',
  },
  history: {
    gap: Spacing.three - Spacing.one,
  },
  historyItem: {
    gap: Spacing.two,
  },
});
