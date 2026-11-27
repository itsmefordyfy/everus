import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useLandscape } from '@/hooks/use-landscape';

export type ShareActionsProps = {
  /** The lead button (share the image). */
  primary: ReactNode;
  /** The buttons beside each other under it (PDF, Print); each should be `flex: 1`. */
  secondary: ReactNode;
  /** The footer sits in a narrow column: always stacked, whatever the window's shape. */
  narrow?: boolean;
};

/**
 * The footer of a screen that shares or prints (a scrapbook export): the lead button over a pair of secondary ones on a
 * tall window; all in one row on a wide, short one, where three stacked rows left the content a few lines of screen.
 */
export function ShareActions({ primary, secondary, narrow = false }: ShareActionsProps) {
  const wide = useLandscape() && !narrow;
  return (
    <View style={[styles.stack, wide && styles.row]}>
      <View style={wide && styles.lead}>{primary}</View>
      <View style={[styles.pair, wide && styles.rest]}>{secondary}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lead: {
    flex: 1,
  },
  pair: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  rest: {
    flex: 2,
  },
});
