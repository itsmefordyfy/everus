/**
 * Shared analytics rules, copied verbatim into each app as `src/lib/analytics-policy.ts`
 * (pure: no React, no native modules, so it can be unit tested). Changing a rule here means
 * changing it in every app: see docs/ANALYTICS.md in the mobile-app-playbook.
 */

/**
 * Regions where analytics are never sent (EU, EEA, UK, Switzerland): non-essential analytics there need the person's
 * opt-in first, and the apps have no consent screen or setting (owner's call, 2026-11-25), so they stay off. Everywhere
 * else analytics are on, covered by the privacy policy and the store privacy answers. There is no user-facing switch.
 */
const NO_ANALYTICS_REGIONS: ReadonlySet<string> = new Set([
  // EU
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV',
  'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  // EEA, UK, Switzerland
  'IS', 'LI', 'NO', 'GB', 'CH',
]);

/**
 * Whether analytics may be sent for a phone in this region (`getLocales()[0]?.regionCode`, never GPS). An unknown region
 * counts as allowed. A person in one of these countries with a phone set to another region is not caught: the phone's
 * region is the only signal the apps use.
 */
export function analyticsAllowed(regionCode: string | null | undefined): boolean {
  return !(regionCode && NO_ANALYTICS_REGIONS.has(regionCode.toUpperCase()));
}

/**
 * `production` = a store build (TestFlight and App Store / Play), `preview` = any other
 * non-development build (a local release-like build). Development builds never send at all.
 * `storeBuild` is the app's own store-build marker (the one Sentry uses), or false if it has none.
 */
export type AnalyticsEnvironment = 'production' | 'preview';

export function analyticsEnvironment(storeBuild: boolean): AnalyticsEnvironment {
  return storeBuild ? 'production' : 'preview';
}

/**
 * Events that are not someone using the product: they never count toward "active users".
 * Every `track()` call adds `is_activity: true` unless its event name is in the app's passive set
 * (pass it to `isActivityEvent`). Lifecycle and screen events are not sent through `track()`, so
 * they never carry the flag. DAU, WAU and MAU in PostHog filter on `is_activity = true`.
 *
 * What goes in an app's passive set: paywall and purchase events, restore, plan changes, errors,
 * reminder-permission answers, demo-mode toggles, sign-up, sign-in, sign-out and account deletion,
 * skipped welcome, anything fired by the system rather than by the person doing something.
 */
export function isActivityEvent(event: string, passive: ReadonlySet<string>): boolean {
  return !passive.has(event);
}
