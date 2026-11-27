import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import {
  hydrateRatingState,
  initialRatingState,
  recordAccomplishment,
  recordError,
  recordForeground,
  recordOutcome,
  recordPromptShown,
  type Accomplishment,
  type ISODate,
  type RatingOutcome,
  type RatingState,
} from './lib/rating-engine';

/**
 * What the rating question's rules need to remember, kept on this phone only: never synced, never part of the couple's shared
 * data, never in a backup. lib/rating-engine decides; nothing the couple wrote or named is ever in it (only counts, days,
 * accomplishment names and record ids).
 */
export type ReviewState = RatingState;

export const initialReviewState: ReviewState = initialRatingState;

export const reviewSlice = createSlice({
  name: 'review',
  initialState: initialReviewState,
  reducers: {
    /** The app came to the front: counts the day and, after a long enough absence, a new session. */
    appForeground(state, action: PayloadAction<{ today: ISODate; now: number }>) {
      return recordForeground(state, action.payload.today, action.payload.now);
    },
    /** Something the couple finished (a memory saved, a challenge completed...). The same keyed record is counted once. */
    accomplishmentNoted(state, action: PayloadAction<Accomplishment>) {
      return recordAccomplishment(state, action.payload).state;
    },
    /** A caught error was reported: repeated ones hold the question back. */
    errorNoted(state, action: PayloadAction<ISODate>) {
      return recordError(state, action.payload);
    },
    /** The question appeared. Saved at once, so a restart before an answer still counts as asked. */
    promptShown(state, action: PayloadAction<ISODate>) {
      return recordPromptShown(state, action.payload);
    },
    /** Someone answered, or closed the question. */
    outcomeRecorded(state, action: PayloadAction<{ outcome: RatingOutcome; today: ISODate; version: string }>) {
      return recordOutcome(state, action.payload.outcome, action.payload.today, action.payload.version);
    },
  },
});

export const { appForeground, accomplishmentNoted, errorNoted, promptShown, outcomeRecorded } = reviewSlice.actions;

/** A saved state, checked: anything malformed starts over as on a fresh install. */
export function hydrateReviewState(stored: unknown): ReviewState {
  return hydrateRatingState(stored);
}
