/**
 * RevenueCat's public SDK key (safe in the app). Development builds prefer the Test Store key, so purchases run
 * against RevenueCat's simulated store with no App Store or Play setup; release builds only ever read the platform
 * keys, because the SDK deliberately crashes a release build configured with a Test Store key (CarMind's rule).
 *
 *   EXPO_PUBLIC_REVENUECAT_IOS_KEY / EXPO_PUBLIC_REVENUECAT_ANDROID_KEY   the platform keys ("appl_…", "goog_…")
 *   EXPO_PUBLIC_REVENUECAT_TEST_KEY                                       development only ("test_…")
 */
const PLATFORM_KEY = process.env.EXPO_OS === 'android' ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY : process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;

export const REVENUECAT_API_KEY: string | undefined = (__DEV__ ? process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY : undefined) || PLATFORM_KEY || undefined;

/** The one entitlement EverUs sells in RevenueCat (the server reads the same: `lib/server/revenuecat.ts`). */
export const ENTITLEMENTS = { pro: 'everus_pro' } as const;

/** Where each store lets people cancel or change a subscription. */
export const STORE_SUBSCRIPTIONS_URL = {
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions',
} as const;
