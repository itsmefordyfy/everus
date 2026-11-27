import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { Notice } from '@/components/ui/notice';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, todayISO } from '@/lib/calendar';
import { togetherParts } from '@/lib/dates';

import { useAppActive, useSecondTicker } from '../hooks/use-home';
import { clockParts, formatClock } from '../lib/ticker';
import { HOME_STRINGS } from '../strings';

const S = HOME_STRINGS.counter;

export type RelationshipCounterProps = {
  /** couple_profile.start_date; null shows the prompt to set it. */
  startDate: string | null;
  /** Saves a picked start date (the prompt). */
  onSetStartDate: (day: string) => Promise<void>;
};

/**
 * The big moment on Home: how long the couple has been together, in years · months · days (large tabular figures with
 * Playfair words), the total days, and today's hours, minutes and seconds ticking. The clock runs only while Home is in
 * front and the app is active; with Reduce Motion the digits change without their small rise.
 */
export function RelationshipCounter({ startDate, onSetStartDate }: RelationshipCounterProps) {
  if (!startDate) return <StartDatePrompt onSetStartDate={onSetStartDate} />;
  return <Counter startDate={startDate} />;
}

function Counter({ startDate }: { startDate: string }) {
  const theme = useTheme();
  const focused = useIsFocused();
  const active = useAppActive();
  const now = useSecondTicker(focused && active);
  const { years, months, days, totalDays } = togetherParts(startDate, now);

  return (
    <Card shape="hero" style={styles.card}>
      <ThemedText type="overline" themeColor="textSecondary">
        {S.eyebrow.toUpperCase()}
      </ThemedText>
      <View style={styles.units} accessible accessibilityLabel={S.accessibility(years, months, days, totalDays)}>
        <Unit value={years} label={S.years(years)} />
        <Unit value={months} label={S.months(months)} />
        <Unit value={days} label={S.days(days)} />
      </View>
      <View style={[styles.rule, { backgroundColor: theme.border }]} />
      {totalDays === 0 ? (
        <ThemedText type="special" themeColor="textSecondary">
          {S.firstDay}
        </ThemedText>
      ) : (
        <View style={styles.totals}>
          <ThemedText type="figureSmall" selectable>
            {S.totalDays(totalDays)}
          </ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary">
            {S.andTime}
          </ThemedText>
          <Clock now={now} />
        </View>
      )}
      <ThemedText type="date" themeColor="textSecondary">
        {S.since(formatDate(startDate, { month: 'long' }))}
      </ThemedText>
    </Card>
  );
}

function Unit({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.unit}>
      <ThemedText type="figure">{value}</ThemedText>
      <ThemedText type="date" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

/** HH:MM:SS, each part rising in softly when it changes (held still with Reduce Motion). */
function Clock({ now }: { now: Date }) {
  const reduceMotion = useReducedMotion();
  const [hours, minutes, seconds] = formatClock(clockParts(now)).split(':');
  const part = (value: string, key: string) => (
    <Animated.View key={`${key}-${value}`} entering={reduceMotion ? undefined : FadeInUp.duration(220)}>
      <ThemedText type="figureSmall" themeColor="textSecondary">
        {value}
      </ThemedText>
    </Animated.View>
  );
  return (
    <View style={styles.clock} accessible accessibilityLabel={S.tickerAccessibility} accessibilityValue={{ text: `${hours}:${minutes}:${seconds}` }}>
      {part(hours, 'h')}
      <ThemedText type="figureSmall" themeColor="textTertiary">
        :
      </ThemedText>
      {part(minutes, 'm')}
      <ThemedText type="figureSmall" themeColor="textTertiary">
        :
      </ThemedText>
      {part(seconds, 's')}
    </View>
  );
}

function StartDatePrompt({ onSetStartDate }: { onSetStartDate: (day: string) => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  return (
    <Card shape="hero" style={styles.card}>
      <ThemedText type="title">{S.noDate.title}</ThemedText>
      <ThemedText type="body" themeColor="textSecondary">
        {S.noDate.message}
      </ThemedText>
      {failed && <Notice tone="danger" message={S.noDate.saveFailed} />}
      <DateField
        label={S.noDate.label}
        value={null}
        placeholder={S.noDate.placeholder}
        maximumDate={todayISO()}
        onChange={(day) => {
          if (!day) return;
          setFailed(false);
          onSetStartDate(day).catch(() => setFailed(true));
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  units: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.four,
    rowGap: Spacing.two,
  },
  unit: {
    gap: Spacing.half,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
  totals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: Spacing.two,
  },
  clock: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
});
