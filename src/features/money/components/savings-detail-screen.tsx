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
import type { SavingsAccountRow, SavingsEntryRow } from '@/db/schema';
import { useDbMutation } from '@/db/use-db-mutation';
import { useCouple } from '@/features/couple';
import { headerActionOptions } from '@/features/notes';
import { formatMoney } from '@/features/plans/lib/money';
import { usePagedList } from '@/hooks/use-paged-list';
import { useTwoUp } from '@/hooks/use-two-up';
import { formatDate } from '@/lib/calendar';
import { localDay } from '@/lib/dates';
import { isPrivate } from '@/lib/sharing';

import { deleteSavings } from '../api/money';
import { useMoneyPeople, useSavingsAccount, useSavingsEntries } from '../hooks/use-money';
import { neededPerMonthCents, savingsStatus } from '../lib/money-math';
import { moneyRoutes } from '../routes';
import { MONEY_STRINGS } from '../strings';

const S = MONEY_STRINGS;
const V = S.savings;

export type SavingsDetailScreenProps = { id: string };

/** One savings account: what's saved and how far to the target, who put in what, every deposit and withdrawal. */
export function SavingsDetailScreen({ id }: SavingsDetailScreenProps) {
  const account = useSavingsAccount(id);
  const entries = useSavingsEntries(id);
  if (account.isPending || entries.isPending) return <LoadingState />;
  if (account.isError || entries.isError) {
    return <ErrorState message={S.errorBody} onRetry={() => void (account.isError ? account.refetch() : entries.refetch())} illustration={<Evy pose="sorry" size={120} />} />;
  }
  if (!account.data) return <NotFoundState icon="piggy-bank" title={V.notFound} message={V.notFoundBody} />;
  return <SavingsDetail account={account.data} entries={entries.data} />;
}

function SavingsDetail({ account, entries }: { account: SavingsAccountRow; entries: SavingsEntryRow[] }) {
  const router = useRouter();
  const people = useMoneyPeople();
  const couple = useCouple();
  const twoUp = useTwoUp();
  const [removing, setRemoving] = useState(false);
  const remove = useDbMutation(async () => deleteSavings(account.id));
  const today = localDay(new Date());

  const status = savingsStatus(account, entries);
  const money = (cents: number) => formatMoney(cents, account.currency);
  const percent = Math.round((status.fraction ?? 0) * 100);
  const needed = neededPerMonthCents(account, status, today);
  const names = { me: S.expense.me, partner: couple.partner?.name ?? S.partnerFallback };
  const contributors = Object.entries(status.byMember).filter(([, cents]) => cents !== 0);
  const showWho = contributors.length > 1 || (contributors.length === 1 && people.linked);
  const shared = !isPrivate(account);
  // A long history is drawn a page at a time.
  const page = usePagedList(entries);

  const summary = (
    <Card>
      <ThemedText type="overline" themeColor="textSecondary">
        {V.balance.toUpperCase()}
      </ThemedText>
      <ThemedText type="figure" selectable tabular accessibilityLabel={`${V.balance} ${money(status.balanceCents)}`}>
        {money(status.balanceCents)}
      </ThemedText>
      {status.targetCents !== null ? (
        <>
            <ThemedText type="secondary" themeColor={status.reached ? 'statusOk' : 'textSecondary'} style={styles.line}>
              {status.reached ? V.reached : [V.target(money(status.targetCents)), account.target_date ? V.targetDate(formatDate(account.target_date)) : null].filter(Boolean).join(' ')}
            </ThemedText>
            <View style={styles.bar}>
              <ProgressBar fraction={status.fraction ?? 0} done={status.reached} accessibilityLabel={V.progress(percent)} />
            </View>
            {needed !== null && (
              <ThemedText type="secondary" themeColor="textSecondary">
                {V.needed(money(needed))}
              </ThemedText>
            )}
        </>
      ) : (
        <ThemedText type="secondary" themeColor="textSecondary" style={styles.line}>
          {V.noTarget}
        </ThemedText>
      )}
    </Card>
  );

  const who = showWho ? (
    <Section title={V.byPerson}>
      <SettingsGroup>
        {contributors
          .sort((a, b) => b[1] - a[1])
          .map(([memberId, cents]) => (
            <ListRow
              key={memberId || 'none'}
              icon="users-round"
              title={people.nameOf(memberId, names) ?? S.budget.noPayer}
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

  const history = (
    <Section title={V.history}>
      {entries.length === 0 ? (
        <EmptyState illustration={<Evy pose="bucket-list" size={110} />} title={V.noEntries.title} message={V.noEntries.body} />
      ) : (
        <>
          <SettingsGroup>
            {page.shown.map((entry) => {
              const name = people.nameOf(entry.made_by, names);
              const deposit = entry.kind === 'deposit';
              return (
                <ListRow
                  key={entry.id}
                  icon={deposit ? 'plus' : 'rotate-ccw'}
                  title={entry.note || (deposit ? V.deposit : V.withdrawal)}
                  subtitle={[formatDate(entry.made_on), name].filter(Boolean).join(' · ')}
                  trailing={
                    <ThemedText type="secondarySemiBold" themeColor={deposit ? 'statusOk' : 'text'} tabular>
                      {`${deposit ? '+' : '−'}${money(entry.amount_cents)}`}
                    </ThemedText>
                  }
                  onPress={() => router.push(moneyRoutes.editSavingsEntry(account.id, entry.id))}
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
      <Stack.Screen options={{ title: '', ...headerActionOptions({ icon: 'pencil', accessibilityLabel: V.edit, onPress: () => router.push(moneyRoutes.editSavings(account.id)) }) }} />
      <Screen
        onEndReached={page.more}
        contentStyle={twoUp ? styles.wide : undefined}
        footer={
          <View style={styles.footer}>
            <Button title={V.addWithdrawal} variant="secondary" icon="rotate-ccw" onPress={() => router.push(moneyRoutes.newSavingsEntry(account.id, 'withdrawal'))} style={styles.footerButton} />
            <Button title={V.addDeposit} icon="plus" onPress={() => router.push(moneyRoutes.newSavingsEntry(account.id, 'deposit'))} style={styles.footerButton} />
          </View>
        }>
        <View style={styles.hero}>
          <ThemedText type="overline" themeColor="primary">
            {S.savingsTitle.toUpperCase()}
          </ThemedText>
          <ThemedText type="largeTitle" accessibilityRole="header" selectable>
            {account.name}
          </ThemedText>
          {!shared && <PrivateBadge />}
        </View>

        {remove.isError && <Notice tone="danger" message={S.errorBody} />}

        {twoUp ? (
          <SplitColumns gap={Spacing.four} columnStyle={styles.column} left={<>{summary}{who}</>} right={history} />
        ) : (
          <>
            {summary}
            {who}
            {history}
          </>
        )}

        <Button title={V.delete} variant="outline" icon="trash-2" onPress={() => setRemoving(true)} style={styles.delete} />
      </Screen>

      <ConfirmationDialog
        visible={removing}
        title={V.deleteTitle}
        message={shared && people.linked ? V.deleteBody(entries.length) : V.deleteBodyPrivate(entries.length)}
        confirmLabel={V.deleteConfirm}
        cancelLabel={V.keep}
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
  line: { marginTop: Spacing.one },
  bar: { marginVertical: Spacing.three },
  footer: { flexDirection: 'row', gap: Spacing.two },
  footerButton: { flex: 1 },
  delete: { alignSelf: 'flex-start', marginTop: Spacing.two },
});
