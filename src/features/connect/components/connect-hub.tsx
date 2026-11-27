import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SplitColumns } from '@/components/split-columns';
import { Section } from '@/components/ui/section';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing, WideContentMaxWidth } from '@/constants/theme';
import { useMyMemberId } from '@/features/couple';
import { useTwoUp } from '@/hooks/use-two-up';
import { useViewportSettling } from '@/hooks/use-viewport-settling';
import { parseISODate } from '@/lib/calendar';
import { addDays, isoWeek } from '@/lib/dates';

import { CHALLENGES } from '../content/challenges';
import { useAnswersOfKind, useGate, useNames, useToday } from '../hooks/use-connect';
import { useRequirePlus } from '@/features/subscription';

import { checkinGate, dailyGate } from '../lib/gates';
import { CONNECT_ROUTES } from '../lib/routes';
import { dailyStreak } from '../lib/streak';
import { CONNECT_STRINGS } from '../strings';
import { ActivityGrid, ActivityTile } from './activity-tile';
import { ChallengeCard } from './challenge-card';
import { DailyQuestionCard } from './daily-question-card';
import { LettersCard } from './letters-card';
import { LampCard } from '@/features/lamp';

/** The Connect tab: today's question first, then ways to play, grow and write to each other. */
export function ConnectHub() {
  const router = useRouter();
  const gate = useRequirePlus();
  const me = useMyMemberId();
  const today = useToday();
  const names = useNames();
  const daily = useAnswersOfKind('daily');
  const yesterday = useGate(dailyGate(addDays(today, -1)));
  const week = useGate(checkinGate(isoWeek(parseISODate(today))));
  const strings = CONNECT_STRINGS.hub;
  // An iPad or the open iPhone Duo: today and the games on the left, challenges and letters on the right.
  const twoUp = useTwoUp();
  const settling = useViewportSettling();

  if (settling) return <LoadingState />;
  if (daily.error) return <ErrorState message={CONNECT_STRINGS.errors.load} onRetry={() => daily.refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const streak = daily.data ? dailyStreak(daily.data, me, today, names.linked) : 0;
  const checkinStatus = week.view.state === 'revealed' ? strings.checkinRevealed : week.view.state === 'waiting' ? strings.checkinDone : strings.checkinOpen;

  const leftColumn = (
    <>
      <View style={styles.today}>
        <DailyQuestionCard />
        {streak > 0 && (
          <View style={styles.streak} accessible accessibilityLabel={`${strings.streakDays(streak)}, ${names.linked ? strings.streakTogether : strings.streakAlone}`}>
            <Icon name="flame" size={16} color="primary" />
            <ThemedText type="secondarySemiBold" tabular>
              {strings.streakDays(streak)}
            </ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary">
              {names.linked ? strings.streakTogether : strings.streakAlone}
            </ThemedText>
          </View>
        )}
        {!yesterday.isPending && yesterday.view.state === 'unanswered' && (
          <ListRow icon="history" title={strings.yesterdayOpen} onPress={() => router.push(CONNECT_ROUTES.question(addDays(today, -1)))} />
        )}
      </View>

      <LettersCard />

      <LampCard onPress={() => router.push('/lamp')} />

      <Section title={strings.play} subtitle={strings.playSubtitle}>
        <ActivityGrid>
          {[
            <ActivityTile key="tot" icon="shuffle" title={strings.thisOrThat} blurb={strings.thisOrThatBlurb} onPress={() => router.push(CONNECT_ROUTES.thisOrThat)} />,
            <ActivityTile key="quiz" icon="circle-help" title={strings.quizzes} blurb={strings.quizzesBlurb} locked={gate.locked('quizzes') && 'plus'} onPress={() => gate.requirePlus('quizzes', () => router.push(CONNECT_ROUTES.quizzes))} />,
            <ActivityTile key="starters" icon="message-circle" title={strings.starters} blurb={strings.startersBlurb} onPress={() => router.push(CONNECT_ROUTES.starters)} />,
          ]}
        </ActivityGrid>
      </Section>
    </>
  );
  const rightColumn = (
    <>
      <Section title={strings.grow} subtitle={strings.growSubtitle}>
        <ActivityGrid>
          {[
            <ActivityTile key="checkin" icon="calendar-days" title={strings.checkin} blurb={CONNECT_STRINGS.checkin.mood} status={checkinStatus} locked={gate.locked('checkins') && 'plus'} onPress={() => gate.requirePlus('checkins', () => router.push(CONNECT_ROUTES.checkin))} />,
            <ActivityTile key="languages" icon="book-open" title={strings.loveLanguages} blurb={strings.loveLanguagesBlurb} onPress={() => router.push(CONNECT_ROUTES.loveLanguages)} />,
            <ActivityTile key="appreciation" icon="hand-heart" title={strings.appreciation} blurb={strings.appreciationBlurb} onPress={() => router.push(CONNECT_ROUTES.appreciation)} />,
          ]}
        </ActivityGrid>
      </Section>

      <Section title={strings.challenges} subtitle={strings.challengesBlurb} actionLabel={strings.seeAll} onAction={() => router.push(CONNECT_ROUTES.challenges)}>
        <View style={styles.list}>
          {CHALLENGES.map((challenge) => (
            <ChallengeCard key={challenge.id} challengeId={challenge.id} />
          ))}
        </View>
      </Section>
    </>
  );

  return (
    <Screen variant="tab" contentStyle={twoUp ? styles.wide : undefined}>
      <View style={styles.header}>
        <ThemedText type="largeTitle" accessibilityRole="header">
          {strings.title}
        </ThemedText>
        <ThemedText type="secondary" themeColor="textSecondary">
          {strings.subtitle}
        </ThemedText>
      </View>

      {twoUp ? <SplitColumns gap={Spacing.four} columnStyle={styles.column} left={leftColumn} right={rightColumn} /> : <>{leftColumn}{rightColumn}</>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  wide: {
    maxWidth: WideContentMaxWidth,
  },
  column: {
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.one,
  },
  today: {
    gap: Spacing.three - Spacing.one,
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  list: {
    gap: Spacing.three - Spacing.one,
  },
});
