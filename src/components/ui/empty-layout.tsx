import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

export type EmptyLayoutProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Places a tab's empty state in the middle of the space under the header, with as much room above as below. Fills its
 * parent: the screen's content must grow.
 */
export function EmptyLayout({ children, style }: EmptyLayoutProps) {
  return (
    <View style={[styles.root, style]}>
      <View style={styles.grow} />
      {children}
      <View style={styles.grow} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  grow: {
    flexGrow: 1,
  },
});
