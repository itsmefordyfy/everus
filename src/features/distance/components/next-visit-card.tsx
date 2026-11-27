import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/calendar';

import { DISTANCE_STRINGS } from '../strings';
import type { VisitCountdown } from '../lib/visit';

const S = DISTANCE_STRINGS.visit;

export type NextVisitCardProps = {
  countdown: VisitCountdown;
  /** The day of the next time together, for the date line. */
  nextVisit: string | null;
  note: string | null;
  /** Days since they last saw each other, when known. */
  daysApart: number | null;
  /** 0 to 1 along the way back to each other, when both days are known. */
  fraction: number | null;
  onSetDay: () => void;
  /** The visit day has passed or arrived: turn it into "the last time together" and set the next. */
  onFinish: () => void;
  onPlan: () => void;
};

/**
 * The reason to open Home when you're apart: how many days until you're together, the day itself, how far along the way
 * back you are, and where or why. With no day set it asks for one; on the day and after it invites the next.
 */
export function NextVisitCard({ countdown, nextVisit, note, daysApart, fraction, onSetDay, onFinish, onPlan }: NextVisitCardProps) {
  const date = nextVisit ? formatDate(nextVisit, { month: 'long' }) : '';

  if (countdown.state === 'none') {
    return (
      <Card shape="hero" style={styles.card}>
        <ThemedText type="title">{S.none.title}</ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {S.none.message}
        </ThemedText>
        {daysApart !== null && daysApart > 0 && (
          <ThemedText type="date" themeColor="textSecondary">
            {S.apartFor(daysApart)}
          </ThemedText>
        )}
        <Button title={S.none.action} icon="calendar-heart" onPress={onSetDay} />
      </Card>
    );
  }

  if (countdown.state === 'today') {
    return (
      <Card shape="hero" tone="primarySoft" style={styles.card}>
        <ThemedText type="title">{S.today.title}</ThemedText>
        <ThemedText type="special" themeColor="textSecondary">
          {S.today.message}
        </ThemedText>
        <Button title={S.today.action} variant="secondary" icon="calendar-heart" onPress={onFinish} />
      </Card>
    );
  }

  if (countdown.state === 'past') {
    return (
      <Card shape="hero" style={styles.card}>
        <ThemedText type="title">{S.past.title(countdown.daysAgo)}</ThemedText>
        <ThemedText type="body" themeColor="textSecondary">
          {S.past.message}
        </ThemedText>
        <Button title={S.past.action} icon="calendar-heart" onPress={onFinish} />
      </Card>
    );
  }

  const { days, weeks, extraDays } = countdown;
  return (
    <Card shape="hero" style={styles.card} onPress={onSetDay} accessibilityLabel={S.accessibility(days, date)}>
      <ThemedText type="overline" themeColor="textSecondary">
        {S.eyebrow.toUpperCase()}
      </ThemedText>
      <View style={styles.figureRow}>
        <ThemedText type="figure" style={styles.figure} selectable>
          {days.toLocaleString()}
        </ThemedText>
        <ThemedText type="date" themeColor="textSecondary">
          {S.day(days)}
        </ThemedText>
      </View>
      {days === 1 ? (
        <ThemedText type="special" themeColor="textSecondary">
          {S.tomorrow}
        </ThemedText>
      ) : (
        weeks > 0 && (
          <ThemedText type="secondary" themeColor="textSecondary">
            {S.weeksAndDays(weeks, extraDays)}
          </ThemedText>
        )
      )}
      <ThemedText type="date" themeColor="textSecondary">
        {S.onTheDay(date)}
        {note ? ` · ${note}` : ''}
      </ThemedText>
      {fraction !== null && (
        <View style={styles.progress}>
          <ProgressBar fraction={fraction} accessibilityLabel={S.progress(Math.round(fraction * 100))} />
          {daysApart !== null && (
            <ThemedText type="caption" themeColor="textSecondary">
              {S.apartSoFar(daysApart)}
            </ThemedText>
          )}
        </View>
      )}
      <Button title={S.planIt} variant="ghost" icon="plane" onPress={onPlan} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  figureRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  figure: {
    fontSize: 64,
    lineHeight: 70,
  },
  progress: {
    gap: Spacing.one,
  },
});
