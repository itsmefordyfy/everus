import type { VisitPlanRow, VisitTraveler } from '@/db/schema';
import { formatMoney } from '@/features/plans/lib/money';
import { daysBetween } from '@/lib/dates';
import { endOf } from '@/lib/next-visit';

/**
 * The Visit planner's rules (EverUs Pro, `visit_planner`), pure: what a plan shows and how it reads from this phone. Which plan is the
 * next visit is `lib/next-visit.ts`, shared with the widgets and the Watch (re-exported here for the feature's own code).
 */
export { daysToNextVisit, endOf, nextVisitFrom, pastVisits, routeText, upcomingVisits, type NextVisit, type VisitDays } from '@/lib/next-visit';

/** Who travels, from the point of view of the phone holding it. */
export type TravelerChoice = 'me' | 'partner' | 'both';

/** The stored value: `creator` is whoever made the plan, which is me only when `iAmCreator`. */
export function travelerFromChoice(choice: TravelerChoice, iAmCreator: boolean): VisitTraveler {
  if (choice === 'both') return 'both';
  return (choice === 'me') === iAmCreator ? 'creator' : 'other';
}

export function choiceFromTraveler(traveler: VisitTraveler, iAmCreator: boolean): TravelerChoice {
  if (traveler === 'both') return 'both';
  return (traveler === 'creator') === iAmCreator ? 'me' : 'partner';
}

/** Whether `me` made the plan; a plan with no maker (never written by this app) counts as someone else's. */
export const isCreator = (plan: Pick<VisitPlanRow, 'created_by'>, me: string): boolean => plan.created_by === me;

/** How many days a visit lasts, both ends counted ("Dec 20 to Dec 27" is 8). */
export function visitLength(plan: Pick<VisitPlanRow, 'starts_on' | 'ends_on'>): number {
  return daysBetween(plan.starts_on, endOf(plan)) + 1;
}

/** "₱45,000" for a plan's cost, or null when it has none. */
export function costText(plan: Pick<VisitPlanRow, 'cost_cents' | 'currency'>): string | null {
  if (plan.cost_cents === null || plan.cost_cents === undefined || !plan.currency) return null;
  return formatMoney(plan.cost_cents, plan.currency);
}

/** The plans' total cost per currency, for the planner's summary (never mixed across currencies). */
export function costTotals(plans: readonly Pick<VisitPlanRow, 'cost_cents' | 'currency'>[]): { currency: string; cents: number }[] {
  const totals = new Map<string, number>();
  for (const plan of plans) {
    if (plan.cost_cents === null || plan.cost_cents === undefined || !plan.currency) continue;
    totals.set(plan.currency, (totals.get(plan.currency) ?? 0) + plan.cost_cents);
  }
  return [...totals].map(([currency, cents]) => ({ currency, cents })).sort((a, b) => a.currency.localeCompare(b.currency));
}
