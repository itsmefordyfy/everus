import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { PrivateBadge } from '@/components/ui/private-badge';
import { isPrivate } from '@/lib/sharing';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import type { PlanRow } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';

import { usePeopleNames, usePlanVotes } from '../hooks/use-plans';
import { formatMoney } from '../lib/money';
import { phoneCurrency } from '../lib/phone-currency';
import { summarizeVotes, type PlanVotes } from '../lib/votes';
import { PLANS_STRINGS } from '../strings';
import { clockWords, dateBlock, dayWords, KIND_ICONS } from './plan-look';
import { VotePill } from './vote-pill';

const S = PLANS_STRINGS;

export type DatePlanCardViewProps = {
  plan: PlanRow;
  votes: PlanVotes;
  partnerName: string | null;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * A planned date, editorial: a date block, the day in Playfair italic, the plan's name, its time, place and budget,
 * and where you both stand. Drawn from props (`DatePlanCard` reads the votes and names itself).
 */
export function DatePlanCardView({ plan, votes, partnerName, onPress, style }: DatePlanCardViewProps) {
  const theme = useTheme();
  const when = plan.planned_for;
  const block = when ? dateBlock(when) : null;
  const facts = [when ? clockWords(when) : S.card.noTime, plan.place_name].filter(Boolean).join(' · ');
  const budget = plan.budget_cents ? formatMoney(plan.budget_cents, plan.currency ?? phoneCurrency()) : null;
  const summary = S.voteSummary(summarizeVotes(votes), partnerName);
  return (
    <Card shape="hero" onPress={onPress} accessibilityLabel={S.card.open(plan.title)} style={style}>
      <View style={styles.top}>
        <View style={[styles.block, { backgroundColor: theme.primarySoft }]}>
          {block ? (
            <>
              <ThemedText type="figureSmall" themeColor="primary">
                {block.day}
              </ThemedText>
              <ThemedText type="overline" themeColor="primary">
                {block.month.toUpperCase()}
              </ThemedText>
            </>
          ) : (
            <Icon name={KIND_ICONS[plan.kind]} size={22} color="primary" />
          )}
        </View>
        <View style={styles.text}>
          {when && (
            <ThemedText type="date" themeColor="primary" numberOfLines={1}>
              {dayWords(when, new Date(), S.card)}
            </ThemedText>
          )}
          <ThemedText type="section" numberOfLines={2}>
            {plan.title}
          </ThemedText>
          {isPrivate(plan) && <PrivateBadge />}
          <View style={styles.fact}>
            <Icon name={plan.place_name ? 'map-pin' : 'clock'} size={14} color="textSecondary" />
            <ThemedText type="secondary" themeColor="textSecondary" numberOfLines={1} style={styles.flex}>
              {facts}
            </ThemedText>
          </View>
          {budget && (
            <View style={styles.fact}>
              <Icon name="wallet" size={14} color="textSecondary" />
              <ThemedText type="secondary" themeColor="textSecondary" tabular>
                {budget}
              </ThemedText>
            </View>
          )}
        </View>
      </View>
      <View style={[styles.votes, { borderTopColor: theme.border }]}>
        <View style={styles.pills}>
          <VotePill who={S.card.yourVote} vote={votes.mine} />
          <VotePill who={S.card.partnerVote(partnerName)} vote={votes.partner} />
        </View>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1} style={styles.summary}>
          {summary}
        </ThemedText>
      </View>
    </Card>
  );
}

export type DatePlanCardProps = {
  plan: PlanRow;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** `DatePlanCardView` with the plan's votes and the two names read from the database (Home uses this one). */
export function DatePlanCard({ plan, onPress, style }: DatePlanCardProps) {
  const { votesFor } = usePlanVotes();
  const { partnerName } = usePeopleNames();
  return <DatePlanCardView plan={plan} votes={votesFor(plan.id)} partnerName={partnerName} onPress={onPress} style={style} />;
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  block: {
    width: 60,
    minHeight: 68,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  flex: {
    flex: 1,
  },
  votes: {
    marginTop: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  pills: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  summary: {
    flex: 1,
    textAlign: 'right',
  },
});
