import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { ListRowTextInset } from './list-row';

export type DividerProps = {
  /** Starts past a row's leading icon, so the line meets the text like iOS grouped lists. */
  inset?: boolean;
  /** Where the line starts, for rows whose text starts elsewhere than ListRow's (a row with a small icon). Wins over `inset`. */
  startInset?: number;
};

export function Divider({ inset = false, startInset }: DividerProps) {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }, inset && styles.inset, startInset !== undefined && { marginLeft: startInset }]} />;
}

const styles = StyleSheet.create({
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  inset: {
    marginLeft: ListRowTextInset,
  },
});
