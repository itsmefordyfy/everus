import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { getDb } from '@/db/init';
import { useNow } from '@/features/notes';
import { useRequirePlus } from '@/features/subscription';
import { useToday } from '@/hooks/use-today';
import { localDay } from '@/lib/dates';
import { tapFeedback } from '@/lib/haptics';

import { finishVisit } from '../api/distance';
import { useDistance } from '../hooks/use-distance';
import { useVisitPlans } from '../hooks/use-visit-plans';
import { daysApart, journeyFraction, visitCountdown } from '../lib/visit';
import { nextVisitFrom, routeText } from '../lib/visit-plans';
import { distanceRoutes } from '../routes';
import { NextVisitCard } from './next-visit-card';
import { TwoClocksCard } from './two-clocks-card';

const NEW_PLAN = '/plan/new' as Href;

/**
 * What Home adds for a couple who live apart (the "We're apart" switch on Us → Long distance): the countdown to the next
 * time together, both clocks, and the one-tap "thinking of you". Nothing at all while the switch is off.
 */
export function DistanceSection() {
  const distance = useDistance();
  const plans = useVisitPlans();
  const gate = useRequirePlus();
  const today = localDay(useToday());
  // The clocks move by the minute; the countdown by the day.
  const now = useNow(30_000);
  if (distance.loading || distance.error || !distance.apart) return null;

  // The date set on Long distance (free) counts down while it is ahead; otherwise the earliest visit in the planner (EverUs Pro)
  // stands in for it. A couple whose Pro lapsed keeps their saved visits, so they still count.
  const list = plans.data ?? [];
  const next = nextVisitFrom(list, distance.nextVisit, today);
  const fromPlanner = next?.from === 'planner';
  const plan = fromPlanner ? list.find((item) => item.id === next.planId) : undefined;
  const countdown = visitCountdown(next?.day ?? null, today);
  const note = fromPlanner ? ((plan ? routeText(plan) : null) ?? plan?.note?.trim() ?? null) : distance.note;
  const open = () => {
    tapFeedback();
    router.push(fromPlanner ? distanceRoutes.planner : distanceRoutes.settings);
  };
  const finish = () => {
    tapFeedback();
    // A planner visit is ended by removing or editing it there; only the free date turns into "the last time together".
    if (fromPlanner) {
      router.push(distanceRoutes.planner);
      return;
    }
    void finishVisit(getDb()).finally(() => router.push(distanceRoutes.settings));
  };
  // Pro opens the planner to plan the visit; Free keeps the date plan it always had.
  const planIt = () => (gate.allowed('visit_planner') ? router.push(distanceRoutes.planner) : router.push(NEW_PLAN));
  return (
    <View style={styles.section}>
      <NextVisitCard
        countdown={countdown}
        nextVisit={next?.day ?? null}
        note={note}
        daysApart={daysApart(distance.apartSince, today)}
        fraction={journeyFraction(distance.apartSince, next?.day ?? null, today)}
        onSetDay={open}
        onFinish={finish}
        onPlan={planIt}
      />
      <TwoClocksCard me={distance.me} partner={distance.partner} linked={distance.linked} now={now} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
  },
});
