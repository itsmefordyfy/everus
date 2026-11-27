import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { Spacing, type ThemeColor } from '@/constants/theme';

export type ExplainPoint = { icon: string; title: string; body: string };

export type ExplainListProps = { points: readonly ExplainPoint[] };

/** "Here is exactly what happens": a card of icon, short title and a plain sentence, for the consequence screens. */
export function ExplainList({ points }: ExplainListProps) {
  return (
    <Card style={styles.card}>
      {points.map((point) => (
        <View key={point.title} style={styles.point} accessible accessibilityLabel={`${point.title}. ${point.body}`}>
          <IconTile icon={point.icon as IconName} />
          <View style={styles.text}>
            <ThemedText type="cardTitle">{point.title}</ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary">
              {point.body}
            </ThemedText>
          </View>
        </View>
      ))}
    </Card>
  );
}

export type BulletListProps = { title: string; items: readonly string[]; icon: IconName; color?: ThemeColor };

/** A titled list of short lines with a check (shared) or lock (private) before each. */
export function BulletList({ title, items, icon, color = 'primary' }: BulletListProps) {
  return (
    <View style={styles.bullets}>
      <ThemedText type="overline" themeColor="textSecondary" accessibilityRole="header">
        {title.toUpperCase()}
      </ThemedText>
      {items.map((item) => (
        <View key={item} style={styles.bullet}>
          <Icon name={icon} size={18} color={color} />
          <ThemedText type="body" style={styles.text}>
            {item}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.four,
  },
  point: {
    flexDirection: 'row',
    gap: Spacing.three,
    alignItems: 'flex-start',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  bullets: {
    gap: Spacing.two,
  },
  bullet: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    paddingTop: Spacing.half,
  },
});
