import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { ListRow } from '@/components/ui/list-row';
import { PrivateBadge } from '@/components/ui/private-badge';
import { Radius } from '@/constants/theme';
import type { PlanRow } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { isPrivate } from '@/lib/sharing';

import { summarizeVotes, type PlanVotes } from '../lib/votes';
import { PLANS_STRINGS } from '../strings';
import { formatMoney } from '../lib/money';
import { phoneCurrency } from '../lib/phone-currency';
import { clockWords, dateBlock, KIND_ICONS } from './plan-look';

const S = PLANS_STRINGS;

export type UpcomingRowProps = {
  plan: PlanRow;
  votes: PlanVotes;
  onPress: () => void;
};

/**
 * A date coming up after the next one (owner's request, 2026-11-24: "improve the ui/ux for our plans"): a small date
 * block, the name and the line under it, and a heart when you both love it. Only the next date gets the big card, so
 * the month, the budget and the collections aren't pushed off the screen by three of them.
 */
export function UpcomingRow({ plan, votes, onPress }: UpcomingRowProps) {
  const theme = useTheme();
  const block = plan.planned_for ? dateBlock(plan.planned_for) : null;
  const bothLove = summarizeVotes(votes) === 'bothLove';
  // The block already says the day, so the line is the time, the place and the budget.
  const money = plan.budget_cents ? formatMoney(plan.budget_cents, plan.currency ?? phoneCurrency()) : null;
  const subtitle = [plan.planned_for ? clockWords(plan.planned_for) : null, plan.place_name, money].filter(Boolean).join(' · ') || undefined;
  return (
    <ListRow
      leading={
        <View style={[styles.block, { backgroundColor: theme.primarySoft }]} importantForAccessibility="no-hide-descendants">
          {block ? (
            <>
              <ThemedText type="secondarySemiBold" themeColor="primary" style={styles.day}>
                {block.day}
              </ThemedText>
              <ThemedText type="caption" themeColor="primary">
                {block.month.toUpperCase()}
              </ThemedText>
            </>
          ) : (
            <Icon name={KIND_ICONS[plan.kind]} size={20} color="primary" />
          )}
        </View>
      }
      title={plan.title}
      subtitle={subtitle}
      accessibilityLabel={[S.card.open(plan.title), subtitle, bothLove ? S.voteSummary('bothLove', null) : null].filter(Boolean).join(', ')}
      trailing={
        <>
          {isPrivate(plan) && <PrivateBadge compact />}
          {bothLove && <Icon name="heart" size={16} color="primary" filled />}
        </>
      }
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  block: {
    width: 44,
    height: 44,
    borderRadius: Radius.chip,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: {
    lineHeight: 18,
  },
});
