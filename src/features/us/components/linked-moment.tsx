import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { successFeedback } from '@/lib/haptics';
import { useAppDispatch } from '@/store/hooks';
import { onboardedChanged } from '@/store/settings-slice';

import { US_STRINGS } from '../strings';

const L = US_STRINGS.link;

/** Where a finished connect goes: back into onboarding when it came from there, else to the tabs. */
export function leaveLink(from: string | undefined): void {
  if (from === 'onboarding') {
    router.dismissTo('/onboarding' as Href);
    return;
  }
  if (router.canDismiss()) router.dismissAll();
  else router.replace('/');
}

export type LinkedMomentProps = { partnerName: string; from?: string; /** This phone took the place of the partner's old one: the whole story is on its way back. */ reconnected?: boolean };

/** "You're connected": Evy in love, the partner's name, one Continue. The success haptic plays once, on arrival. */
export function LinkedMoment({ partnerName, from, reconnected = false }: LinkedMomentProps) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    successFeedback();
  }, []);
  // A new phone that took its old place back has nothing left to ask in onboarding: its story arrives by sync.
  const next = () => {
    if (from === 'onboarding' && reconnected) {
      dispatch(onboardedChanged(true));
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
      return;
    }
    leaveLink(from);
  };
  return (
    <Screen footer={<Button title={L.successContinue} onPress={next} />} contentStyle={styles.content}>
      <View style={styles.center}>
        <Evy pose="hero" size={200} />
        <ThemedText type="display" style={styles.text} accessibilityRole="header">
          {L.successTitle}
        </ThemedText>
        <ThemedText type="special" themeColor="primary" style={styles.text}>
          {L.successMessage(partnerName)}
        </ThemedText>
        {reconnected && (
          <ThemedText type="secondary" style={styles.text}>
            {L.restoring}
          </ThemedText>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
  },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.five,
  },
  text: {
    textAlign: 'center',
  },
});
