import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { SplitColumns } from '@/components/split-columns';
import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing, WideContentMaxWidth } from '@/constants/theme';
import { useTwoUp } from '@/hooks/use-two-up';
import { localDay } from '@/lib/dates';
import { isPrivate } from '@/lib/sharing';
import { phoneCurrency } from '@/features/plans/lib/phone-currency';
import { headerActionOptions } from '@/features/notes';
import { PlusLock } from '@/features/subscription';

import { useAddMoney, useMoney, useMoneyPeople } from '../hooks/use-money';
import { budgetsById, expenseCurrency, monthChange, summarizeExpenses } from '../lib/expenses';
import { budgetStatus, monthWindow, orderBudgets, savingsStatus, shiftMonth } from '../lib/money-math';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';
import { BudgetCard } from './budget-card';
import { ExpenseRow } from './expense-row';
import { MoneyHero } from './money-hero';
import { SavingsCard } from './savings-card';

const S = MONEY_STRINGS;
/** Expenses shown on the Money home; the rest are on the Expenses page. */
const RECENT = 5;

/**
 * The Money home (redesigned 2026-11-23, owner: "improve the UI and UX here"): the month's spending first (a hero card with
 * the total, the change from last month, where it went and who paid, and Add expense), the recent expenses, then budgets
 * as rings and savings goals. No intro paragraph; one round + per section, and the header + for everything.
 */
