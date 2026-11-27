import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { Radius, Spacing } from '@/constants/theme';
import { formatMoney } from '@/features/plans/lib/money';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/lib/calendar';

import { categorySlices, type ExpenseSummary, type MonthChange } from '../lib/expenses';
import { monthKey, monthWindow, sharePercent } from '../lib/money-math';
import { MONEY_STRINGS } from '../strings';
import { CATEGORY_TINTS } from './money-look';

const S = MONEY_STRINGS;
const H = S.hero;

export type MoneyHeroProps = {
  summary: ExpenseSummary;
  /** Against the month before, in the same currency; null when there's nothing to compare. */
  change: MonthChange | null;
  /** A day in the month shown. */
  viewDay: string;
  today: string;
  onMonth: (step: -1 | 1) => void;
  /** Who paid, by name, with each one's share; only when the phones are connected. */
  payers: { id: string; name: string; cents: number }[] | null;
  onAdd: () => void;
};

const BAR_HEIGHT = 10;
const DOT = 8;
const AVATAR = 24;

/**
 * The top of the Money home: one month of spending at a glance. A compact month stepper, the total in big figures, how it
 * compares with the month before, a stacked bar of where it went with a short legend, who paid, and the one main action.
 */
export function MoneyHero({ summary, change, viewDay, today, onMonth, payers, onAdd }: MoneyHeroProps) {
  const theme = useTheme();
  const thisMonth = monthKey(viewDay) === monthKey(today);
  const monthName = formatDate(monthWindow(viewDay).start, { day: undefined, year: undefined, month: 'long' });
  const monthLabel = formatDate(monthWindow(viewDay).start, { day: undefined, month: 'long' });
  const lastMonthName = formatDate(shiftDay(viewDay), { day: undefined, year: undefined, month: 'long' });
  const money = (cents: number) => formatMoney(cents, summary.currency);
  const slices = categorySlices(summary.byCategory, summary.totalCents);
  const labelOf = (category: (typeof slices)[number]['category']) => (category === 'rest' ? H.rest : category === 'none' ? S.expenses.uncategorized : S.categories[category]);
  const changeText = change ? (change.kind === 'same' ? H.same(lastMonthName) : change.kind === 'more' ? H.more(money(change.cents), lastMonthName) : H.less(money(change.cents), lastMonthName)) : null;

  return (
    <Card>
      <View style={styles.monthRow}>
        <IconButton icon="chevron-left" accessibilityLabel={S.budget.previousMonth} background="none" color="textSecondary" onPress={() => onMonth(-1)} />
        <ThemedText type="secondarySemiBold" themeColor="textSecondary" accessibilityRole="header">
          {monthLabel}
        </ThemedText>
        <IconButton icon="chevron-right" accessibilityLabel={S.budget.nextMonth} background="none" color="textSecondary" disabled={thisMonth} style={thisMonth ? styles.hidden : undefined} onPress={() => onMonth(1)} />
      </View>

      <View style={styles.total}>
        <ThemedText type="overline" themeColor="textSecondary">
          {(thisMonth ? H.spentThisMonth : H.spentIn(monthName)).toUpperCase()}
        </ThemedText>
        <ThemedText type="figure" selectable>
          {money(summary.totalCents)}
        </ThemedText>
        {changeText && (
          <ThemedText type="secondary" themeColor={change?.kind === 'more' ? 'statusWarn' : change?.kind === 'less' ? 'statusOk' : 'textSecondary'} tabular>
            {changeText}
          </ThemedText>
        )}
        {summary.others.length > 0 && (
          <ThemedText type="caption" themeColor="textSecondary">
            {S.expenses.alsoSpent(summary.others.map((other) => formatMoney(other.cents, other.currency)).join(', '))}
          </ThemedText>
        )}
        {summary.totalCents === 0 && summary.others.length === 0 && (
          <ThemedText type="secondary" themeColor="textSecondary">
            {H.nothing(monthName)}
          </ThemedText>
        )}
      </View>

      {slices.length > 0 && (
        <View style={styles.block}>
          {/* One bar, a slice per category; the legend under it names each, so color is never the only cue. */}
          <View style={[styles.bar, { backgroundColor: theme.backgroundSelected }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {slices.map((slice) => (
              <View key={slice.category} style={[styles.slice, { flex: slice.fraction, backgroundColor: theme[CATEGORY_TINTS[slice.category]] }]} />
            ))}
          </View>
          <View style={styles.legend}>
            {slices.map((slice) => (
              <View key={slice.category} style={styles.legendItem} accessible accessibilityLabel={`${labelOf(slice.category)}, ${money(slice.cents)}, ${sharePercent(slice.cents, summary.totalCents)}%`}>
                <View style={[styles.dot, { backgroundColor: theme[CATEGORY_TINTS[slice.category]] }]} />
                <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                  {labelOf(slice.category)}
                </ThemedText>
                <ThemedText type="caption" tabular>
                  {`${sharePercent(slice.cents, summary.totalCents)}%`}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>
      )}

      {payers && payers.length > 0 && (
        <View style={styles.payers}>
          {payers.map((payer) => (
            <View key={payer.id} style={[styles.payer, { backgroundColor: theme.backgroundSelected }]} accessible accessibilityLabel={H.paid(payer.name, money(payer.cents))}>
              <ProfileAvatar name={payer.name} size={AVATAR} accessibilityLabel="" />
              <View style={styles.payerText}>
                <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                  {payer.name}
                </ThemedText>
                <ThemedText type="secondarySemiBold" tabular numberOfLines={1}>
                  {money(payer.cents)}
                </ThemedText>
              </View>
            </View>
          ))}
        </View>
      )}

      <Button title={S.expenses.add} icon="plus" onPress={onAdd} style={styles.add} />
    </Card>
  );
}

/** A day in the month before `day`'s month (its name for "than October"). */
function shiftDay(day: string): string {
  const [y, m] = day.split('-').map(Number);
  const year = m === 1 ? y - 1 : y;
  const month = m === 1 ? 12 : m - 1;
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -Spacing.two, marginTop: -Spacing.two },
  hidden: { opacity: 0 },
  total: { gap: Spacing.one, marginTop: Spacing.one },
  block: { gap: Spacing.two, marginTop: Spacing.four },
  bar: { flexDirection: 'row', gap: Spacing.half, height: BAR_HEIGHT, borderRadius: BAR_HEIGHT / 2, overflow: 'hidden' },
  slice: { height: BAR_HEIGHT },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: Spacing.one },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  payers: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three },
  payer: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.two, paddingVertical: Spacing.two, borderRadius: Radius.small, borderCurve: 'continuous' },
  payerText: { flex: 1, gap: Spacing.half },
  add: { marginTop: Spacing.four },
});
