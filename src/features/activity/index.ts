/**
 * The notifications center (owner, 2026-11-23): Home's top-right button opens `/activity`, a feed of what the partner sent and
 * did (notes, pulses, reactions, new memories and plans, a capsule ready, the daily question answered) with an unread count.
 * Built from rows already on the phone; nothing new is stored but the moment the person last looked.
 */
export { ActivityScreen } from './components/activity-screen';
export { useActivity, type Activity } from './hooks/use-activity';
export { ACTIVITY_STRINGS } from './strings';
