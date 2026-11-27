import { usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { CONNECT_STRINGS } from '../strings';

/**
 * Asks before leaving a screen with words typed and not saved (back, swipe back, Android's back). Returns `allowLeave`
 * for a screen that closes itself after saving.
 */
export function useDiscardGuard(dirty: boolean): { allowLeave: () => void } {
  const [discarded, setDiscarded] = useState(false);
  usePreventRemove(dirty && !discarded, ({ repeat }) => {
    const strings = CONNECT_STRINGS.discard;
    Alert.alert(strings.title, strings.message, [
      { text: strings.keep, style: 'cancel' },
      {
        text: strings.discard,
        style: 'destructive',
        onPress: () => {
          setDiscarded(true);
          repeat();
        },
      },
    ]);
  });
  return { allowLeave: () => setDiscarded(true) };
}
