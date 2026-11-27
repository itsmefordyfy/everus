import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';

import { track } from '@/lib/analytics';
import { localDay } from '@/lib/dates';
import { store } from '@/store';

import { accomplishmentNoted, outcomeRecorded, promptShown } from '../review-slice';
import {
  cooldownDays,
  evaluateRating,
  recordAccomplishment,
  resolveRatingConfig,
  type Accomplishment,
  type RatingContext,
  type RatingOutcome,
} from './rating-engine';
import { StoreReview } from './store-review';

/**
 * EverUs's rating rules: the shared defaults (templates/rating in the playbook), except that a calm screen must have been
 * showing a little longer (3 s) before the question appears. The extra quiet minute after an accomplishment is
 * `lib/rating-timing`.
 */
export const RATING_CONFIG = resolveRatingConfig({ settleDelayMs: 3000 });

/** The accomplishment that set the question going, kept while it waits for a calm screen. Memory only: a restart drops it. */
export type PendingRating = { triggerName: string; milestoneName: string; at: number };

let pending: PendingRating | null = null;
const listeners = new Set<() => void>();

function setPending(next: PendingRating | null): void {
  pending = next;
  for (const listener of listeners) listener();
}

export function currentPendingRating(): PendingRating | null {
  return pending;
}

/** The host in the root layout reads this; nothing else needs to. */
export function usePendingRating(): PendingRating | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    currentPendingRating,
    currentPendingRating,
  );
}

export function clearPendingRating(): void {
  if (pending) setPending(null);
}

function appVersion(): string {
  return Constants.expoConfig?.version ?? '';
}

function ratingContext(): RatingContext {
  return { today: localDay(new Date()), version: appVersion(), demo: store.getState().settings.demo };
}

/**
 * Something the couple finished that EverUs genuinely helped with. Counts it once (a keyed record that was already counted
 * adds nothing, so a double tap or a retry is harmless) and, if the rules allow, queues the question: it shows only later, on a
 * calm screen (components/rating-prompt-host). Safe to call from any event handler; demo mode counts nothing.
 */
export function noteAccomplishment(accomplishment: Accomplishment): void {
  const state = store.getState();
  if (state.settings.demo) return;
  if (!recordAccomplishment(state.review, accomplishment).counted) return;
  store.dispatch(accomplishmentNoted(accomplishment));

  const review = store.getState().review;
  const milestoneName = accomplishment.strong ? accomplishment.name : `count_${review.accomplishments}`;
  track('rating_trigger_detected', { trigger_name: accomplishment.name, milestone_name: milestoneName, strong: accomplishment.strong === true });

  // A question that waited too long for a calm screen is stale: drop it so a fresh moment can queue another.
  if (pending && Date.now() - pending.at > RATING_CONFIG.pendingTtlMs) setPending(null);
  if (pending || !evaluateRating(review, ratingContext(), RATING_CONFIG).ok) return;
  track('rating_prompt_eligible', {
    trigger_name: accomplishment.name,
    milestone_name: milestoneName,
    accomplishments: review.accomplishments,
    sessions: review.sessions,
  });
  setPending({ triggerName: accomplishment.name, milestoneName, at: Date.now() });
}

/**
 * The host is about to show the question: checks the rules once more (a lot can change while it waited) and records it as
 * shown, saved at once. Null means don't show it.
 */
export function beginRatingPrompt(): PendingRating | null {
  const current = pending;
  if (!current) return null;
  if (Date.now() - current.at > RATING_CONFIG.pendingTtlMs || !evaluateRating(store.getState().review, ratingContext(), RATING_CONFIG).ok) {
    setPending(null);
    return null;
  }
  store.dispatch(promptShown(localDay(new Date())));
  track('rating_prompt_shown', {
    trigger_name: current.triggerName,
    milestone_name: current.milestoneName,
    prompt_number: store.getState().review.promptsShown,
  });
  return current;
}

/** The couple answered or closed the question: remembers it, starts the cooldown and reports it. Never asks the store. */
export function finishRatingPrompt(prompt: PendingRating, outcome: RatingOutcome): void {
  store.dispatch(outcomeRecorded({ outcome, today: localDay(new Date()), version: appVersion() }));
  setPending(null);
  const names = { trigger_name: prompt.triggerName, milestone_name: prompt.milestoneName };
  if (outcome === 'positive') track('rating_positive_response', names);
  if (outcome === 'later') track('rating_prompt_dismissed', { ...names, how: 'not_now' });
  if (outcome === 'dismissed') track('rating_prompt_dismissed', { ...names, how: 'closed' });
  const days = cooldownDays(outcome, RATING_CONFIG);
  track('rating_cooldown_applied', { ...names, outcome, ...(days !== null && { days }) });
}

/** "It's okay" or "Not really", with the fixed reason picked (never text). */
export function reportRatingFeedback(prompt: PendingRating, sentiment: 'okay' | 'not_really', reason: string, withNote: boolean): void {
  track('rating_feedback_submitted', {
    trigger_name: prompt.triggerName,
    milestone_name: prompt.milestoneName,
    sentiment,
    reason,
    with_note: withNote,
  });
}

/** Whether the store's own review sheet can be asked for here (a build without the module, or a phone without the store, can't). */
export async function storeReviewAvailable(): Promise<boolean> {
  try {
    return !!StoreReview && (await StoreReview.isAvailableAsync());
  } catch {
    return false;
  }
}

/**
 * Asks the store's own review sheet (StoreKit on iPhone, Google Play's In-App Review on Android). Both stores decide
 * whether it shows and neither says whether a review was written, so this reports that it was asked for, nothing more.
 */
export async function requestStoreReview(prompt: PendingRating): Promise<void> {
  const names = { trigger_name: prompt.triggerName, milestone_name: prompt.milestoneName };
  try {
    if (!StoreReview || !(await StoreReview.isAvailableAsync())) {
      track('native_review_requested', { ...names, outcome: 'unavailable' });
      return;
    }
    await StoreReview.requestReview();
    track('native_review_requested', { ...names, outcome: 'requested' });
  } catch {
    // The stores decide whether the sheet shows at all; a failed ask changes nothing for the couple.
    track('native_review_requested', { ...names, outcome: 'error' });
  }
}
