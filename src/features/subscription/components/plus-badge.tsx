import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { SUBSCRIPTION_STRINGS as S } from '../strings';

export type PlusBadgeProps = {
  /** `ai` reads "AI" for Ask Evy's tier. */
  tier?: 'plus' | 'ai';
  style?: StyleProp<ViewStyle>;
};

/**
 * The small padlock pill on an entry Free can't use yet (the owner's tag in every app, here in EverUs' palette): a
 * soft accent tint, a lock and "Plus". It marks; the tap itself goes to the paywall. Icon + word + color, never color
 * alone.
 */
export function PlusBadge({ tier = 'plus', style }: PlusBadgeProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={tier === 'ai' ? S.lockedAi : S.locked}
      style={[styles.badge, { backgroundColor: theme.primarySoft }, style]}>
      <Icon name="lock" size={11} color="primaryText" strokeWidth={2.25} />
      <ThemedText type="caption" themeColor="primaryText" style={styles.label}>
        {tier === 'ai' ? S.ai : S.plus}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: Spacing.half,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
    borderCurve: 'continuous',
  },
  label: {
    fontWeight: 600,
    letterSpacing: 0.3,
  },
});
