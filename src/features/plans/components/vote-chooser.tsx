import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ripple } from '@/components/ui/press';
import { Radius, Spacing } from '@/constants/theme';
import type { PlanVote } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

import { VOTES } from '../lib/votes';
import { PLANS_STRINGS } from '../strings';
import { VOTE_ICONS } from './plan-look';

export type VoteChooserProps = {
  value: PlanVote | null;
  /** Null when the chosen vote is tapped again (taking it back). */
  onChange: (vote: PlanVote | null) => void;
  disabled?: boolean;
};

/** My vote on a plan: Love it, Maybe, Not for us. Tapping the chosen one takes it back. */
export function VoteChooser({ value, onChange, disabled = false }: VoteChooserProps) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={PLANS_STRINGS.detail.myVote}>
      {VOTES.map((vote) => {
        const selected = vote === value;
        return (
          <Pressable
            key={vote}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={PLANS_STRINGS.votes[vote]}
            disabled={disabled}
            onPress={() => {
              tapFeedback();
              onChange(selected ? null : vote);
            }}
            android_ripple={ripple(theme.ripple)}
            style={({ pressed }) => [
              styles.option,
              { backgroundColor: selected ? theme.primarySoft : theme.backgroundSelected, borderColor: selected ? theme.primary : 'transparent' },
              pressed && styles.pressed,
            ]}>
            <Icon name={VOTE_ICONS[vote]} size={20} color={selected ? 'primary' : 'textSecondary'} filled={selected && vote === 'love'} />
            <ThemedText type="secondarySemiBold" themeColor={selected ? 'primary' : 'textSecondary'} numberOfLines={1}>
              {PLANS_STRINGS.votes[vote]}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  option: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.two,
    borderRadius: Radius.button,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.7,
  },
});
