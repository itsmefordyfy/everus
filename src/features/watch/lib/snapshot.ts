import type { AnswerRow, MilestoneRow, PersonRow, PlanRow } from '@/db/schema';
import { dailyGate, questionStatus, upcomingPlans } from '@/features/home/lib/summary';
import { coupleNames, splitPeople } from '@/features/milestones/lib/people';
import { upcomingEvents } from '@/features/milestones/lib/upcoming';
import { ordinal } from '@/features/milestones/strings';
import { pulseWaitMs } from '@/features/notes/lib/pulse';
import { localDay, nextAnniversary } from '@/lib/dates';
import { nextVisitFrom, routeText, type VisitDays } from '@/lib/next-visit';

import type { WatchSnapshot } from '../types';
import { QUICK_NOTES } from './quick-notes';

export type SnapshotInput = {
  now: Date;
  /** Connected to the partner. */
  linked: boolean;
  /** This phone's member id and the linked partner's (null alone). */
  me: string;
  partnerId: string | null;
  people: readonly PersonRow[];
  startDate: string | null;
  milestones: readonly MilestoneRow[];
  /** Planned dates from about today on (the same read Home uses). */
  plans: readonly PlanRow[];
  /** Today's daily-question answers on this phone. */
  answers: readonly Pick<AnswerRow, 'member_id'>[];
  /** The server's signal that the partner answered today's gate (`useAnsweredByPartner`), before their answer reaches this phone. */
  partnerAnsweredToday: boolean;
  /** When this phone last sent a pulse (the ISO stamp the Pulse button keeps), or null. */
  lastPulseAt: string | null;
  /** Whether the couple has EverUs Plus: the next visit goes to the Watch only then. */
  plus: boolean;
  /** Whether sending from the Watch is open: Plus, or the plan still unknown (never a lock-out for a slow answer). Defaults to `plus`. */
  canSend?: boolean;
  /** Long distance: "We're apart" is on, the date set on Long distance with its note, and the planner's visits with their route. */
  visits: { apart: boolean; free: string | null; freeNote: string | null; plans: readonly (VisitDays & { from_place: string | null; to_place: string | null })[] };
};

/** The next time together for the Watch, or null: nothing without Plus, nothing while the couple isn't apart, nothing with no visit ahead. */
export function watchVisit(input: Pick<SnapshotInput, 'now' | 'plus' | 'visits'>): WatchSnapshot['visit'] {
  if (!input.plus || !input.visits.apart) return null;
  const today = localDay(input.now);
  const next = nextVisitFrom(input.visits.plans, input.visits.free, today);
  // A date that has passed (and no visit after it) is not a countdown.
  if (!next || next.day < today) return null;
  const note = input.visits.freeNote?.trim() || null;
  const route = next.from === 'planner' ? routeText(input.visits.plans.find((plan) => plan.id === next.planId) ?? { from_place: null, to_place: null }) : null;
  return { date: next.day, title: next.from === 'free' ? note : route };
}

/**
 * What the Watch shows right now, from the same data and rules as Home: the couple's names and start date (the Watch counts the
 * days itself), the next anniversary, milestone or birthday, the next planned date, the next time together (Plus, while apart), who has answered today's question, and when the
 * next pulse may go. Pure.
 */
export function toWatchSnapshot(input: SnapshotInput): WatchSnapshot {
  const { now } = input;
  const people = splitPeople(input.people, input.me, input.partnerId);
  const partnerName = people.partner?.nickname || people.partner?.display_name || null;
  const names = coupleNames(people.me?.display_name, partnerName);

  let next: WatchSnapshot['next'] = null;
  if (input.startDate) {
    const anniversary = nextAnniversary(input.startDate, now);
    next = { title: `${ordinal(anniversary.years)} anniversary`, date: anniversary.date, kind: 'anniversary' };
  }
  const event = upcomingEvents({ milestones: input.milestones, people: input.people }, now, 1)[0];
  if (event) {
    // On a tie the anniversary stays (it is the couple's own day).
    const anniversaryDays = input.startDate ? nextAnniversary(input.startDate, now).inDays : Infinity;
    if (event.inDays < anniversaryDays) next = { title: event.title, date: event.date, kind: event.source === 'birthday' ? 'birthday' : 'milestone' };
  }

  const plan = upcomingPlans(input.plans, now, 1)[0];
  const question = questionStatus(input.answers, input.me, input.partnerAnsweredToday);
  const wait = pulseWaitMs(input.lastPulseAt, now);

  return {
    v: 1,
    sentAt: now.getTime(),
    names,
    partnerName,
    linked: input.linked,
    startDate: input.startDate,
    next,
    plan: plan?.planned_for ? { id: plan.id, title: plan.title, at: plan.planned_for, place: plan.place_name } : null,
    visit: watchVisit(input),
    question: { mine: question.mine, partner: question.partner },
    pulseReadyAt: wait > 0 ? now.getTime() + wait : null,
    quickNotes: [...QUICK_NOTES],
    plus: input.canSend ?? input.plus,
  };
}

/** Used by the phone to name today's gate when asking for answers. */
export { dailyGate };
