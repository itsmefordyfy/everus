import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Spacing } from '@/constants/theme';
import { formatMoney } from '@/features/plans/lib/money';
import { formatDate } from '@/lib/calendar';

import type { ExpenseSummary } from '../lib/expenses';
import { monthKey, monthWindow, sharePercent } from '../lib/money-math';
import { MONEY_STRINGS } from '../strings';

const S = MONEY_STRINGS;
const E = S.expenses;

export type ExpensesSummaryProps = {
  summary: ExpenseSummary;
  /** A day in the month shown. */
  viewDay: string;
  today: string;
  onMonth: (step: -1 | 1) => void;
  /** Member id → name ("Me", the partner's name). */
  nameOf: (memberId: string) => string | null;
};

/** A month of spending at a glance: the month stepper, the total, where it went (categories) and who paid. */
export function ExpensesSummary({ summary, viewDay, today, onMonth, nameOf }: ExpensesSummaryProps) {
  const thisMonth = monthKey(viewDay) === monthKey(today);
  const monthLabel = formatDate(monthWindow(viewDay).start, { day: undefined, month: 'long' });
  const money = (cents: number) => formatMoney(cents, summary.currency);
  const payers = Object.entries(summary.byMember).filter(([, cents]) => cents > 0);

  return (
    <Card>
      <View style={styles.monthRow}>
        <IconButton icon="chevron-left" accessibilityLabel={S.budget.previousMonth} background="none" color="textSecondary" onPress={() => onMonth(-1)} />
        <ThemedText type="bodySemiBold" accessibilityRole="header">
          {thisMonth ? `${S.budget.thisMonth} · ${monthLabel}` : monthLabel}
        </ThemedText>
        <IconButton icon="chevron-right" accessibilityLabel={S.budget.nextMonth} background="none" color="textSecondary" disabled={thisMonth} onPress={() => onMonth(1)} />
      </View>
      <ThemedText type="overline" themeColor="textSecondary">
        {E.spent.toUpperCase()}
      </ThemedText>
      <ThemedText type="figure" selectable>
        {money(summary.totalCents)}
      </ThemedText>
      {summary.others.length > 0 && (
        <ThemedText type="caption" themeColor="textSecondary">
          {E.alsoSpent(summary.others.map((other) => formatMoney(other.cents, other.currency)).join(', '))}
        </ThemedText>
      )}
      {summary.byCategory.length > 0 && (
        <View style={styles.block}>
          <ThemedText type="label" themeColor="textSecondary">
            {E.byCategory}
          </ThemedText>
          {summary.byCategory.map(({ category, cents }) => {
            const label = category === 'none' ? E.uncategorized : S.categories[category];
            const percent = sharePercent(cents, summary.totalCents);
            return (
              <View key={category} style={styles.bar}>
                <View style={styles.barLabel}>
                  <ThemedText type="secondary">{label}</ThemedText>
                  <ThemedText type="secondarySemiBold" tabular>
                    {money(cents)}
                  </ThemedText>
                </View>
                <ProgressBar fraction={summary.totalCents > 0 ? cents / summary.totalCents : 0} accessibilityLabel={`${label}, ${percent}%`} />
              </View>
            );
          })}
        </View>
      )}
      {payers.length > 1 && (
        <View style={styles.block}>
          <ThemedText type="label" themeColor="textSecondary">
            {S.budget.whoPaid}
          </ThemedText>
          {payers.map(([memberId, cents]) => (
            <View key={memberId} style={styles.barLabel}>
              <ThemedText type="secondary">{nameOf(memberId) ?? S.budget.noPayer}</ThemedText>
              <ThemedText type="secondarySemiBold" tabular>
                {`${money(cents)} · ${sharePercent(cents, summary.totalCents)}%`}
              </ThemedText>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  block: { gap: Spacing.two, marginTop: Spacing.three },
  bar: { gap: Spacing.one },
  barLabel: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
});