export function MoneyScreen() {
  const router = useRouter();
  const money = useMoney();
  const { addBudget, addSavings, budgetLocked, savingsLocked } = useAddMoney();
  const [adding, setAdding] = useState(false);
  const twoUp = useTwoUp();
  const people = useMoneyPeople();
  const today = localDay(new Date());
  const [viewDay, setViewDay] = useState(today);
  // Logging an expense is free for everyone; only budgets and savings accounts have Free's room.
  const addExpense = () => router.push(moneyRoutes.newExpense());

  const header = <Stack.Screen options={{ title: S.title, ...headerActionOptions({ icon: 'plus', tint: 'primary', accessibilityLabel: S.add, onPress: () => setAdding(true) }) }} />;
  const sheet = (
    <ActionSheet
      visible={adding}
      title={S.add}
      options={[
        { label: S.expenses.add, icon: 'wallet', onPress: addExpense },
        { label: S.periods.monthly, icon: 'calendar-days', onPress: () => addBudget('monthly') },
        { label: S.periods.trip, icon: 'plane', onPress: () => addBudget('trip') },
        { label: S.addSavings, icon: 'piggy-bank', onPress: addSavings },
      ]}
      onClose={() => setAdding(false)}
    />
  );

  if (money.isPending) return <>{header}<LoadingState /></>;
  if (money.isError) {
    return (
      <>
        {header}
        <ErrorState message={S.errorBody} onRetry={() => void money.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );
  }

  const { budgets, entries, accounts, savings } = money.data;

  if (budgets.length === 0 && accounts.length === 0 && entries.length === 0) {
    return (
      <>
        {header}
        <Screen contentStyle={styles.fill}>
          <EmptyState
            illustration={<Evy pose="date-plans" size={150} />}
            title={S.empty.title}
            message={S.empty.body}
            action={
              <View style={styles.actions}>
                <Button title={S.expenses.add} icon="plus" onPress={addExpense} />
                <Button title={S.empty.budget} variant="secondary" icon="wallet" onPress={() => addBudget('monthly')} />
                <Button title={S.empty.savings} variant="secondary" icon="piggy-bank" onPress={addSavings} />
              </View>
            }
          />
        </Screen>
        {sheet}
      </>
    );
  }

  // One small round + per section, the same everywhere (the header + offers all of them at once).
  const addButton = (label: string, onPress: () => void) => <IconButton icon="plus" accessibilityLabel={label} onPress={onPress} />;

  const budgetsSection = (
    <Section title={S.budgetsTitle} trailing={<PlusLock locked={budgetLocked}>{addButton(S.addBudgetLabel, () => addBudget())}</PlusLock>}>
      {budgets.length === 0 ? (
        <Card>
          <View style={styles.nothing}>
            <ThemedText type="cardTitle">{S.emptyBudgets.title}</ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary">
              {S.emptyBudgets.body}
            </ThemedText>
            <Button title={S.emptyBudgets.action} variant="secondary" size="small" icon="wallet" onPress={() => addBudget()} style={styles.start} />
          </View>
        </Card>
      ) : (
        <View style={styles.cards}>
          {orderBudgets(budgets, today).map((budget) => (
            <BudgetCard key={budget.id} budget={budget} status={budgetStatus(budget, entries, today)} today={today} onPress={() => router.push(moneyRoutes.budget(budget.id))} />
          ))}
        </View>
      )}
    </Section>
  );

  const preferred = phoneCurrency();
  const summary = summarizeExpenses(entries, budgets, monthWindow(viewDay), preferred);
  const previous = summarizeExpenses(entries, budgets, monthWindow(shiftMonth(viewDay, -1)), summary.currency);
  const change = summary.totalCents > 0 ? monthChange(summary, previous) : null;
  const map = budgetsById(budgets);
  const names = { me: S.expense.me, partner: S.partnerFallback };
  const recent = summary.entries.slice(0, RECENT);
  const payers = people.linked
    ? Object.entries(summary.byMember)
        .filter(([id, cents]) => id !== '' && cents > 0)
        .map(([id, cents]) => ({ id, cents, name: people.nameOf(id, names) ?? S.budget.noPayer }))
    : null;

  const hero = <MoneyHero summary={summary} change={change} viewDay={viewDay} today={today} onMonth={(step) => setViewDay(shiftMonth(viewDay, step))} payers={payers} onAdd={addExpense} />;

  const recentSection = (
    <Section
      title={S.recentTitle}
      actionLabel={summary.entries.length > RECENT ? S.expenses.seeAll(summary.entries.length) : undefined}
      onAction={summary.entries.length > RECENT ? () => router.push(moneyRoutes.expenses) : undefined}
      trailing={addButton(S.addExpenseLabel, addExpense)}>
      {recent.length === 0 ? (
        <Card>
          <View style={styles.quiet}>
            <Evy pose="thinking" size={72} />
            <ThemedText type="secondary" themeColor="textSecondary" style={styles.flex}>
              {S.expenses.empty.body}
            </ThemedText>
          </View>
        </Card>
      ) : (
        <SettingsGroup>
          {recent.map((entry) => {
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
      )}
    </Section>
  );

  const savingsSection = (
    <Section title={S.savingsTitle} trailing={<PlusLock locked={savingsLocked}>{addButton(S.addSavingsLabel, addSavings)}</PlusLock>}>
      {accounts.length === 0 ? (
        <Card>
          <View style={styles.nothing}>
            <ThemedText type="cardTitle">{S.emptySavings.title}</ThemedText>
            <ThemedText type="secondary" themeColor="textSecondary">
              {S.emptySavings.body}
            </ThemedText>
            <Button title={S.emptySavings.action} variant="secondary" size="small" icon="piggy-bank" onPress={addSavings} style={styles.start} />
          </View>
        </Card>
      ) : (
        <View style={styles.cards}>
          {accounts.map((account) => (
            <SavingsCard key={account.id} account={account} status={savingsStatus(account, savings)} onPress={() => router.push(moneyRoutes.savings(account.id))} />
          ))}
        </View>
      )}
    </Section>
  );

  return (
    <>
      {header}
      <Screen contentStyle={twoUp ? styles.wide : undefined}>
        {twoUp ? (
          <SplitColumns gap={Spacing.four} columnStyle={styles.column} left={<>{hero}{recentSection}</>} right={<>{budgetsSection}{savingsSection}</>} />
        ) : (
          <>
            {hero}
            {recentSection}
            {budgetsSection}
            {savingsSection}
          </>
        )}
      </Screen>
      {sheet}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  wide: { maxWidth: WideContentMaxWidth },
  column: { gap: Spacing.four },
  cards: { gap: Spacing.three },
  actions: { gap: Spacing.two, alignSelf: 'stretch' },
  nothing: { gap: Spacing.one },
  quiet: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1 },
  start: { alignSelf: 'flex-start', marginTop: Spacing.two },
});
