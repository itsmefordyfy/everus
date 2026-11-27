import { describe, expect, test } from '@jest/globals';

import { DEFAULT_RATING_CONFIG, evaluateRating } from './lib/rating-engine';
import { accomplishmentNoted, appForeground, hydrateReviewState, initialReviewState, reviewSlice } from './review-slice';

const apply = (state: ReturnType<typeof reviewSlice.reducer>, ...actions: Parameters<typeof reviewSlice.reducer>[1][]) => actions.reduce(reviewSlice.reducer, state);

describe('review slice', () => {
  test('a fresh install is empty and not asked yet', () => {
    expect(hydrateReviewState(null)).toEqual(initialReviewState);
    expect(evaluateRating(initialReviewState, { today: '2026-12-01', version: '1.0.0', demo: false }).ok).toBe(false);
  });

  test('an accomplishment with the same key counts once', () => {
    const noted = accomplishmentNoted({ name: 'memory_saved', key: 'm1' });
    const state = apply(initialReviewState, noted, noted, accomplishmentNoted({ name: 'memory_saved', key: 'm2' }));
    expect(state.accomplishments).toBe(2);
    expect(state.milestones).toEqual({ memory_saved: 2 });
  });

  test('two accomplishments over a few days and sessions make it eligible, and a malformed saved state starts over', () => {
    const away = 2 * DEFAULT_RATING_CONFIG.sessionGapMs;
    const state = apply(
      initialReviewState,
      appForeground({ today: '2026-12-01', now: away }),
      appForeground({ today: '2026-12-03', now: away * 2 }),
      appForeground({ today: '2026-12-04', now: away * 3 }),
      accomplishmentNoted({ name: 'memory_saved', key: 'a' }),
      accomplishmentNoted({ name: 'plan_done', key: 'b' }),
    );
    expect(evaluateRating(state, { today: '2026-12-04', version: '1.0.0', demo: false })).toEqual({ ok: true });
    expect(evaluateRating(state, { today: '2026-12-04', version: '1.0.0', demo: true }).ok).toBe(false);
    expect(hydrateReviewState({ sessions: 'x', accomplishments: -4, seenKeys: [1, 'k'] })).toMatchObject({ sessions: 0, accomplishments: 0, seenKeys: ['k'] });
  });
});
