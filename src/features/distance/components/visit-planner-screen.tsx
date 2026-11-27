import { Stack, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Evy } from '@/components/evy';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section-header';
import { ErrorState, LoadingState } from '@/components/ui/state-view';
import { Spacing } from '@/constants/theme';
import { useMyMemberId } from '@/features/couple';
import { formatMoney } from '@/features/plans';
import { useRequirePlus } from '@/features/subscription';
import { useToday } from '@/hooks/use-today';
import { localDay } from '@/lib/dates';

import { useDistance } from '../hooks/use-distance';
import { useVisitPlans } from '../hooks/use-visit-plans';
import { costTotals, pastVisits, upcomingVisits } from '../lib/visit-plans';
import { distanceRoutes } from '../routes';
import { DISTANCE_STRINGS } from '../strings';
import { VisitPlanCard } from './visit-plan-card';

const S = DISTANCE_STRINGS.planner;

/**
 * The Visit planner (EverUs Pro): the visits the two of you plan together, coming up and past, with the flight notes and an
 * estimated cost on each. Reading, editing and removing a saved visit is never locked (a plan that lapses keeps its visits);
 * only planning a new one is, and the lock opens the paywall.
 */
export function VisitPlannerScreen() {
  const router = useRouter();
  const plans = useVisitPlans();
  const distance = useDistance();
  const me = useMyMemberId();
  const gate = useRequirePlus();
  const today = localDay(useToday());
  const header = <Stack.Screen options={{ title: S.title }} />;

  if (plans.isPending)
    return (
      <>
        {header}
        <LoadingState />
      </>
    );
  if (plans.isError)
    return (
      <>
        {header}
        <ErrorState message={S.errorBody} onRetry={() => void plans.refetch()} illustration={<Evy pose="sorry" size={120} />} />
      </>
    );

  const all = plans.data;
  const upcoming = upcomingVisits(all, today);
  const past = pastVisits(all, today);
  const locked = gate.locked('visit_planner');
  const add = () => gate.requirePlus('visit_planner', () => router.push(distanceRoutes.newVisit()));
  const open = (id: string) => router.push(distanceRoutes.editVisit(id));
  const addButton = <Button title={S.add} icon="plus" locked={locked} onPress={add} />;

  if (all.length === 0) {
    return (
      <>
        {header}
        <Screen contentStyle={styles.emptyScreen}>
          {locked ? (
            <EmptyState icon="plane" title={S.locked.title} message={S.locked.message} action={<Button title={S.locked.action} icon="lock" onPress={add} />} />
          ) : (
            <EmptyState illustration={<Evy pose="thinking" size={130} />} title={S.empty.title} message={S.empty.message} action={<Button title={S.empty.action} icon="plus" onPress={add} />} />
          )}
        </Screen>
      </>
    );
  }

  const totals = costTotals(upcoming);
  return (
    <>
      {header}
      <Screen footer={addButton}>
        <View style={styles.content}>
          {upcoming.length > 0 && (
            <Card tone="primarySoft" shape="hero" style={styles.summary}>
              <ThemedText type="title">{S.summary(upcoming.length)}</ThemedText>
              {totals.length > 0 && (
                <View style={styles.totals}>
                  <ThemedText type="overline" themeColor="textSecondary">
                    {S.totalLabel.toUpperCase()}
                  </ThemedText>
                  {totals.map((total) => (
                    <ThemedText key={total.currency} type="figureSmall" selectable tabular>
                      {formatMoney(total.cents, total.currency)}
                    </ThemedText>
                  ))}
                </View>
              )}
              <ThemedText type="caption" themeColor="textSecondary">
                {S.countdownNote}
              </ThemedText>
            </Card>
          )}

          {upcoming.length > 0 && (
            <View style={styles.group}>
              <SectionHeader title={S.upcoming} />
              {upcoming.map((plan) => (
                <VisitPlanCard key={plan.id} plan={plan} me={me} partnerName={distance.partner.name} today={today} onPress={() => open(plan.id)} />
              ))}
            </View>
          )}

          {past.length > 0 && (
            <View style={styles.group}>
              <SectionHeader title={S.past} />
              {past.map((plan) => (
                <VisitPlanCard key={plan.id} plan={plan} me={me} partnerName={distance.partner.name} today={today} past onPress={() => open(plan.id)} />
              ))}
            </View>
          )}
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  emptyScreen: {
    flexGrow: 1,
  },
  content: {
    gap: Spacing.four,
  },
  summary: {
    gap: Spacing.two,
  },
  totals: {
    gap: Spacing.one,
  },
  group: {
    gap: Spacing.three,
  },
});
