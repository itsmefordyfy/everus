import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

export type PlusLockProps = {
  /** Draw the lock (Free, the plan known). */
  locked: boolean;
  /** The round control it marks (an icon button, a tile's circle). */
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * A small lock on the rim of a round control whose action is part of Plus, for places with no room for the
 * `PlusBadge` pill (a header icon button). Decorative: the control's own label should say "(EverUs Plus)".
 */
export function PlusLock({ locked, children, style }: PlusLockProps) {
  const theme = useTheme();
  return (
    <View style={style}>
      {children}
      {locked && (
        <View pointerEvents="none" style={[styles.lock, { backgroundColor: theme.backgroundElement, boxShadow: theme.shadowCard }]}>
          <Icon name="lock" size={11} color="primaryText" strokeWidth={2.25} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  lock: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
