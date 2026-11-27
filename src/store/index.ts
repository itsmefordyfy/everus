import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { kvGetJson, kvSetJson } from '@/lib/kv';

import { hydrateReviewState, reviewSlice, type ReviewState } from '@/features/review/review-slice';

import { hydrateSettingsState, settingsSlice, type SettingsState } from './settings-slice';

/**
 * Persisted slices (an explicit allowlist) and their keys in `expo-sqlite/kv-store`. Read synchronously
 * at startup, so the first frame already has the owner's accent and appearance. A slice whose shape
 * changes incompatibly gets a new `:vN` key and a hydrate step.
 */
const PERSISTED = {
  settings: 'settings:v1',
  // The rating question's memory (counts and days only), on this phone: never synced or backed up.
  review: 'review:v1',
} as const;

const reducer = combineReducers({
  settings: settingsSlice.reducer,
  review: reviewSlice.reducer,
});

function loadSettings(): SettingsState {
  try {
    return hydrateSettingsState(kvGetJson<Partial<SettingsState> | null>(PERSISTED.settings, null));
  } catch {
    return hydrateSettingsState(null);
  }
}

function loadReview(): ReviewState {
  try {
    return hydrateReviewState(kvGetJson<unknown>(PERSISTED.review, null));
  } catch {
    return hydrateReviewState(null);
  }
}

export const store = configureStore({
  reducer,
  preloadedState: { settings: loadSettings(), review: loadReview() },
});

// Saved synchronously, and only when the slice actually changed.
let lastState = store.getState();
store.subscribe(() => {
  const state = store.getState();
  for (const [slice, key] of Object.entries(PERSISTED) as [keyof typeof PERSISTED, string][]) {
    if (state[slice] === lastState[slice]) continue;
    try {
      kvSetJson(key, state[slice]);
    } catch (error) {
      // The in-memory store stays right; a failed save only loses the change on the next launch.
      console.warn(`Couldn't save ${key}`, error);
    }
  }
  lastState = state;
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
