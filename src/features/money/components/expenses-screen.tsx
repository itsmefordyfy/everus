import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Evy } from '@/components/evy';
import { SplitColumns } from '@/components/split-columns';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadMore } from '@/components/ui/load-more';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing, WideContentMaxWidth } from '@/constants/theme';
import { phoneCurrency } from '@/features/plans/lib/phone-currency';
import { usePagedList } from '@/hooks/use-paged-list';
import { useTwoUp } from '@/hooks/use-two-up';
import { localDay } from '@/lib/dates';
import { isPrivate } from '@/lib/sharing';

import { useMoney, useMoneyPeople } from '../hooks/use-money';
import { budgetsById, expenseCurrency, summarizeExpenses } from '../lib/expenses';
import { monthWindow, shiftMonth } from '../lib/money-math';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';
import { ExpenseRow } from './expense-row';
import { ExpensesSummary } from './expenses-summary';

const S = MONEY_STRINGS;
const E = S.expenses;

/** Every expense of a month, in budgets or on their own: the summary, then the list a page at a time. */
export function ExpensesScreen() {
  const router = useRouter();
  const money = useMoney();
  const people = useMoneyPeople();
  const twoUp = useTwoUp();
  const today = localDay(new Date());
  const [viewDay, setViewDay] = useState(today);
  const preferred = phoneCurrency();
  const summary = money.data ? summarizeExpenses(money.data.entries, money.data.budgets, monthWindow(viewDay), preferred) : null;
  const page = usePagedList(summary?.entries ?? []);

  const header = <Stack.Screen options={{ title: E.title }} />;
  if (money.isPending || !summary) return <>{header}<LoadingState /></>;
  if (money.isError) return <>{header}<ErrorState message={S.errorBody} onRetry={() => void money.refetch()} illustration={<Evy pose="sorry" size={120} />} /></>;

  const map = budgetsById(money.data.budgets);
  const names = { me: S.expense.me, partner: S.partnerFallback };
  const add = () => router.push(moneyRoutes.newExpense());

  const overview = <ExpensesSummary summary={summary} viewDay={viewDay} today={today} onMonth={(step) => setViewDay(shiftMonth(viewDay, step))} nameOf={(id) => people.nameOf(id, names)} />;
  const list = (
    <Section title={E.recent}>
      {summary.entries.length === 0 ? (
        <EmptyState illustration={<Evy pose="thinking" size={110} />} title={E.empty.title} message={E.empty.body} />
      ) : (
        <>
          <SettingsGroup>
            {page.shown.map((entry) => {
              const budget = entry.budget_id ? (map.get(entry.budget_id) ?? null) : null;
              return (
                <ExpenseRow
                  key={entry.id}
                  entry={entry}
                  currency={expenseCurrency(entry, map, preferred)}
                  who={people.linked ? people.nameOf(entry.paid_by, names) : null}
                  budgetName={budget?.name ?? null}
                  private={budget ? isPrivate(budget) : isPrivate(entry)}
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

  return (
    <>
      {header}
      <Screen onEndReached={page.more} contentStyle={twoUp ? styles.wide : undefined} footer={<Button title={E.add} icon="plus" onPress={add} />}>
        {twoUp ? <SplitColumns gap={Spacing.four} columnStyle={styles.column} left={overview} right={list} /> : (
          <>
            {overview}
            {list}
          </>
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  wide: { maxWidth: WideContentMaxWidth },
  column: { gap: Spacing.four },
});
