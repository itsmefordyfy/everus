import { requireOptionalNativeModule } from 'expo';
import type * as StoreReviewModule from 'expo-store-review';

/**
 * The store-review module, when this build has it (it was added with the rating question: a dev build made before that
 * doesn't). Without it nothing asks, so the question never shows. Loaded only once the native module is known to be there:
 * importing `expo-store-review` without it throws.
 */
export const StoreReview: typeof StoreReviewModule | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  requireOptionalNativeModule('ExpoStoreReview') ? (require('expo-store-review') as typeof StoreReviewModule) : null;
