import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type PersonCardProps = {
  avatar: ReactNode;
  /** "Me" or "Partner": what this card is. */
  role: string;
  name: string;
  /** One short line under the name (a nickname, "Connected", "Not connected yet"). */
  caption: string;
  /** A green dot before the caption: this person is connected. */
  connected?: boolean;
  onPress: () => void;
  /** A button under the caption (Connect, while the partner hasn't joined). */
  action?: { title: string; onPress: () => void };
  accessibilityLabel: string;
};

/**
 * One of the two of you on the Us tab (owner's request, 2026-11-24: "improve the ui/ux of the Us tab"): a round photo,
 * the name and one line of status, side by side with the other. It replaces two one-row groups (Me, Partner) that each
 * spent a heading and a card on a single line.
 */
export function PersonCard({ avatar, role, name, caption, connected, onPress, action, accessibilityLabel }: PersonCardProps) {
  const theme = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={accessibilityLabel} style={styles.card}>
      <View style={styles.body} importantForAccessibility="no-hide-descendants">
        {avatar}
        <ThemedText type="overline" themeColor="textSecondary">
          {role.toUpperCase()}
        </ThemedText>
        <ThemedText type="cardTitle" numberOfLines={1} style={styles.center}>
          {name}
        </ThemedText>
        <View style={styles.status}>
          {connected && <View style={[styles.dot, { backgroundColor: theme.statusOk }]} />}
          <ThemedText type="caption" themeColor={connected ? 'statusOk' : 'textSecondary'} style={styles.center}>
            {caption}
          </ThemedText>
        </View>
      </View>
      {action && <Button title={action.title} size="small" onPress={action.onPress} style={styles.action} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    alignItems: 'stretch',
  },
  body: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  center: {
    textAlign: 'center',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  dot: {
    width: Spacing.two,
    height: Spacing.two,
    borderRadius: Radius.pill,
  },
  action: {
    marginTop: Spacing.two,
  },
});
