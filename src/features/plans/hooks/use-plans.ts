import { queryKeys } from '@/db/query-keys';
import { useDbQuery } from '@/db/use-db-query';
import { useCouple, useMyMemberId } from '@/features/couple';
import { localDay } from '@/lib/dates';

import { getPlan, listPeople, listPlans, listVotes, readCalendarSources } from '../api/plans';
import { upNext } from '../lib/plans';
import { NO_VOTES, votesByPlan, type PlanVotes } from '../lib/votes';

/** Every live plan, newest first. */
export function usePlans() {
  return useDbQuery(queryKeys.plans(), (db) => listPlans(db));
}

export function usePlan(id: string) {
  return useDbQuery(queryKeys.plan(id), (db) => getPlan(db, id));
}

/** The next planned dates (Home shows these too). */
export function useUpcomingPlans(limit = 3) {
  const today = localDay(new Date());
  return useDbQuery(queryKeys.upcomingPlans(today), (db) => listPlans(db), { select: (plans) => upNext(plans, new Date(), limit) });
}

/** Every plan's two votes, read once for all the cards on a screen. */
export function usePlanVotes() {
  const myId = useMyMemberId();
  const query = useDbQuery(queryKeys.table('plan_votes', 'all'), (db) => listVotes(db));
  const byPlan = query.data ? votesByPlan(query.data, myId) : null;
  return {
    ...query,
    votesFor: (planId: string): PlanVotes => byPlan?.get(planId) ?? NO_VOTES,
    myId,
  };
}

/** The two names to show: mine from my `people` row, the partner's from theirs (or the couple's record of them). */
export function usePeopleNames() {
  const myId = useMyMemberId();
  const couple = useCouple();
  // Its own key: another feature may cache `queryKeys.people` in a different shape.
  const people = useDbQuery(queryKeys.table('people', 'plans'), (db) => listPeople(db));
  const mine = people.data?.find((person) => person.id === myId) ?? null;
  const partnerRow = people.data?.find((person) => person.id !== myId) ?? null;
  return {
    myName: mine?.nickname || mine?.display_name || null,
    partnerName: partnerRow?.nickname || partnerRow?.display_name || couple.partner?.name || null,
    linked: couple.status === 'linked',
  };
}

export function useCalendarSources() {
  return useDbQuery(queryKeys.table('plans', 'calendar-sources'), (db) => readCalendarSources(db));
}
