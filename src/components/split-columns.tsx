import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useFoldSplit } from '@/hooks/use-fold-split';

export type SplitColumnsProps = {
  left: ReactNode;
  right: ReactNode;
  /** The gap between the columns when the display isn't folded. */
  gap?: number;
  /** Applied to each column's wrapper (its own gap between sections, for one). */
  columnStyle?: StyleProp<ViewStyle>;
};

/**
 * Two equal columns side by side. While the open iPhone Duo is partly folded, the fold runs between them: the gap
 * moves onto the fold and is as wide as the system asks content to stay clear of it, and each column takes what is left
 * on its side, so nothing sits across the hinge. Anywhere else it is two equal columns.
 */
export function SplitColumns({ left, right, gap = Spacing.three, columnStyle }: SplitColumnsProps) {
  const { ref, onLayout, split } = useFoldSplit();

  return (
    <View ref={ref} onLayout={onLayout} style={[styles.row, { gap: split ? split.gap : gap }]}>
      <View style={[split ? { width: split.leftWidth } : styles.column, columnStyle]}>{left}</View>
      <View style={[split ? { width: split.rightWidth } : styles.column, columnStyle]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  column: {
    flex: 1,
  },
});
