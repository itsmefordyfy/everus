import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { companionStrings as strings } from '../strings';

export type FreeSpentBarProps = {
  /** Free's messages in all, for the sentence. */
  limit: number;
  /** Bottom padding: the home-indicator inset, or a small gap over the keyboard (as the message box has). */
  bottomInset: number;
};

/**
 * The 3 free messages are all used (they never come back), so this stands exactly where the message box was: nothing to
 * type into, one sentence and the way to EverUs Pro. The same bar as Pawfetti, CarMind, Ulamin and Bubblie (owner's
 * request, 2026-11-23).
 */
export function FreeSpentBar({ limit, bottomInset }: FreeSpentBarProps) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { paddingBottom: bottomInset, backgroundColor: theme.background }]}>
      <View style={[styles.bar, { backgroundColor: theme.primarySoft }]} accessibilityLiveRegion="polite">
        <ThemedText type="secondary" style={styles.text}>
          {strings.free.spent(limit)}
        </ThemedText>
        <Button title={strings.free.upgrade} size="small" onPress={() => router.push('/paywall?reason=ai' as Href)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
  },
});
