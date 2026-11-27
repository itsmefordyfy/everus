import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { GlassIconButton } from '@/components/ui/glass-icon-button';
import { ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { SplitColumns } from '@/components/split-columns';
import { Section } from '@/components/ui/section';
import { SettingsGroup } from '@/components/ui/settings-group';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing, WideContentMaxWidth } from '@/constants/theme';
import { useTwoUp } from '@/hooks/use-two-up';
import { useViewportSettling } from '@/hooks/use-viewport-settling';
import type { PlanKind, PlanRow } from '@/db/schema';
import { localDay } from '@/lib/dates';

import { MONEY_STRINGS, MoneyEntryCard, moneyRoutes } from '@/features/money';
import { usePeopleNames, usePlans, usePlanVotes } from '../hooks/use-plans';
import { phoneCurrency } from '../lib/phone-currency';
import { PlusLock, SUBSCRIPTION_STRINGS, useRequirePlus } from '@/features/subscription';

import { plusFeatureForKind } from '../lib/plus';
import { groupPlans, monthBudget, openCounts, PLAN_KINDS, toWrapUp, upNext } from '../lib/plans';
import { planRoutes } from '../routes';
import { PLANS_STRINGS } from '../strings';
import { BudgetCard } from './budget-card';
import { CalendarPreview } from './calendar-preview';
import { Collections } from './collections';
import { DatePlanCardView } from './date-plan-card';
import { KIND_ICONS } from './plan-look';
import { planSubtitle } from './plan-list-row';
import { UpcomingRow } from './upcoming-row';

const S = PLANS_STRINGS;

