/**
 * Milestones: the moments a couple's story is made of (first date, moving in, the wedding…), with countdowns, a
 * timeline and reminders. Other features import only from here.
 *
 * Mount `<MilestoneReminders />` once at the root: it keeps the `milestone:` local notifications in step with the data
 * (the start date's anniversary, milestones that asked for a reminder, the partner's birthday).
 */
export { MilestoneCard, type MilestoneCardProps } from './components/milestone-card';
export { MilestoneReminders } from './components/milestone-reminders';
export { MilestonesScreen } from './components/milestones-screen';
export { EditMilestoneScreen, NewMilestoneScreen, type EditMilestoneScreenProps, type NewMilestoneScreenProps } from './components/milestone-form-screen';
export { useAddMilestone, useMilestone, useMilestones } from './hooks/use-milestones';
export { KIND_ICONS, MILESTONE_KINDS, kindOf } from './lib/kinds';
export { coupleNames, splitPeople } from './lib/people';
export { buildMilestoneReminders, MILESTONE_REMINDER_PREFIX, type MilestoneReminderInput } from './lib/reminders';
export { occurrenceOf, splitMilestones, upcomingEvents, type PastMilestone, type UpcomingEvent, type UpcomingMilestone } from './lib/upcoming';
export { MILESTONE_STRINGS, ordinal } from './strings';

/** Where Plus gating applies in this feature (wired by Task 11: `useAddMilestone`). */
export const PLUS_SURFACES = [
  // Adding a milestone beyond Free's limit (FREE_LIMITS.milestones, 10): the "+" in the header, "Add a milestone" and
  // the empty state's button (all go to `/milestones/new`). Milestones already saved stay readable, editable, removable.
  'milestones.add-beyond-free-limit',
] as const;
