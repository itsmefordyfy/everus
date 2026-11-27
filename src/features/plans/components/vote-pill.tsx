import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import type { PlanVote } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';

import { PLANS_STRINGS } from '../strings';
import { VOTE_ICONS } from './plan-look';

export type VotePillProps = {
  /** Whose vote ("You", "Alex"). */
  who: string;
  vote: PlanVote | null;
  style?: StyleProp<ViewStyle>;
};

/** One person's vote, small: their name and the vote's glyph (a dash while they haven't voted). */
export function VotePill({ who, vote, style }: VotePillProps) {
  const theme = useTheme();
  const loved = vote === 'love';
  return (
    <View
      accessible
      accessibilityLabel={PLANS_STRINGS.card.voteLabel(who, vote)}
      style={[styles.pill, { backgroundColor: loved ? theme.primarySoft : theme.backgroundSelected }, style]}>
      {vote ? <Icon name={VOTE_ICONS[vote]} size={14} color={loved ? 'primary' : 'textSecondary'} filled={loved} /> : <View style={[styles.dash, { backgroundColor: theme.textTertiary }]} />}
      <ThemedText type="caption" themeColor={loved ? 'primary' : 'textSecondary'} numberOfLines={1}>
        {who}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
    maxWidth: 140,
  },
  dash: {
    width: 10,
    height: 2,
    borderRadius: 1,
  },
});
