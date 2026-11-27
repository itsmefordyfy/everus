/**
 * Plans and dreams: date ideas (with the idea deck), the wishlist, bucket list, travel and goals; both partners' votes;
 * the month calendar; the phone's calendar; reminders. The public API other features and the routes use.
 */
export { PlansScreen } from './components/plans-screen';
export { PlanDetailScreen, type PlanDetailScreenProps } from './components/plan-detail-screen';
export { PlanFormScreen, type PlanFormScreenProps } from './components/plan-form-screen';
export { CalendarScreen } from './components/calendar-screen';
export { IdeasScreen } from './components/ideas-screen';
export { DatePlanCard, DatePlanCardView, type DatePlanCardProps, type DatePlanCardViewProps } from './components/date-plan-card';
/** Mount once (root layout, under the data providers): keeps the `plan:` reminders in step with the plans. */
export { PlanReminders } from './components/plan-reminders';
export { usePlans, usePlan, useUpcomingPlans, usePlanVotes } from './hooks/use-plans';
export { formatMoney, parseMoney } from './lib/money';
export { isPlanKind } from './lib/plans';
export { planRoutes } from './routes';

/**
 * What Plus unlocks here, wired by the gating task (Task 11). Free keeps date ideas (the deck, saving and voting on
 * ideas), the wishlist and the bucket list (the lead's ruling, 2026-11-22). Nothing is deleted when a plan lapses: locked parts hide and show again.
 */
export const PLUS_SURFACES = [
  /** The month calendar screen (`/plan/calendar`) and the tab's calendar preview. */
  'plans.calendar',
  /** Full date planning: giving a plan a date ("Plan it", the form's When section), reminders, Up next, the month budget. */
  'plans.datePlanning',
  /** The Travel collection (`kind = travel`): adding and planning trips. */
  'plans.travel',
  /** The Goals collection (`kind = goal`): adding goals with target dates. */
  'plans.goals',
  /** "Add to phone calendar" on a planned date (expo-calendar). */
  'plans.phoneCalendar',
] as const;

export type PlansPlusSurface = (typeof PLUS_SURFACES)[number];
