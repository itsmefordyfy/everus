import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';

export type WaitingPanelProps = { title: string; body: string };

/** The gentle "waiting for your partner" state: an hourglass, a line, no hint of their answer. */
export function WaitingPanel({ title, body }: WaitingPanelProps) {
  return (
    <Card tone="backgroundSecondary" style={styles.waiting} accessible accessibilityLabel={`${title}. ${body}`}>
      <View style={styles.row}>
        <Icon name="hourglass" size={18} color="primary" />
        <ThemedText type="cardTitle">{title}</ThemedText>
      </View>
      <ThemedText type="secondary" themeColor="textSecondary">
        {body}
      </ThemedText>
    </Card>
  );
}

export type LabelledAnswerProps = { label: string; text: string };

/** A small "Who: what" line in history lists. */
export function LabelledAnswer({ label, text }: LabelledAnswerProps) {
  return (
    <View style={styles.labelled}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label.toUpperCase()}
      </ThemedText>
      <ThemedText type="body" selectable>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  waiting: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  labelled: {
    gap: Spacing.half,
  },
});