/** The Plans tab: what's up next, this month on the calendar, the month's budget, and the five collections. */
export function PlansScreen() {
  const router = useRouter();
  const plans = usePlans();
  const { votesFor } = usePlanVotes();
  const { partnerName } = usePeopleNames();
  const [collection, setCollection] = useState<PlanKind>('date_idea');
  const [adding, setAdding] = useState(false);
  const gate = useRequirePlus();
  // An iPad or the open iPhone Duo: what's coming up on the left, every collection on the right.
  const twoUp = useTwoUp();
  const settling = useViewportSettling();

  if (plans.isPending || settling) return <LoadingState />;
  if (plans.isError) return <ErrorState message={S.errorBody} onRetry={() => void plans.refetch()} illustration={<Evy pose="sorry" size={120} />} />;

  const all = plans.data;
  const now = new Date();
  const open = (plan: PlanRow) => router.push(planRoutes.plan(plan.id));
  // Travel and goals are Plus to add (the ones saved stay readable and editable); the calendar is Plus.
  const add = (kind: PlanKind) => {
    const feature = plusFeatureForKind(kind);
    if (feature) gate.requirePlus(feature, () => router.push(planRoutes.newPlan(kind)));
    else router.push(planRoutes.newPlan(kind));
  };
  const browseIdeas = () => router.push(planRoutes.ideas);
  const openCalendar = () => gate.requirePlus('calendar', () => router.push(planRoutes.calendar));
  const kindLocked = (kind: PlanKind) => {
    const feature = plusFeatureForKind(kind);
    return feature !== null && gate.locked(feature);
  };

  const upcoming = upNext(all, now);
  const wrapUp = toWrapUp(all, now);
  const month = localDay(now).slice(0, 7);
  const mainBudget = monthBudget(all, month, phoneCurrency());
  // A month budgeted only in another currency leads with that one rather than a zero.
  const budget = mainBudget.totalCents === 0 && mainBudget.otherCurrencies.length > 0 ? monthBudget(all, month, mainBudget.otherCurrencies[0].currency) : mainBudget;

  const [next, ...later] = upcoming;
  const comingUp = (
    <>
      {next ? (
        <Section title={S.upNext.title}>
          <View style={styles.cards}>
            <DatePlanCardView plan={next} votes={votesFor(next.id)} partnerName={partnerName} onPress={() => open(next)} />
            {later.length > 0 && (
              <SettingsGroup title={S.upNext.laterTitle}>
                {later.map((plan) => (
                  <UpcomingRow key={plan.id} plan={plan} votes={votesFor(plan.id)} onPress={() => open(plan)} />
                ))}
              </SettingsGroup>
            )}
          </View>
        </Section>
      ) : (
        <Card>
          <View style={styles.nothing}>
            <ThemedText type="section">{S.upNext.nothingTitle}</ThemedText>
            <ThemedText type="body" themeColor="textSecondary">
              {S.upNext.nothingBody}
            </ThemedText>
            <Button title={S.upNext.browseIdeas} variant="secondary" icon="lightbulb" onPress={browseIdeas} style={styles.start} />
          </View>
        </Card>
      )}

      {wrapUp.length > 0 && (
        <Section title={S.upNext.wrapUpTitle} subtitle={S.upNext.wrapUpBody(wrapUp.length)}>
          <SettingsGroup>
            {wrapUp.map((plan) => (
              <ListRow key={plan.id} icon={KIND_ICONS[plan.kind]} title={plan.title} subtitle={planSubtitle(plan, now)} onPress={() => open(plan)} />
            ))}
          </SettingsGroup>
        </Section>
      )}
    </>
  );
  const thisMonth = (
    <>
      <CalendarPreview onOpen={openCalendar} locked={gate.locked('calendar')} />
      {budget.count > 0 && <BudgetCard budget={budget} />}
      <MoneyEntryCard />
    </>
  );
  const collections = (
    <Collections
      collections={groupPlans(all)}
      counts={openCounts(all)}
      selected={collection}
      onSelect={setCollection}
      votesFor={votesFor}
      onOpen={open}
      onAdd={add}
      addLocked={kindLocked(collection)}
      onBrowseIdeas={browseIdeas}
    />
  );

  return (
    <Screen variant="tab" contentStyle={twoUp ? styles.wide : undefined}>
      <View style={styles.top}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <ThemedText type="overline" themeColor="textSecondary">
              {S.tab.overline.toUpperCase()}
            </ThemedText>
            <ThemedText type="largeTitle" accessibilityRole="header">
              {S.tab.title}
            </ThemedText>
          </View>
          <View style={styles.headerActions}>
            <PlusLock locked={gate.locked('calendar')}>
              <GlassIconButton icon="calendar-days" accessibilityLabel={S.tab.calendar} onPress={openCalendar} />
            </PlusLock>
            <GlassIconButton icon="wallet" accessibilityLabel={MONEY_STRINGS.title} onPress={() => router.push(moneyRoutes.home)} />
            <GlassIconButton icon="plus" tint="primary" accessibilityLabel={S.tab.add} onPress={() => setAdding(true)} />
          </View>
        </View>
        <ThemedText type="date" themeColor="textSecondary">
          {S.tab.subtitle}
        </ThemedText>
      </View>

      {all.length === 0 ? (
        <>
          <EmptyState
            illustration={<Evy pose="date-plans" size={150} />}
            title={S.empty.title}
            message={S.empty.body}
            action={
              <View style={styles.emptyActions}>
                <Button title={S.empty.browse} icon="lightbulb" onPress={browseIdeas} />
                <Button title={S.empty.add} variant="secondary" icon="plus" onPress={() => setAdding(true)} />
              </View>
            }
          />
          <CalendarPreview onOpen={openCalendar} locked={gate.locked('calendar')} />
        </>
      ) : twoUp ? (
        <SplitColumns
          gap={Spacing.four}
          columnStyle={styles.column}
          left={
            <>
              {comingUp}
              {thisMonth}
            </>
          }
          right={collections}
        />
      ) : (
        <>
          {comingUp}
          {thisMonth}
          {collections}
        </>
      )}

      <ActionSheet
        visible={adding}
        title={S.tab.add}
        options={[
          ...PLAN_KINDS.map((kind) => ({ label: kindLocked(kind) ? `${S.form.newTitle(kind)} · ${SUBSCRIPTION_STRINGS.tiers.plus}` : S.form.newTitle(kind), icon: kindLocked(kind) ? ('lock' as const) : KIND_ICONS[kind], onPress: () => add(kind) })),
          { label: S.tab.ideas, icon: 'lightbulb' as const, onPress: browseIdeas },
        ]}
        onClose={() => setAdding(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wide: {
    maxWidth: WideContentMaxWidth,
  },
  column: {
    gap: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.three,
  },
  headerText: {
    flex: 1,
    gap: Spacing.half,
  },
  top: {
    gap: Spacing.two,
  },
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingBottom: Spacing.one,
  },
  cards: {
    gap: Spacing.three,
  },
  nothing: {
    gap: Spacing.two,
  },
  start: {
    alignSelf: 'flex-start',
    marginTop: Spacing.one,
  },
  emptyActions: {
    gap: Spacing.two,
    alignSelf: 'stretch',
  },
});
