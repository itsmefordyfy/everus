/**
 * Home, the showpiece tab: the couple header, the days-together counter, the next anniversary, today's question, a
 * featured memory, upcoming plans, recent memories, quick actions and partner nudges. Other features import only from
 * here.
 */
export { HomeScreen } from './components/home-screen';
export { AnniversaryCard, type AnniversaryCardProps } from './components/anniversary-card';
export { COVER_HEIGHT, CoupleHeader, type CoupleHeaderProps, type CouplePerson } from './components/couple-header';
export { RelationshipCounter, type RelationshipCounterProps } from './components/relationship-counter';
export { dailyGate, isFirstRun, partnerNudge, pickFeaturedMemory, questionStatus, upcomingPlans, type HomeMemory, type Nudge, type QuestionStatus } from './lib/summary';
export { clockParts, formatClock } from './lib/ticker';
export { HOME_STRINGS } from './strings';

/** Where Plus gating applies on Home (wired by Task 11: the memory tile locks at Free's 50; the plan and note tiles open free forms). */
export const PLUS_SURFACES = [
  // Quick actions: a tile whose destination is Plus for this couple can pass ShortcutTile's `locked` (the destination
  // gates itself either way): "Write a note" when photo/voice/scheduled notes are what's locked, "Plan a date" for full
  // date planning. Home itself (counter, cover, anniversary, question, memories) is Free.
  'home.quick-actions',
] as const;
