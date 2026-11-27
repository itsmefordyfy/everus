import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { SplitColumns } from '@/components/split-columns';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { ListRow } from '@/components/ui/list-row';
import { Notice } from '@/components/ui/notice';
import { PrivateBadge } from '@/components/ui/private-badge';
import { ProgressBar } from '@/components/ui/progress-bar';
import { LoadMore } from '@/components/ui/load-more';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState, NotFoundState } from '@/components/ui/state-view';
import { Spacing, WideContentMaxWidth } from '@/constants/theme';
import type { BudgetRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { useCouple } from '@/features/couple';
import { headerActionOptions } from '@/features/notes';
import { usePlan } from '@/features/plans/hooks/use-plans';
import { formatMoney } from '@/features/plans/lib/money';
import { usePagedList } from '@/hooks/use-paged-list';
import { useTwoUp } from '@/hooks/use-two-up';
import { formatDate } from '@/lib/calendar';
import { localDay } from '@/lib/dates';
import { isPrivate } from '@/lib/sharing';

import { deleteBudget } from '../api/money';
import { useBudget, useBudgetEntries, useMoneyPeople } from '../hooks/use-money';
import { isBudgetCategory } from '../lib/forms';
import { budgetStatus, monthKey, monthWindow, perDayCents, shiftMonth, sharePercent, tripState } from '../lib/money-math';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';
import { budgetSubtitle, LEVEL_INK, LEVEL_TINT } from './budget-card';
import { CATEGORY_ICONS } from './money-look';

const S = MONEY_STRINGS;

export type BudgetDetailScreenProps = { id: string };

/** One budget: what's spent and left, who paid, every entry, and the way to add more. */
export function BudgetDetailScreen({ id }: BudgetDetailScreenProps) {
  const budget = useBudget(id);
  const entries = useBudgetEntries(id);
  if (budget.isPending || entries.isPending) return <LoadingState />;
  if (budget.isError || entries.isError) {
    return <ErrorState message={S.errorBody} onRetry={() => void (budget.isError ? budget.refetch() : entries.refetch())} illustration={<Evy pose="sorry" size={120} />} />;
  }
  if (!budget.data) return <NotFoundState icon="wallet" title={S.budget.notFound} message={S.budget.notFoundBody} />;
  return <BudgetDetail budget={budget.data} entries={entries.data} />;
}

function BudgetDetail({ budget, entries }: { budget: BudgetRow; entries: ReturnType<typeof useBudgetEntries>['data'] & object }) {
  const router = useRouter();
  const people = useMoneyPeople();
  const couple = useCouple();
  const twoUp = useTwoUp();
  const today = localDay(new Date());
  // The month being looked at (a monthly budget only); a trip has one window.
  const [viewDay, setViewDay] = useState(today);
  const [removing, setRemoving] = useState(false);
  const plan = usePlan(budget.plan_id ?? '');
  const remove = useDbMutation(async () => deleteBudget(budget.id));

  const status = budgetStatus(budget, entries, today, viewDay);
  const money = (cents: number) => formatMoney(Math.abs(cents), budget.currency);
  const percent = Math.round(status.fraction * 100);
  // A long spending list is drawn a page at a time.
  const page = usePagedList(status.entries);
  const monthly = budget.period === 'monthly';
  const thisMonth = monthKey(viewDay) === monthKey(today);
  const perDay = perDayCents(status);
  const trip = !monthly ? tripState(status.window, today) : null;
  const shares = Object.entries(status.byMember)
    .filter(([, cents]) => cents > 0)
    .sort((a, b) => b[1] - a[1]);
  const showShares = shares.length > 1 || (shares.length === 1 && people.linked);
  const shared = !isPrivate(budget);

  const leftLine = status.remainingCents >= 0 ? S.budget.left(money(status.remainingCents)) : S.budget.over(money(status.remainingCents));
  const monthLabel = formatDate(monthWindow(viewDay).start, { day: undefined, month: 'long' });

  const summary = (
    <Card>
      {monthly && (
        <View style={styles.monthRow}>
          <IconButton icon="chevron-left" accessibilityLabel={S.budget.previousMonth} background="none" color="textSecondary" onPress={() => setViewDay(shiftMonth(viewDay, -1))} />
          <ThemedText type="bodySemiBold" accessibilityRole="header">
            {thisMonth ? `${S.budget.thisMonth} · ${monthLabel}` : monthLabel}
          </ThemedText>
          <IconButton icon="chevron-right" accessibilityLabel={S.budget.nextMonth} background="none" color="textSecondary" disabled={thisMonth} onPress={() => setViewDay(shiftMonth(viewDay, 1))} />
        </View>
      )}
      <ThemedText type="overline" themeColor="textSecondary">
        {(status.remainingCents >= 0 ? S.budget.remaining : S.budget.level.over).toUpperCase()}
      </ThemedText>
      <ThemedText type="figure" selectable themeColor={LEVEL_INK[status.level]} accessibilityLabel={leftLine}>
        {money(status.remainingCents)}
      </ThemedText>
      <View style={styles.bar}>
        <ProgressBar fraction={status.fraction} tint={LEVEL_TINT[status.level]} accessibilityLabel={S.budget.progress(percent)} />
      </View>
      <View style={styles.numbers}>
        <View style={styles.number}>
          <ThemedText type="caption" themeColor="textSecondary">
            {S.budget.spent}
          </ThemedText>
          <ThemedText type="bodySemiBold" tabular selectable>
            {money(status.spentCents)}
          </ThemedText>
        </View>
        <View style={styles.number}>
          <ThemedText type="caption" themeColor="textSecondary">
            {S.budget.budgeted}
          </ThemedText>
          <ThemedText type="bodySemiBold" tabular selectable>
            {money(status.amountCents)}
          </ThemedText>
        </View>
        <View style={styles.number}>
          <ThemedText type="caption" themeColor={LEVEL_INK[status.level]}>
            {S.budget.level[status.level]}
          </ThemedText>
          <ThemedText type="bodySemiBold" tabular>
            {`${percent}%`}
          </ThemedText>
        </View>
      </View>
      {status.daysLeft > 0 && (
        <ThemedText type="secondary" themeColor="textSecondary" style={styles.days}>
          {[S.budget.daysLeft(status.daysLeft), perDay !== null ? S.budget.perDay(formatMoney(perDay, budget.currency)) : null].filter(Boolean).join(' · ')}
        </ThemedText>
      )}
    </Card>
  );

  const paid = showShares ? (
    <Section title={S.budget.whoPaid}>
      <SettingsGroup>
        {shares.map(([memberId, cents]) => (
          <ListRow
            key={memberId || 'none'}
            icon="users-round"
            title={people.nameOf(memberId, { me: S.expense.me, partner: couple.partner?.name ?? S.partnerFallback }) ?? S.budget.noPayer}
            subtitle={`${sharePercent(cents, status.spentCents)}%`}
            trailing={
              <ThemedText type="secondarySemiBold" tabular>
                {money(cents)}
              </ThemedText>
            }
          />
        ))}
      </SettingsGroup>
    </Section>
  ) : null;

  const list = (
    <Section title={S.budget.entries}>
      {status.entries.length === 0 ? (
        <EmptyState illustration={<Evy pose="thinking" size={110} />} title={S.budget.noEntries.title} message={S.budget.noEntries.body} />
      ) : (
        <>
          <SettingsGroup>
            {page.shown.map((entry) => {
              const who = people.nameOf(entry.paid_by, { me: S.expense.me, partner: couple.partner?.name ?? S.partnerFallback });
              const category = isBudgetCategory(entry.category) ? entry.category : null;
              return (
                <ListRow
                  key={entry.id}
                  icon={category ? CATEGORY_ICONS[category] : 'wallet'}
                  title={entry.note || (category ? S.categories[category] : S.expense.newTitle)}
                  subtitle={[formatDate(entry.spent_on), who].filter(Boolean).join(' · ')}
                  trailing={
                    <ThemedText type="secondarySemiBold" tabular>
                      {money(entry.amount_cents)}
                    </ThemedText>
                  }
                  onPress={() => router.push(moneyRoutes.editExpense(budget.id, entry.id))}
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
      <Stack.Screen options={{ title: '', ...headerActionOptions({ icon: 'pencil', accessibilityLabel: S.budget.edit, onPress: () => router.push(moneyRoutes.editBudget(budget.id)) }) }} />
      <Screen onEndReached={page.more} contentStyle={twoUp ? styles.wide : undefined} footer={<Button title={S.budget.addExpense} icon="plus" onPress={() => router.push(moneyRoutes.newExpense(budget.id))} />}>
        <View style={styles.hero}>
          <ThemedText type="overline" themeColor="primary">
            {(trip ? `${S.periodShort.trip} · ${S.tripState[trip]}` : S.periodShort.monthly).toUpperCase()}
          </ThemedText>
          <ThemedText type="largeTitle" accessibilityRole="header" selectable>
            {budget.name}
          </ThemedText>
          <ThemedText type="secondary" themeColor="textSecondary">
            {budgetSubtitle(budget, status)}
          </ThemedText>
          {!shared && <PrivateBadge />}
        </View>

        {remove.isError && <Notice tone="danger" message={S.errorBody} />}

        {plan.data && (
          <ListRow icon="plane" title={plan.data.title} subtitle={S.budget.linkedPlan} onPress={() => router.push(`/plan/${plan.data?.id}`)} />
        )}

        {twoUp ? (
          <SplitColumns gap={Spacing.four} columnStyle={styles.column} left={<>{summary}{paid}</>} right={list} />
        ) : (
          <>
            {summary}
            {paid}
            {list}
          </>
        )}

        <Button title={S.budget.delete} variant="outline" icon="trash-2" onPress={() => setRemoving(true)} style={styles.delete} />
      </Screen>

      <ConfirmationDialog
        visible={removing}
        title={S.budget.deleteTitle}
        message={shared && people.linked ? S.budget.deleteBody(entries.length) : S.budget.deleteBodyPrivate(entries.length)}
        confirmLabel={S.budget.deleteConfirm}
        cancelLabel={S.budget.keep}
        destructive
        busy={remove.isPending}
        onCancel={() => setRemoving(false)}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => router.replace(moneyRoutes.home), onSettled: () => setRemoving(false) })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  hero: { gap: Spacing.one },
  wide: { maxWidth: WideContentMaxWidth },
  column: { gap: Spacing.four },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.two },
  bar: { marginVertical: Spacing.three },
  numbers: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  number: { gap: Spacing.half },
  days: { marginTop: Spacing.three },
  delete: { alignSelf: 'flex-start', marginTop: Spacing.two },
});
