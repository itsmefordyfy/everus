/**
 * Where usage analytics go (PostHog, US cloud). The project token only lets an app send events,
 * so it's safe to ship in the app, like Sentry's DSN. Without it, analytics stay off.
 */
export const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
export const POSTHOG_HOST = 'https://us.i.posthog.com';
/**
 * All of the owner's apps send to one PostHog project (the free plan allows one). This value is
 * registered on every event so dashboards and insights can filter or break down by app.
 */
export const ANALYTICS_APP = 'everus';
