import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePrivateLock } from '../hooks/private-lock';
import { LockScreen } from './lock-screen';

export type PrivateGateProps = {
  /** The private space's stack. */
  children: ReactNode;
  /** Leave the private space (the lock's "Not now"). */
  onLeave: () => void;
};

/**
 * Nothing private is drawn until the owner has unlocked once on this visit. After that the space stays mounted under
 * the lock when it locks again (back from the background), so an entry being written isn't lost, and the cover hides
 * all of it, header and any open page included (the space's pages are pushed inside it, never presented over it).
 */
export function PrivateGate({ children, onLeave }: PrivateGateProps) {
  const lock = usePrivateLock();
  return (
    <View style={styles.root}>
      {lock.opened && (
        <View style={styles.root} importantForAccessibility={lock.locked ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={lock.locked}>
          {children}
        </View>
      )}
      {lock.locked && <LockScreen onUnlock={lock.markUnlocked} onLeave={onLeave} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
