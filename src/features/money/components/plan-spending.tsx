import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LoadMore } from '@/components/ui/load-more';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Section } from '@/components/ui/section';
import { SettingsGroup } from '@/components/ui/settings-group';
import { Spacing } from '@/constants/theme';
import { formatMoney } from '@/features/plans/lib/money';
import { usePagedList } from '@/hooks/use-paged-list';
import { isPrivate } from '@/lib/sharing';

import { useMoney, useMoneyPeople } from '../hooks/use-money';
import { budgetsById, expenseCurrency, planSpending } from '../lib/expenses';
import { budgetLevel } from '../lib/money-math';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';
import { LEVEL_INK, LEVEL_TINT } from './budget-card';
import { ExpenseRow } from './expense-row';

const S = MONEY_STRINGS;
const E = S.expenses;

export type PlanSpendingProps = {
  planId: string;
  /** The plan's own currency (its budget's), else the phone's. */
  currency: string;
  /** The plan's budget (`plans.budget_cents`), to show spent against it; null for none. */
  budgetCents: number | null;
};

/**
 * A date's or trip's "What you spent" (owner, 2026-11-23): the expenses tied to the plan (and to a trip budget linked to it),
 * the total against the plan's budget when it has one, the entries a page at a time, and Add an expense with the plan
 * linked. Reads the phone's own Money data; renders nothing while it loads.
 */
export function PlanSpending({ planId, currency, budgetCents }: PlanSpendingProps) {
  const router = useRouter();
  const money = useMoney();
  const people = useMoneyPeople();
  const result = money.data ? planSpending(money.data.entries, money.data.budgets, planId, currency) : null;
  const page = usePagedList(result?.entries ?? []);
  if (!money.data || !result) return null;

  const map = budgetsById(money.data.budgets);
  const names = { me: S.expense.me, partner: S.partnerFallback };
  const own = result.totals.find((total) => total.currency === currency)?.cents ?? 0;
  const others = result.totals.filter((total) => total.currency !== currency);
  const budget = budgetCents !== null && budgetCents > 0 ? budgetCents : null;
  const fraction = budget ? own / budget : 0;
  const level = budgetLevel(fraction);
  const money$ = (cents: number) => formatMoney(cents, currency);

  return (
    <Section title={E.planTitle}>
      <Card>
        <ThemedText type="figure" selectable>
          {budget ? E.planOf(money$(own), money$(budget)) : money$(own)}
        </ThemedText>
        {others.length > 0 && (
          <ThemedText type="caption" themeColor="textSecondary">
            {E.alsoSpent(others.map((other) => formatMoney(other.cents, other.currency)).join(', '))}
          </ThemedText>
        )}
        {budget && (
          <View style={styles.bar}>
            <ProgressBar fraction={Math.min(1, fraction)} tint={LEVEL_TINT[level]} accessibilityLabel={S.budget.progress(Math.round(fraction * 100))} />
            <ThemedText type="caption" themeColor={LEVEL_INK[level]}>
              {own <= budget ? E.planLeft(money$(budget - own)) : E.planOver(money$(own - budget))}
            </ThemedText>
          </View>
        )}
        {result.entries.length === 0 && (
          <ThemedText type="secondary" themeColor="textSecondary">
            {E.planEmpty}
          </ThemedText>
        )}
        <Button title={E.addForPlan} icon="plus" variant="secondary" onPress={() => router.push(moneyRoutes.newExpense(null, planId))} style={styles.add} />
      </Card>
      {result.entries.length > 0 && (
        <>
          <SettingsGroup>
            {page.shown.map((entry) => {
              const inBudget = entry.budget_id ? (map.get(entry.budget_id) ?? null) : null;
              return (
                <ExpenseRow
                  key={entry.id}
                  entry={entry}
                  currency={expenseCurrency(entry, map, currency)}
                  who={people.linked ? people.nameOf(entry.paid_by, names) : null}
                  budgetName={inBudget?.name ?? null}
                  private={inBudget ? isPrivate(inBudget) : isPrivate(entry)}
                  onPress={() => router.push(moneyRoutes.editExpense(entry.budget_id, entry.id))}
                />
              );
            })}
          </SettingsGroup>
          <LoadMore remaining={page.remaining} onPress={page.more} />
        </>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  bar: { gap: Spacing.one, marginTop: Spacing.two },
  add: { alignSelf: 'flex-start', marginTop: Spacing.three },
});
