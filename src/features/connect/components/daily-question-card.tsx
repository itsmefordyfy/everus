import { useRouter } from 'expo-router';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { SkeletonBlock } from '@/components/ui/skeleton';
import { Spacing, type ThemeColor } from '@/constants/theme';
import { useAnsweredByPartner } from '@/features/couple';
import { tapFeedback } from '@/lib/haptics';

import { dailyQuestionById } from '../content/daily-questions';
import { useGate, useNames, useToday } from '../hooks/use-connect';
import { dailyGate } from '../lib/gates';
import { promptForGate } from '../lib/reveal';
import { questionFor } from '../lib/rotation';
import { CONNECT_ROUTES } from '../lib/routes';
import { CONNECT_STRINGS } from '../strings';

export type DailyQuestionCardProps = {
  /** The day whose question to show (`YYYY-MM-DD`); today by default. */
  day?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * The day's question as a hero card, in one of three states: unanswered ("Answer to see Leo's", or "Leo answered — your
 * turn" when the server says so, never a hint of what Leo wrote), waiting for the partner, or revealed. Opens the question screen. Home shows it too.
 */
export function DailyQuestionCard({ day, style }: DailyQuestionCardProps) {
  const router = useRouter();
  const today = useToday();
  const shownDay = day ?? today;
  const gate = dailyGate(shownDay);
  const { view, isPending } = useGate(gate);
  const names = useNames();
  // The server's signal that the partner answered this day (without their answer, which shows once mine is in).
  const partnerAnswered = useAnsweredByPartner().includes(gate);
  const question = dailyQuestionById(promptForGate(view, questionFor(shownDay).id)) ?? questionFor(shownDay);
  const strings = CONNECT_STRINGS.question;

  const status: { icon: IconName; color: ThemeColor; text: string; action: string } =
    view.state === 'unanswered'
      ? {
          icon: 'pencil',
          color: names.linked && partnerAnswered ? 'primary' : 'textSecondary',
          text: names.linked ? (partnerAnswered ? strings.partnerAnswered(names.partner) : strings.answerToSee(names.partner)) : strings.answerSolo,
          action: strings.answer,
        }
      : view.state === 'waiting'
        ? names.linked
          ? { icon: 'hourglass', color: 'textSecondary', text: strings.waiting(names.partner), action: strings.yourAnswer }
          : { icon: 'circle-check', color: 'statusOk', text: strings.savedSolo, action: strings.yourAnswer }
        : { icon: 'sparkles', color: 'primary', text: strings.revealed(names.partnerTitle), action: strings.seeBoth };

  const open = () => {
    tapFeedback();
    router.push(CONNECT_ROUTES.question(day));
  };

  return (
    <Card shape="hero" tone="backgroundSecondary" onPress={open} accessibilityLabel={`${shownDay === today ? strings.today : strings.yesterday}. ${question.text} ${status.text}`} style={[styles.card, style]}>
      <ThemedText type="overline" themeColor="textSecondary">
        {`${shownDay === today ? strings.today : strings.yesterday} · ${CONNECT_STRINGS.category[question.category]}`.toUpperCase()}
      </ThemedText>
      <ThemedText type="title">{question.text}</ThemedText>
      {isPending ? (
        <SkeletonBlock height={20} width="60%" />
      ) : (
        <View style={styles.status}>
          <Icon name={status.icon} size={16} color={status.color} />
          <ThemedText type="secondary" themeColor={status.color === 'primary' ? 'primary' : 'textSecondary'} style={styles.flex}>
            {status.text}
          </ThemedText>
        </View>
      )}
      <Button title={status.action} variant={view.state === 'unanswered' || view.state === 'revealed' ? 'primary' : 'secondary'} size="small" onPress={open} style={styles.button} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three - Spacing.one,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  button: {
    alignSelf: 'flex-start',
  },
});
