import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipSelect } from '@/components/ui/chip-select';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useDbMutation } from '@/db/use-db-mutation';
import { track } from '@/lib/analytics';
import { formatDate, parseISODate } from '@/lib/calendar';
import { isoWeek } from '@/lib/dates';
import { tapFeedback } from '@/lib/haptics';
import { notifyPartner } from '@/features/notify';

import { saveAnswer, type AnswerInput } from '../api/connect-api';
import { CHECKIN_FIELDS, CHECKIN_MOODS } from '../content/checkin';
import { useAnswersOfKind, useGate, useNames, useToday } from '../hooks/use-connect';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { draftFromCheckin, encodeCheckin, mondayOfIsoWeek, parseCheckin, validateCheckin, type CheckinDraft, type CheckinErrors, type CheckinValue } from '../lib/checkin';
import { checkinGate, gateSubject } from '../lib/gates';
import { revealViews } from '../lib/reveal';
import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';
import { WaitingPanel } from './answer-text';
import { RevealPair } from './reveal-pair';

function weekLabel(week: string | null): string {
  const monday = week ? mondayOfIsoWeek(week) : null;
  return monday ? CONNECT_STRINGS.checkin.week(formatDate(monday)) : (week ?? '');
}

/** The weekly check-in: mood and three lines, kept apart until both checked in, then side by side. */
export function CheckinScreen() {
  const router = useRouter();
  const today = useToday();
  const week = isoWeek(parseISODate(today));
  const gate = checkinGate(week);
  const { view, me, isPending, error, refetch } = useGate(gate);
  const names = useNames();
  const strings = CONNECT_STRINGS.checkin;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CheckinDraft>(() => draftFromCheckin(null));
  const [showErrors, setShowErrors] = useState(false);
  const save = useDbMutation(async (input: AnswerInput, db) => {
    await saveAnswer(input, { db });
    track('answer_saved', { kind: input.kind });
  });

  const composing = view.state === 'unanswered' || (editing && view.state === 'waiting');
  const original = editing ? draftFromCheckin(parseCheckin(view.mine?.value)) : draftFromCheckin(null);
  useDiscardGuard(composing && JSON.stringify(draft) !== JSON.stringify(original));
  const errors = validateCheckin(draft);

  if (isPending) return <LoadingState />;
  if (error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={() => refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const submit = () => {
    if (Object.keys(errors).length > 0) {
      setShowErrors(true);
      return;
    }
    tapFeedback();
    save.mutate(
      { gate, kind: 'checkin', promptId: 'weekly', value: encodeCheckin(draft) },
      {
        onSuccess: () => {
          void notifyPartner('connect', { url: '/connect/checkin' });
          setEditing(false);
          setShowErrors(false);
          setDraft(draftFromCheckin(null));
        },
      },
    );
  };

  const mine = parseCheckin(view.mine?.value);
  const partner = parseCheckin(view.partner?.value);

  return (
    <>
      <Stack.Screen options={{ title: strings.title }} />
      <Screen footer={composing ? <Button title={strings.save} loading={save.isPending} disabled={save.isPending} onPress={submit} /> : undefined}>
        <View style={styles.header}>
          <ThemedText type="date" themeColor="textSecondary">
            {weekLabel(week)}
          </ThemedText>
          {composing && (
            <ThemedText type="body" themeColor="textSecondary">
              {strings.intro}
            </ThemedText>
          )}
        </View>

        {composing ? (
          <CheckinForm draft={draft} onChange={setDraft} errors={showErrors ? errors : {}} />
        ) : view.state === 'waiting' && mine ? (
          <View style={styles.block}>
            <Card style={styles.block}>
              <CheckinBody value={mine} />
              <Button
                title={strings.edit}
                variant="ghost"
                size="small"
                icon="pencil"
                style={styles.start}
                onPress={() => {
                  setDraft(draftFromCheckin(mine));
                  setEditing(true);
                }}
              />
            </Card>
            {names.linked ? (
              <WaitingPanel title={strings.waiting(names.partner)} body={strings.waitingBody(names.partner)} />
            ) : (
              <>
                <WaitingPanel title={CONNECT_STRINGS.question.savedSolo} body={strings.soloBody} />
                <Button title={CONNECT_STRINGS.question.connect} variant="secondary" icon="qr-code" onPress={() => router.push(CONNECT_ROUTES.link)} />
              </>
            )}
          </View>
        ) : mine && partner ? (
          <Section title={strings.together}>
            <RevealPair gate={gate} celebrate myLabel={CONNECT_STRINGS.you} partnerLabel={names.partnerTitle} mine={<CheckinBody value={mine} />} partner={<CheckinBody value={partner} />} />
          </Section>
        ) : null}
        {save.error && <Notice tone="danger" message={strings.saveFailed} />}

        <PastWeeks me={me} current={gate} partnerTitle={names.partnerTitle} />
      </Screen>
    </>
  );
}

type CheckinFormProps = { draft: CheckinDraft; onChange: (draft: CheckinDraft) => void; errors: CheckinErrors };

function CheckinForm({ draft, onChange, errors }: CheckinFormProps) {
  const strings = CONNECT_STRINGS.checkin;
  const lineError = (key: keyof CheckinErrors) => (errors[key] === 'tooLong' ? strings.tooLong : errors[key] === 'required' ? strings.lineRequired : null);
  return (
    <View style={styles.block}>
      <View style={styles.mood}>
        <ChipSelect
          label={strings.mood}
          wrap
          options={CHECKIN_MOODS.map((mood) => ({ value: String(mood.value), label: mood.label, leading: <ThemedText type="secondary">{mood.emoji}</ThemedText> }))}
          value={draft.mood ? String(draft.mood) : ''}
          onChange={(value) => onChange({ ...draft, mood: Number(value) })}
        />
        {errors.mood && (
          <ThemedText type="caption" themeColor="danger">
            {strings.moodRequired}
          </ThemedText>
        )}
      </View>
      {CHECKIN_FIELDS.map((field) => (
        <TextField
          key={field.key}
          label={field.label}
          placeholder={field.placeholder}
          value={draft[field.key]}
          onChangeText={(text) => onChange({ ...draft, [field.key]: text })}
          multiline
          error={lineError(field.key)}
        />
      ))}
    </View>
  );
}

function CheckinBody({ value }: { value: CheckinValue }) {
  const mood = CHECKIN_MOODS.find((item) => item.value === value.mood);
  return (
    <View style={styles.body}>
      {mood && <ThemedText type="bodySemiBold">{`${mood.emoji} ${mood.label}`}</ThemedText>}
      {CHECKIN_FIELDS.map((field) =>
        value[field.key] ? (
          <View key={field.key} style={styles.line}>
            <ThemedText type="caption" themeColor="textSecondary">
              {field.label}
            </ThemedText>
            <ThemedText type="body" selectable>
              {value[field.key]}
            </ThemedText>
          </View>
        ) : null,
      )}
    </View>
  );
}

function PastWeeks({ me, current, partnerTitle }: { me: string; current: string; partnerTitle: string }) {
  const answers = useAnswersOfKind('checkin');
  const strings = CONNECT_STRINGS.checkin;
  if (answers.isPending || answers.error) return null;
  const weeks = [...revealViews(answers.data ?? [], me).entries()].filter(([gate, view]) => gate !== current && view.mine).sort(([a], [b]) => b.localeCompare(a));
  return (
    <Section title={strings.past}>
      {weeks.length === 0 ? (
        <ThemedText type="secondary" themeColor="textSecondary">
          {strings.pastEmpty}
        </ThemedText>
      ) : (
        <View style={styles.block}>
          {weeks.map(([gate, view]) => {
            const mine = parseCheckin(view.mine?.value);
            const partner = parseCheckin(view.partner?.value);
            return (
              <View key={gate} style={styles.past}>
                <ThemedText type="date" themeColor="textSecondary">
                  {weekLabel(gateSubject(gate, 'checkin'))}
                </ThemedText>
                {mine && partner ? (
                  <RevealPair gate={gate} myLabel={CONNECT_STRINGS.you} partnerLabel={partnerTitle} mine={<CheckinBody value={mine} />} partner={<CheckinBody value={partner} />} />
                ) : mine ? (
                  <Card>
                    <CheckinBody value={mine} />
                  </Card>
                ) : null}
              </View>
            );
          })}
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
  start: {
    alignSelf: 'flex-start',
  },
  mood: {
    gap: Spacing.one,
  },
  body: {
    gap: Spacing.two,
  },
  line: {
    gap: Spacing.half,
  },
  past: {
    gap: Spacing.two,
  },
});
