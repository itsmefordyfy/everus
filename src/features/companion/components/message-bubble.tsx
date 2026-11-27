import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { EvyHead } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type UserBubbleProps = { text: string };

/** What the person asked, on the right in the accent colour, as Pawfetti's chat does. */
export function UserBubble({ text }: UserBubbleProps) {
  const theme = useTheme();
  return (
    <View style={[styles.user, { backgroundColor: theme.primary }]}>
      <ThemedText selectable style={{ color: theme.onPrimary }}>
        {text}
      </ThemedText>
    </View>
  );
}

export type EvyBubbleProps = {
  children: ReactNode;
  /** Structured answers (cards of drafts, ideas) take the full width beside the avatar on a solid card. */
  wide?: boolean;
  /** A chat reply reads like a note: full width beside her avatar, no card (Pawfetti's Sam). */
  plain?: boolean;
};

/** Evy's message: her round avatar on the left, the answer beside it. */
export function EvyBubble({ children, wide = false, plain = false }: EvyBubbleProps) {
  const theme = useTheme();
  return (
    <View style={styles.evyRow}>
      <EvyHead feeling="content" size={36} style={styles.avatar} />
      {plain ? (
        <View style={styles.note}>{children}</View>
      ) : (
        <View style={[styles.evy, wide && styles.wide, { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }]}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  user: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    borderBottomRightRadius: Radius.small,
  },
  evyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  avatar: {
    marginTop: Spacing.half,
  },
  evy: {
    flexShrink: 1,
    maxWidth: '88%',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
    borderTopLeftRadius: Radius.small,
  },
  wide: {
    flex: 1,
    maxWidth: undefined,
  },
  note: {
    flex: 1,
    paddingTop: Spacing.half,
    gap: Spacing.three,
    minWidth: 32,
  },
});
