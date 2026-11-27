/**
 * Usage analytics (PostHog, one project shared by the owner's apps, every event tagged `app: 'everus'`).
 * Mount `<AnalyticsSync />` once at the root. Events are sent with `track()` from `@/lib/analytics`.
 */
export { AnalyticsSync } from './components/analytics-sync';
