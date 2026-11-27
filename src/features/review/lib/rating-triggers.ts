import { noteAccomplishment } from './rating-flow';

/**
 * What counts as EverUs having helped (the app-specific part of the rating rules). A plain accomplishment counts toward the two
 * the question needs; a strong one is rare and satisfying enough to justify asking on its own (never in the first session,
 * never inside a cooldown: lib/rating-engine still decides). Only things the couple finished and saved are listed, never a
 * screen visit; nothing from love notes, the private journal, money or the heart lamp, and nothing is read or sent anywhere:
 * the count stays on the phone. The question itself only ever shows later on a calm screen (components/rating-prompt-host),
 * never right after one of these.
 */
const MILESTONES = {
  /** A new memory saved to the story (shared or only theirs). */
  memory_saved: { strong: false },
  /** A new milestone entry saved to the story. */
  milestone_added: { strong: false },
  /** A date plan marked done. */
  plan_done: { strong: false },
  /** The day's question answered (a first answer, not an edit). */
  question_answered: { strong: false },
  /** A time capsule sealed. */
  capsule_sealed: { strong: false },
  /** A love letter ("open when") opened by the one it was written for. */
  open_when_opened: { strong: false },
  /** A whole challenge finished, every day marked. */
  challenge_completed: { strong: true },
  /** A time capsule opened: the rare, long-awaited payoff of a sealed promise. */
  capsule_opened: { strong: true },
  /** A week (or more, in sevens) of daily questions answered in a row. */
  answer_streak_week: { strong: true },
} as const;

export type RatingMilestone = keyof typeof MILESTONES;

/**
 * The couple finished something worth counting. `key` is the saved record's id (or the day), so a double tap, a retry or a
 * repeated render counts it once.
 */
export function noteMilestone(name: RatingMilestone, key?: string): void {
  noteAccomplishment({ name, strong: MILESTONES[name].strong, key });
}
