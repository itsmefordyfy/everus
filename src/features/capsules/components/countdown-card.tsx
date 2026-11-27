import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';

import type { Countdown } from '../lib/capsule-state';
import { CAPSULE_STRINGS } from '../strings';

export type CountdownCardProps = { countdown: Countdown; opensOn: string };

const S = CAPSULE_STRINGS.capsules;

/** Days · hours · minutes until a capsule opens, in big tabular figures, over the day in Playfair italic. */
export function CountdownCard({ countdown, opensOn }: CountdownCardProps) {
  const parts = [
    { value: countdown.days, unit: S.units.days(countdown.days) },
    { value: countdown.hours, unit: S.units.hours(countdown.hours) },
    { value: countdown.minutes, unit: S.units.minutes(countdown.minutes) },
  ];
  return (
    <Card accessible accessibilityLabel={`${S.countdownA11y(countdown.days, countdown.hours, countdown.minutes)}. ${opensOn}`}>
      <ThemedText type="overline" themeColor="textSecondary" style={styles.center}>
        {S.countdownLabel.toUpperCase()}
      </ThemedText>
      <View style={styles.row}>
        {parts.map((part) => (
          <View key={part.unit} style={styles.part}>
            <ThemedText type="figure">{part.value}</ThemedText>
            <ThemedText type="caption" themeColor="textSecondary">
              {part.unit}
            </ThemedText>
          </View>
        ))}
      </View>
      <ThemedText type="date" themeColor="textSecondary" style={styles.center}>
        {opensOn}
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: Spacing.three,
  },
  part: {
    alignItems: 'center',
    minWidth: 72,
  },
});
