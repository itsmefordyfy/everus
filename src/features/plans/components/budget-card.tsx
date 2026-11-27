import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';

import { formatMoney } from '../lib/money';
import type { MonthBudget } from '../lib/plans';
import { PLANS_STRINGS } from '../strings';
import { KIND_ICONS } from './plan-look';

const S = PLANS_STRINGS;

export type BudgetCardProps = { budget: MonthBudget };

/** A light look at what this month's plans will cost, by kind. Not expense tracking: only the plans' own budgets. */
export function BudgetCard({ budget }: BudgetCardProps) {
  const total = formatMoney(budget.totalCents, budget.currency);
  return (
    <Card>
      <View style={styles.head}>
        <ThemedText type="overline" themeColor="textSecondary">
          {S.budget.title.toUpperCase()}
        </ThemedText>
        <ThemedText type="figureSmall" selectable accessibilityLabel={`${S.budget.title}: ${total}`}>
          {total}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {S.budget.caption(budget.count)}
        </ThemedText>
      </View>
      <View style={styles.rows}>
        {budget.byKind.map(({ kind, cents }) => (
          <View key={kind} style={styles.row} accessible accessibilityLabel={`${S.kinds[kind]}: ${formatMoney(cents, budget.currency)}`}>
            <Icon name={KIND_ICONS[kind]} size={16} color="textSecondary" />
            <ThemedText type="secondary" themeColor="textSecondary" style={styles.flex}>
              {S.kinds[kind]}
            </ThemedText>
            <ThemedText type="secondarySemiBold" tabular>
              {formatMoney(cents, budget.currency)}
            </ThemedText>
          </View>
        ))}
        {budget.otherCurrencies.length > 0 && (
          <ThemedText type="caption" themeColor="textSecondary">
            {`${S.budget.alsoIn} ${budget.otherCurrencies.map(({ currency, cents }) => formatMoney(cents, currency)).join(' · ')}`}
          </ThemedText>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: {
    gap: Spacing.half,
    marginBottom: Spacing.three,
  },
  rows: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
