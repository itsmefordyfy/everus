/**
 * What EverUs Plus and EverUs AI unlock, as the paywall's `reason` (`/paywall?reason=<feature>`), so its headline
 * matches what the person tapped. Pure: shared by the gates, the paywall and the tests.
 */

export type Tier = 'plus' | 'ai';

export const PLUS_FEATURES = [
  'memories',
  'photos',
  'videos',
  'albums',
  'scrapbook',
  'milestones',
  'quizzes',
  'checkins',
  'challenges',
  'love_languages',
  'notes',
  'open_when',
  'capsules',
  'calendar',
  'planning',
  'travel',
  'goals',
  'money',
  'themes',
  'widgets',
  'backup',
  // Added 2026-11-25 (owner: "do this"): the Pro extras on top of the free basics.
  'lamp_styles',
  'seal_styles',
  'year_recap',
  'memory_map',
  'visit_planner',
  // 2026-11-25 (owner): on the Apple Watch the glance is free; sending a heart or a note from the wrist is Pro.
  'watch',
  'ai',
] as const;

export type PlusFeature = (typeof PLUS_FEATURES)[number];

/** Any reason the paywall understands: a feature, or `plans` (the Us tab's Subscription row: no feature in mind). */
export type PaywallReason = PlusFeature | 'plans';

/** The tier a feature needs. AI includes Plus, so an AI couple has every Plus feature too. */
export function tierOf(feature: PlusFeature): Tier {
  return feature === 'ai' ? 'ai' : 'plus';
}

export function isPlusFeature(value: unknown): value is PlusFeature {
  return typeof value === 'string' && (PLUS_FEATURES as readonly string[]).includes(value);
}

/** A `reason` from the route's query, read safely: anything unknown is the general paywall. */
export function paywallReason(value: unknown): PaywallReason {
  const first = Array.isArray(value) ? value[0] : value;
  return isPlusFeature(first) ? first : 'plans';
}

/** The paywall's address for a feature. */
export function paywallHref(feature?: PaywallReason): `/paywall?reason=${string}` | '/paywall' {
  return feature && feature !== 'plans' ? `/paywall?reason=${feature}` : '/paywall';
}
