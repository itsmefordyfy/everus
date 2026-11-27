import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { QuestionStatus } from '../lib/summary';
import { HOME_STRINGS } from '../strings';

const S = HOME_STRINGS.question;

export type DailyQuestionCardProps = {
  /** Today's question (Connect's rotation); null while it isn't known. */
  question: string | null;
  status: QuestionStatus;
  /** The partner's name once linked; null alone. */
  partnerName: string | null;
  onPress: () => void;
};

/** Today's question as an editorial card: the words in Playfair italic, and where the two of you are with it. */
export function DailyQuestionCard({ question, status, partnerName, onPress }: DailyQuestionCardProps) {
  const theme = useTheme();
  const line = status.mine
    ? status.partner && partnerName
      ? S.both(partnerName)
      : partnerName
        ? S.waiting(partnerName)
        : S.waitingSolo
    : status.partner && partnerName
      ? S.partnerAnswered(partnerName)
      : S.unanswered(partnerName);
  const action = status.mine ? (status.partner ? S.seeAnswers : S.open) : S.answer;
  return (
    <Card shape="hero" onPress={onPress} accessibilityLabel={[S.eyebrow, question, line, action].filter(Boolean).join('. ')} style={styles.card}>
      <View style={styles.eyebrow}>
        <Icon name="message-circle-heart" size={16} color="primary" />
        <ThemedText type="overline" themeColor="primary">
          {S.eyebrow.toUpperCase()}
        </ThemedText>
      </View>
      {question && <ThemedText type="special">{question}</ThemedText>}
      <View style={styles.footer}>
        <View style={styles.status}>
          <Dot on={status.mine} />
          <Dot on={status.partner} />
          <ThemedText type="secondary" themeColor="textSecondary" style={styles.line}>
            {line}
          </ThemedText>
        </View>
        <View style={[styles.pill, { backgroundColor: status.mine ? theme.primarySoft : theme.primary }]}>
          <ThemedText type="secondarySemiBold" style={{ color: status.mine ? theme.primaryText : theme.onPrimary }}>
            {action}
          </ThemedText>
        </View>
      </View>
    </Card>
  );
}

/** One dot per person: filled once they answered (the words beside it say it too). */
function Dot({ on }: { on: boolean }) {
  const theme = useTheme();
  return <View style={[styles.dot, { borderColor: theme.primary, backgroundColor: on ? theme.primary : 'transparent' }]} />;
}

const DOT = 10;

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    flexShrink: 1,
  },
  line: {
    flexShrink: 1,
    marginLeft: Spacing.one,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 1.5,
  },
  pill: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.button,
    borderCurve: 'continuous',
  },
});
