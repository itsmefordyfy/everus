/**
 * Long distance (owner's request, 2026-11-23): an optional "We're apart" mode for couples who live in different places.
 * Home's `DistanceSection` (countdown to the next time together, both clocks, a thinking-of-you tap), the settings
 * screen behind `/us/distance`, and `TimeZoneSync`, which keeps this phone's time zone on my person row while the mode
 * is on. The mode and its days are on the shared `couple_profile` row; the city and zone on each person's own row.
 * The Visit planner (EverUs Pro, `visit_planner`, 2026-11-25) keeps the couple's planned visits in the synced `visit_plans` table;
 * `nextVisitFrom` picks the visit the countdown (Home, the widget, the Watch) is for.
 */
export { DistanceSection } from './components/distance-section';
export { DistanceScreen } from './components/distance-screen';
export { TimeZoneSync } from './components/time-zone-sync';
export { VisitPlannerScreen } from './components/visit-planner-screen';
export { VisitPlanFormScreen, type VisitPlanFormScreenProps } from './components/visit-plan-form-screen';
export { useVisitPlans } from './hooks/use-visit-plans';
export { nextVisitFrom, daysToNextVisit, upcomingVisits, type NextVisit } from './lib/visit-plans';
export { listVisitPlans } from './api/visit-plans';
export { useDistance, type DistanceView, type DistancePerson } from './hooks/use-distance';
export { DISTANCE_STRINGS } from './strings';
