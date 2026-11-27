import { Stack } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { ripple, showsPressed } from '@/components/ui/press';
import { ProgressBar } from '@/components/ui/progress-bar';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import { MinTouchSize, Radius, Spacing } from '@/constants/theme';
import type { ChallengeDayRow, ChallengeRunRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { track } from '@/lib/analytics';
import { useMyMemberId } from '@/features/couple';
import { noteMilestone } from '@/features/review';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';
import { successFeedback, tapFeedback } from '@/lib/haptics';

import { useRequirePlus } from '@/features/subscription';

import { markChallengeDay, startChallenge, stopChallenge, type MarkDayInput } from '../api/connect-api';
import { challengeById, CHALLENGES, type Challenge } from '../content/challenges';
import { useChallengeData, useNames, useToday } from '../hooks/use-connect';
import { activeRunFor, challengeDayId, challengeProgress, latestRunFor, runDayDate, type ChallengeProgress } from '../lib/challenge';
import { challengeRemindersOn, setChallengeRemindersOn, subscribeChallengeReminders } from '../lib/reminder-pref';
import { CONNECT_STRINGS } from '../strings';
import { ChallengeCard } from './challenge-card';

/** The three challenges, each with where the couple is in it. */
export function ChallengesScreen() {
  const { isPending, error, refetch } = useChallengeData();
  const strings = CONNECT_STRINGS.challenges;
  if (isPending) return <LoadingState />;
  if (error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={refetch} illustration={<Evy pose="sorry" size={120} />} />;
  return (
    <>
      <Stack.Screen options={{ title: strings.title }} />
      <Screen>
        <ThemedText type="body" themeColor="textSecondary">
          {strings.intro}
        </ThemedText>
        <View style={styles.list}>
          {CHALLENGES.map((challenge) => (
            <ChallengeCard key={challenge.id} challengeId={challenge.id} />
          ))}
        </View>
      </Screen>
    </>
  );
}

export type ChallengeScreenProps = { id: string };

/** One challenge: start it, mark each day done (with a note), see both partners' progress. */
export function ChallengeScreen({ id }: ChallengeScreenProps) {
  const challenge = challengeById(id);
  const me = useMyMemberId();
  const today = useToday();
  const names = useNames();
  const { runs, days, isPending, error, refetch } = useChallengeData();
  const start = useDbMutation(async (variables: { challengeId: string; today: string }, db) => {
    const runId = await startChallenge(variables.challengeId, variables.today, { db });
    track('challenge_started');
    return runId;
  });
  const strings = CONNECT_STRINGS.challenges;
  const gate = useRequirePlus();

  if (!challenge) return <NotFoundState illustration={<Evy pose="sorry" size={120} />} title={strings.notFound} />;
  if (isPending) return <LoadingState />;
  if (error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={refetch} illustration={<Evy pose="sorry" size={120} />} />;

  const active = activeRunFor(runs, challenge.id);
  const latest = latestRunFor(runs, challenge.id);
  // Free runs one challenge at a time; a second opens the paywall (the running one carries on either way).
  const activeCount = runs.filter((run) => run.status === 'active').length;
  const roomForAnother = gate.hasRoom('activeChallenges', activeCount);
  const begin = () => {
    gate.requireRoom('activeChallenges', activeCount, () => {
      tapFeedback();
      start.mutate({ challengeId: challenge.id, today });
    });
  };
  const header = <Stack.Screen options={{ title: challenge.title }} />;

  if (active) {
    return (
      <>
        {header}
        <ActiveRun challenge={challenge} run={active} days={days} me={me} today={today} names={names} />
      </>
    );
  }

  const finished = latest?.status === 'done' ? latest : null;
  return (
    <>
      {header}
      <Screen
        footer={
          <Button title={finished ? strings.startAgain : strings.start} loading={start.isPending} disabled={start.isPending} locked={!roomForAnother} onPress={begin} />
        }>
        {finished ? (
          <View style={styles.center}>
            <Evy pose="challenges" size={140} />
            <ThemedText type="title" style={styles.centerText}>
              {strings.completeTitle}
            </ThemedText>
            <ThemedText type="body" themeColor="textSecondary" style={styles.centerText}>
              {names.linked ? strings.completeBody : strings.completeSolo}
            </ThemedText>
          </View>
        ) : (
          <Card shape="hero" tone="backgroundSecondary" style={styles.block}>
            <Icon name={challenge.icon} size={28} color="primary" />
            <ThemedText type="title">{challenge.title}</ThemedText>
            <ThemedText type="body" themeColor="textSecondary">
              {challenge.blurb}
            </ThemedText>
            <ThemedText type="label" themeColor="primary" tabular>
              {strings.days(challenge.days.length)}
            </ThemedText>
          </Card>
        )}
        <Section title={strings.allDays}>
          <View style={styles.list}>
            {challenge.days.map((prompt, index) => (
              <View key={index} style={styles.previewDay}>
                <ThemedText type="caption" themeColor="textSecondary" tabular style={styles.dayNumber}>
                  {strings.dayLabel(index + 1)}
                </ThemedText>
                <ThemedText type="secondary" style={styles.flex}>
                  {prompt}
                </ThemedText>
              </View>
            ))}
          </View>
        </Section>
        {start.error && <Notice tone="danger" message={strings.saveFailed} />}
      </Screen>
    </>
  );
}

type ActiveRunProps = { challenge: Challenge; run: ChallengeRunRow; days: ChallengeDayRow[]; me: string; today: string; names: ReturnType<typeof useNames> };

function ActiveRun({ challenge, run, days, me, today, names }: ActiveRunProps) {
  const progress = challengeProgress(run, days, me, challenge.days.length, today, names.linked);
  const [selected, setSelected] = useState(progress.today);
  const [note, setNote] = useState('');
  const [confirmStop, setConfirmStop] = useState(false);
  const reminders = useSyncExternalStore(subscribeChallengeReminders, challengeRemindersOn);
  const mark = useDbMutation(async (input: MarkDayInput, db) => {
    const result = await markChallengeDay(input, { db });
    if (input.done) track('challenge_day_marked', { completed: result.completed });
    return result;
  });
  const stop = useDbMutation((runId: string, db) => stopChallenge(runId, { db }));
  const strings = CONNECT_STRINGS.challenges;

  const day = Math.min(selected, progress.today);
  const myRow = days.find((row) => row.id === challengeDayId(run.id, day, me));
  const partnerRow = days.find((row) => row.run_id === run.id && row.day === day && row.member_id !== me && row.done_at);
  const doneToday = progress.marks[day - 1]?.me ?? false;
  const percent = Math.round(progress.fraction * 100);

  const setDone = (done: boolean) => {
    tapFeedback();
    mark.mutate(
      { runId: run.id, day, done, note: done ? note : myRow?.note, today, withPartner: names.linked },
      {
        onSuccess: (result) => {
          setNote('');
          if (result.completed) {
            successFeedback();
            noteMilestone('challenge_completed', run.id);
          }
        },
      },
    );
  };

  return (
    <Screen>
      <Card shape="hero" tone="backgroundSecondary" style={styles.hero}>
        <ProgressRing fraction={progress.fraction} size={88} stroke={7} done={progress.complete} accessibilityLabel={strings.ringLabel(percent)}>
          <ThemedText type="figureSmall">{`${percent}%`}</ThemedText>
        </ProgressRing>
        <View style={styles.heroText}>
          <ThemedText type="label" themeColor="primary" tabular>
            {strings.dayOf(progress.today, progress.length)}
          </ThemedText>
          <PersonProgress label={strings.yourProgress} done={progress.mine} total={progress.length} />
          {names.linked && <PersonProgress label={strings.theirProgress(names.partnerTitle)} done={progress.partner} total={progress.length} />}
        </View>
      </Card>

      <Card style={styles.block}>
        <ThemedText type="overline" themeColor="textSecondary">
          {(day === progress.today ? `${strings.today} · ${strings.todayPrompt(day)}` : `${strings.todayPrompt(day)} · ${formatDate(runDayDate(run.started_on, day))}`).toUpperCase()}
        </ThemedText>
        <ThemedText type="special">{challenge.days[day - 1]}</ThemedText>
        {doneToday ? (
          <View style={styles.doneRow}>
            <Icon name="circle-check" size={18} color="statusOk" />
            <ThemedText type="bodySemiBold" themeColor="statusOk" style={styles.flex}>
              {strings.markedDone}
            </ThemedText>
            <Button title={strings.undo} variant="ghost" size="small" onPress={() => setDone(false)} disabled={mark.isPending} />
          </View>
        ) : (
          <>
            <TextField label={strings.note} placeholder={strings.notePlaceholder} value={note} onChangeText={setNote} multiline maxLength={500} />
            <Button title={strings.markDone} icon="check" loading={mark.isPending} disabled={mark.isPending} onPress={() => setDone(true)} />
          </>
        )}
        {myRow?.note && doneToday && (
          <ThemedText type="secondary" themeColor="textSecondary" selectable>
            {`${CONNECT_STRINGS.you}: ${myRow.note}`}
          </ThemedText>
        )}
        {partnerRow && (
          <ThemedText type="secondary" themeColor="textSecondary" selectable>
            {partnerRow.note ? `${names.partnerTitle}: ${partnerRow.note}` : `${names.partnerTitle} · ${strings.markedDone}`}
          </ThemedText>
        )}
        {mark.error && <Notice tone="danger" message={strings.saveFailed} />}
      </Card>

      <Section title={strings.allDays}>
        <DayGrid progress={progress} selected={day} onSelect={setSelected} linked={names.linked} />
      </Section>

      <Card padded={false}>
        <ListRow
          icon="bell"
          title={strings.reminder}
          subtitle={strings.reminderHint}
          showChevron={false}
          trailing={<Toggle value={reminders} onValueChange={setChallengeRemindersOn} accessibilityLabel={strings.reminder} />}
        />
      </Card>

      <Button title={strings.stop} variant="ghost" onPress={() => setConfirmStop(true)} />
      <ConfirmationDialog
        visible={confirmStop}
        title={strings.stopTitle}
        message={strings.stopMessage}
        confirmLabel={strings.stopConfirm}
        destructive
        busy={stop.isPending}
        onCancel={() => setConfirmStop(false)}
        onConfirm={() => stop.mutate(run.id, { onSettled: () => setConfirmStop(false) })}
      />
    </Screen>
  );
}

function PersonProgress({ label, done, total }: { label: string; done: number; total: number }) {
  const text = CONNECT_STRINGS.challenges.progressLabel(label, done, total);
  return (
    <View style={styles.person}>
      <View style={styles.personLine}>
        <ThemedText type="secondarySemiBold" numberOfLines={1} style={styles.flex}>
          {label}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" tabular>{`${done}/${total}`}</ThemedText>
      </View>
      <ProgressBar fraction={total ? done / total : 0} done={done === total} accessibilityLabel={text} />
    </View>
  );
}

type DayGridProps = { progress: ChallengeProgress; selected: number; onSelect: (day: number) => void; linked: boolean };

/** Every day as a small tile: its number, a dot for each partner who marked it; days to come are dimmed. */
function DayGrid({ progress, selected, onSelect, linked }: DayGridProps) {
  const theme = useTheme();
  const strings = CONNECT_STRINGS.challenges;
  return (
    <View style={styles.grid}>
      {progress.marks.map((mark, index) => {
        const day = index + 1;
        const future = day > progress.today;
        const isSelected = day === selected;
        const complete = mark.me && (!linked || mark.partner);
        const label = [strings.dayLabel(day), future ? strings.upcoming : null, mark.me ? `${CONNECT_STRINGS.you} ✓` : null, linked && mark.partner ? strings.markedDone : null].filter(Boolean).join(', ');
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: isSelected, disabled: future }}
            disabled={future}
            onPress={() => onSelect(day)}
            android_ripple={ripple(theme.ripple)}
            style={({ pressed }) => [
              styles.dayTile,
              { backgroundColor: complete ? theme.primarySoft : theme.backgroundElement, borderColor: isSelected ? theme.primary : theme.border, opacity: future ? 0.45 : 1 },
              showsPressed(pressed) && styles.pressed,
            ]}>
            <ThemedText type="caption" tabular themeColor={complete ? 'primary' : 'text'}>
              {day}
            </ThemedText>
            <View style={styles.dots}>
              <View style={[styles.dot, { backgroundColor: mark.me ? theme.primary : theme.border }]} />
              {linked && <View style={[styles.dot, { backgroundColor: mark.partner ? theme.dustyPink : theme.border }]} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const DAY_TILE = MinTouchSize + Spacing.one;

const styles = StyleSheet.create({
  list: {
    gap: Spacing.three - Spacing.one,
  },
  block: {
    gap: Spacing.three - Spacing.one,
  },
  center: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  centerText: {
    textAlign: 'center',
  },
  previewDay: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  dayNumber: {
    width: 48,
    paddingTop: Spacing.half,
  },
  flex: {
    flex: 1,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  heroText: {
    flex: 1,
    gap: Spacing.two,
  },
  person: {
    gap: Spacing.one,
  },
  personLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  dayTile: {
    width: DAY_TILE,
    height: DAY_TILE + Spacing.two,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pressed: {
    opacity: 0.7,
  },
});
