import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useCouple } from '@/features/couple';
import { useProCelebration } from '@/lib/pro-celebration';
import { useOverlayShowing } from '@/lib/overlay-signal';
import { useAppSelector } from '@/store/hooks';
import { selectDemo, selectOnboarded } from '@/store/settings-slice';

import { writeToUs } from '../lib/feedback-mail';
import { FEEDBACK_REASONS } from '../lib/rating-copy';
import {
  beginRatingPrompt,
  clearPendingRating,
  currentPendingRating,
  finishRatingPrompt,
  RATING_CONFIG,
  reportRatingFeedback,
  requestStoreReview,
  storeReviewAvailable,
  usePendingRating,
  type PendingRating,
} from '../lib/rating-flow';
import { msUntilMayShow } from '../lib/rating-timing';
import { RatingPrompt, type RatingAnswer } from './rating-prompt';

/**
 * EverUs holds a couple's private, emotional things, so the question is asked only from a short whitelist of calm, neutral
 * screens: Home and Plans. Everything else is excluded by construction: the other tabs (the story's memories, Connect's
 * questions and games, Us with its partner and backup screens), love notes and letters, the private journal and its lock, capsules
 * being written or opened, milestones, the heart lamp, distance and visits, money, Ask Evy, onboarding, linking and pairing,
 * the paywall, every form and every sheet (each is its own route, not one of these two).
 */
const CALM_PATHS: readonly string[] = ['/', '/plans'];

/** Long enough for the closing question to be gone before the store's sheet or the mail app takes the screen. */
const HANDOFF_MS = 600;

function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => setActive(next === 'active'));
    return () => subscription.remove();
  }, []);
  return active;
}

/**
 * Shows EverUs's "Enjoying EverUs?" question once an accomplishment has queued it (lib/rating-flow) and the moment is calm:
 * Home or Plans in front, the app active, the couple connected (a first-day or half-paired app is not the time), no letter,
 * pulse, dialog, sheet or Pro celebration open, a minute since the accomplishment, and still on that screen for
 * `settleDelayMs`. The rules are checked again just before it shows. Mounted once in the root layout.
 */
export function RatingPromptHost() {
  const pending = usePendingRating();
  const pathname = usePathname();
  const celebrating = useProCelebration() > 0;
  const overlay = useOverlayShowing();
  const appActive = useAppActive();
  const couple = useCouple();
  const onboarded = useAppSelector(selectOnboarded);
  const demo = useAppSelector(selectDemo);
  const [prompt, setPrompt] = useState<PendingRating | null>(null);
  const calm = CALM_PATHS.includes(pathname) && appActive && !celebrating && !overlay && couple.status === 'linked' && onboarded && !demo;

  useEffect(() => {
    if (!pending || prompt || !calm) return;
    let cancelled = false;
    const timer = setTimeout(
      async () => {
        // No question about the store when the store can't be asked (an older build, a TestFlight build, no Play services).
        if (!(await storeReviewAvailable())) {
          if (!cancelled) clearPendingRating();
          return;
        }
        if (cancelled || currentPendingRating() !== pending) return;
        const begun = beginRatingPrompt();
        if (begun) setPrompt(begun);
      },
      msUntilMayShow(Date.now(), pending.at, RATING_CONFIG.settleDelayMs),
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pending, prompt, calm]);

  const answer = (given: RatingAnswer) => {
    const shown = prompt;
    if (!shown) return;
    setPrompt(null);
    switch (given.kind) {
      case 'love':
        // Recorded first: the store may or may not show its sheet, and a restart must not ask again.
        finishRatingPrompt(shown, 'positive');
        setTimeout(() => void requestStoreReview(shown), HANDOFF_MS);
        return;
      case 'later':
        finishRatingPrompt(shown, 'later');
        return;
      case 'closed':
        finishRatingPrompt(shown, 'dismissed');
        return;
      case 'feedback': {
        finishRatingPrompt(shown, given.sentiment === 'okay' ? 'neutral' : 'negative');
        const reason = given.reason === 'none' ? 'none' : (FEEDBACK_REASONS.find((r) => r.value === given.reason)?.value ?? 'other');
        if (!given.write) {
          reportRatingFeedback(shown, given.sentiment, reason, false);
          return;
        }
        // The note is an email the couple writes and sends from their own mail app, so nothing they type is stored or sent by EverUs
        // itself. Opened once the question has closed.
        setTimeout(() => {
          void writeToUs().then((opened) => reportRatingFeedback(shown, given.sentiment, reason, opened));
        }, HANDOFF_MS);
        return;
      }
    }
  };

  return <RatingPrompt visible={prompt !== null} onAnswer={answer} />;
}
