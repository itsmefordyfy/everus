import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import type { IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { Spacing } from '@/constants/theme';
import { PlusBadge, SUBSCRIPTION_STRINGS } from '@/features/subscription';
import { tapFeedback } from '@/lib/haptics';

export type ActivityTileProps = {
  title: string;
  blurb: string;
  icon?: IconName;
  /** In place of the icon (Evy's avatar on Ask Evy). */
  leading?: ReactNode;
  /** A status line under the blurb ("Done this week"). */
  status?: string;
  /** Part of EverUs Plus (or AI) and this couple doesn't have it: the Plus pill under the blurb (the tap opens the paywall). */
  locked?: 'plus' | 'ai' | false;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

/** One activity in the Connect hub's grid: an icon, a title and a line, optionally its status. */
export function ActivityTile({ title, blurb, icon, leading, status, locked = false, onPress, style }: ActivityTileProps) {
  return (
    <Card
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      accessibilityLabel={[title, blurb, status, locked ? (locked === 'ai' ? SUBSCRIPTION_STRINGS.lockedAi : SUBSCRIPTION_STRINGS.locked) : null].filter(Boolean).join('. ')}
      style={[styles.tile, style]}>
      {leading ?? (icon && <IconTile icon={icon} />)}
      <View style={styles.text}>
        <ThemedText type="cardTitle">{title}</ThemedText>
        <ThemedText type="secondary" themeColor="textSecondary">
          {blurb}
        </ThemedText>
      </View>
      {status && !locked && (
        <ThemedText type="caption" themeColor="primary">
          {status}
        </ThemedText>
      )}
      {locked && <PlusBadge tier={locked} style={styles.badge} />}
    </Card>
  );
}

export type ActivityGridProps = { children: ReactNode[] };

/** Tiles two to a row, each row as tall as its taller tile. */
export function ActivityGrid({ children }: ActivityGridProps) {
  const rows: ReactNode[][] = [];
  children.forEach((child, index) => {
    if (index % 2 === 0) rows.push([child]);
    else rows[rows.length - 1].push(child);
  });
  return (
    <View style={styles.grid}>
      {rows.map((row, index) => (
        <View key={index} style={styles.row}>
          {row.map((child, column) => (
            <View key={column} style={styles.cell}>
              {child}
            </View>
          ))}
          {row.length === 1 && <View style={styles.cell} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
  },
  tile: {
    flex: 1,
    gap: Spacing.three - Spacing.one,
  },
  text: {
    gap: Spacing.half,
    flex: 1,
  },
  grid: {
    gap: Spacing.three - Spacing.one,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three - Spacing.one,
  },
  cell: {
    flex: 1,
  },
});
